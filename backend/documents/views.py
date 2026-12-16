import os
import re
import mimetypes
from datetime import timedelta
from django.db.models import Q, Max
from django.http import FileResponse, Http404
from django.utils import timezone
from rest_framework import viewsets, status, permissions, parsers
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import (
    Document, DocumentStatus, ApprovalRoute, ApprovalStatus,
    DocumentVersion, DocumentType, ApprovalTemplate, AuditLog,
)
from .serializers import (
    DocumentSerializer, DocumentCreateSerializer, DocumentUpdateSerializer,
    ApprovalRouteSerializer, DocumentVersionSerializer,
    DocumentTypeSerializer, ApprovalTemplateSerializer, AuditLogSerializer,
)
from .services import DocumentVersionService
from notifications.models import Notification, Task
from users.models import User, RoleEnum


def sv(value):
    """Значение статуса строкой (DocumentStatus.PENDING_APPROVAL -> 'PENDING')."""
    return str(getattr(value, 'value', value))


# ============================================================================
# ХЕЛПЕРЫ ДЛЯ ОТОБРАЖЕНИЯ
# ============================================================================

def display_name(user) -> str:
    """Возвращает читаемое имя пользователя: ФИО или username как fallback."""
    if not user:
        return 'Неизвестный пользователь'
    full = f'{user.last_name} {user.first_name}'.strip()
    return full or user.username


def clean_title(title: str) -> str:
    """Убирает из заголовка технический логин в скобках вида (it_user_5)."""
    if not title:
        return title
    # Удаляет " (username)" в конце строки, где username = буквы/цифры/подчёркивания
    return re.sub(r'\s*\([a-zA-Z0-9_]+\)\s*$', '', title).strip()


# Словарь перевода статусов документов для уведомлений
STATUS_LABELS = {
    'DRAFT': 'Черновик',
    'PENDING': 'Согласование',
    'PENDING_APPROVAL': 'Согласование',
    'APPROVED': 'Утверждён',
    'REJECTED': 'Отклонён',
    'ARCHIVED': 'В архиве',
}


def status_label(value) -> str:
    """Человекочитаемое название статуса."""
    s = sv(value)
    return STATUS_LABELS.get(s, s)


class CanManageDocument(permissions.BasePermission):
    """
    Права на документы:
    - Создавать может любой авторизованный
    - Читать: если документ публичный, из отдела пользователя, или пользователь — согласующий/владелец/директор
    - Утверждать/отклонять: директор или руководитель отдела (директор может даже свои)
    - Отправка на согласование: только владелец или директор
    - Остальные изменения: только владелец или директор
    """
    APPROVAL_ACTIONS = {'approve', 'reject'}

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return True

    def has_object_permission(self, request, view, obj):
        user = request.user

        if request.method in permissions.SAFE_METHODS:
            if obj.can_be_viewed_by(user):
                return True
            if ApprovalRoute.objects.filter(document=obj, approver=user).exists():
                return True
            return False

        if view.action in self.APPROVAL_ACTIONS:
            if user.role not in ['DIRECTOR', 'DEPARTMENT_HEAD']:
                return False
            if user.role == 'DIRECTOR':
                return True
            return user != obj.owner

        if view.action == 'submit_for_approval':
            return user == obj.owner or user.role == 'DIRECTOR'

        return user == obj.owner or user.role == 'DIRECTOR'


class DocumentViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticated, CanManageDocument]
    parser_classes = [parsers.MultiPartParser, parsers.FormParser, parsers.JSONParser]

    def get_serializer_class(self):
        if self.action == 'create':
            return DocumentCreateSerializer
        if self.action in ('update', 'partial_update'):
            return DocumentUpdateSerializer
        return DocumentSerializer

    def get_queryset(self):
        user = self.request.user
        base = Document.objects.select_related('owner', 'target_department', 'document_type')

        if user.role == 'DIRECTOR':
            qs = base
        elif user.role == 'DEPARTMENT_HEAD':
            qs = base.filter(
                Q(target_department_id=user.department_id) |
                Q(target_department__isnull=True) |
                Q(owner=user) |
                Q(approval_routes__approver=user)
            ).distinct()
        elif user.department_id:
            qs = base.filter(
                Q(target_department_id=user.department_id) |
                Q(target_department__isnull=True) |
                Q(owner=user)
            ).distinct()
        else:
            qs = base.filter(Q(target_department__isnull=True) | Q(owner=user)).distinct()

        st = self.request.query_params.get('status')
        if st:
            qs = qs.filter(status=st)
        else:
            qs = qs.exclude(status=DocumentStatus.ARCHIVED)

        dept = self.request.query_params.get('department')
        if dept:
            qs = qs.filter(target_department__name=dept)
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(Q(title__icontains=search) | Q(description__icontains=search))
        return qs

    # ---------- helpers ----------

    def _get_or_create_route(self, doc, user):
        route = ApprovalRoute.objects.filter(
            document=doc, approver=user, status=ApprovalStatus.PENDING
        ).order_by('order').first()
        if route:
            return route

        if not ApprovalRoute.objects.filter(document=doc).exists():
            if hasattr(doc, 'create_default_route'):
                try:
                    doc.create_default_route()
                except Exception:
                    pass
            route = ApprovalRoute.objects.filter(
                document=doc, approver=user, status=ApprovalStatus.PENDING
            ).order_by('order').first()
            if route:
                return route

        next_order = (ApprovalRoute.objects.filter(document=doc)
                      .aggregate(m=Max('order'))['m'] or 0) + 1
        return ApprovalRoute.objects.create(
            document=doc, approver=user,
            status=ApprovalStatus.PENDING, order=next_order,
        )

    def _finish_tasks(self, doc, user=None):
        choices = dict(Task._meta.get_field('status').choices or {})
        done = 'COMPLETED' if 'COMPLETED' in choices else 'DONE'
        qs = Task.objects.filter(document=doc)
        if user is not None:
            qs = qs.filter(assignee=user)
        values = {'status': done}
        if any(f.name == 'completed_at' for f in Task._meta.get_fields()):
            values['completed_at'] = timezone.now()
        qs.exclude(status=done).update(**values)

    # ---------- CRUD ----------

    def perform_create(self, serializer):
        # ✅ Очищаем заголовок от технических логинов
        title = serializer.validated_data.get('title', '')
        if title:
            serializer.validated_data['title'] = clean_title(title)

        file_obj = serializer.validated_data.get('file')
        doc = serializer.save(owner=self.request.user)
        if file_obj:
            doc.original_filename = file_obj.name
            doc.save(update_fields=['original_filename'])
        AuditLog.objects.create(
            user=self.request.user, action='CREATE', object_type='Document',
            object_id=doc.id, details={'title': doc.title},
        )

    def perform_update(self, serializer):
        old = self.get_object()
        # ✅ При обновлении тоже чистим title
        if 'title' in serializer.validated_data:
            serializer.validated_data['title'] = clean_title(serializer.validated_data['title'])

        new_file = serializer.validated_data.pop('file', None)
        if new_file and old.file:
            DocumentVersionService.create_new_version(old, new_file, self.request.user)
            return
        serializer.save()
        AuditLog.objects.create(
            user=self.request.user, action='UPDATE',
            object_type='Document', object_id=old.id,
        )

    # ---------- статусы ----------

    @action(detail=True, methods=['post'])
    def change_status(self, request, pk=None):
        doc = self.get_object()
        new_status = request.data.get('status')
        valid = [s.value for s in DocumentStatus]
        if new_status not in valid:
            return Response({'error': f'Недопустимый статус. Допустимые: {valid}'},
                            status=status.HTTP_400_BAD_REQUEST)
        can_change = (
            request.user == doc.owner
            or request.user.role == 'DIRECTOR'
            or (request.user.role == 'DEPARTMENT_HEAD'
                and request.user.department_id == doc.target_department_id)
        )
        if not can_change:
            return Response({'error': 'Нет прав на изменение статуса этого документа'},
                            status=status.HTTP_403_FORBIDDEN)
        old_status = doc.status
        doc.status = new_status
        doc.save(update_fields=['status'])
        if request.user != doc.owner:
            Notification.objects.create(
                recipient=doc.owner,
                # ✅ Человекочитаемые статусы
                message=(
                    f'Статус документа «{doc.title}» изменён: '
                    f'{status_label(old_status)} → {status_label(new_status)} '
                    f'(изменил: {display_name(request.user)})'
                ),
                type='STATUS_CHANGE', link=f'/documents/{doc.id}/',
            )
        AuditLog.objects.create(
            user=request.user, action='CHANGE_STATUS', object_type='Document',
            object_id=doc.id, details={'old_status': old_status, 'new_status': new_status},
        )
        return Response(DocumentSerializer(doc).data)

    @action(detail=True, methods=['post'])
    def submit_for_approval(self, request, pk=None):
        doc = self.get_object()
        if sv(doc.status) != sv(DocumentStatus.DRAFT):
            return Response({'error': 'Только черновик можно отправить на согласование'}, status=400)

        approver_ids = request.data.get('approver_ids', [])
        # ✅ Человекочитаемое имя автора
        author_name = display_name(request.user)

        if approver_ids:
            approvers = User.objects.filter(id__in=approver_ids, is_active=True)
            if not approvers.exists():
                return Response({'error': 'Указанные согласующие не найдены'}, status=400)

            doc.status = DocumentStatus.PENDING_APPROVAL
            doc.save(update_fields=['status', 'updated_at'])

            for idx, approver in enumerate(approvers, start=1):
                ApprovalRoute.objects.get_or_create(
                    document=doc, approver=approver,
                    defaults={'status': ApprovalStatus.PENDING, 'order': idx, 'comment': ''},
                )
                Task.objects.create(
                    assignee=approver, created_by=request.user, document=doc,
                    title=f'Согласовать: {doc.title}',
                    # ✅ Было: f'Документ от {request.user.username}'
                    description=f'Документ от {author_name}',
                    status='PENDING', priority='MEDIUM',
                    due_date=doc.review_deadline or (timezone.now() + timedelta(days=7)),
                )
                Notification.objects.create(
                    recipient=approver,
                    message=f'{author_name} направил вам документ «{doc.title}» на согласование',
                    type='TASK_ASSIGNED', link=f'/documents/{doc.id}/',
                )
        else:
            if hasattr(doc, 'create_default_route'):
                try:
                    doc.create_default_route()
                except Exception:
                    pass
            doc.status = DocumentStatus.PENDING_APPROVAL
            doc.save(update_fields=['status', 'updated_at'])

            for route in doc.approval_routes.all():
                Task.objects.create(
                    assignee=route.approver, created_by=request.user, document=doc,
                    title=f'Согласовать: {doc.title}',
                    description=f'Документ от {author_name}',
                    status='PENDING', priority='MEDIUM',
                    due_date=doc.review_deadline or (timezone.now() + timedelta(days=7)),
                )
                Notification.objects.create(
                    recipient=route.approver,
                    message=f'{author_name} назначил вам задачу по документу «{doc.title}»',
                    type='TASK_ASSIGNED', link=f'/documents/{doc.id}/',
                )

        AuditLog.objects.create(
            user=request.user, action='SUBMIT_FOR_APPROVAL',
            object_type='Document', object_id=doc.id,
        )
        return Response(DocumentSerializer(doc).data)

    @action(detail=True, methods=['post'], url_path='approve')
    def approve(self, request, pk=None):
        doc = self.get_object()

        if sv(doc.status) != sv(DocumentStatus.PENDING_APPROVAL):
            return Response({'error': f'Документ не на согласовании (статус: {status_label(doc.status)})'}, status=400)

        is_director = request.user.role == 'DIRECTOR'
        if not is_director and request.user == doc.owner:
            return Response({'error': 'Нельзя согласовать собственный документ'}, status=400)
        if not is_director and request.user.role != 'DEPARTMENT_HEAD':
            return Response({'error': 'Согласовывать может директор или руководитель отдела'}, status=403)

        route = self._get_or_create_route(doc, request.user)

        route.status = ApprovalStatus.APPROVED
        route.comment = request.data.get('comment', '')
        route.decided_at = timezone.now()
        route.save(update_fields=['status', 'comment', 'decided_at'])

        self._finish_tasks(doc, request.user)

        remaining = ApprovalRoute.objects.filter(document=doc, status=ApprovalStatus.PENDING).exists()
        if not remaining:
            doc.status = DocumentStatus.APPROVED
            doc.registration_number = f"REG-{doc.id}-{timezone.now().strftime('%Y%m%d')}"
            doc.registration_date = timezone.now().date()
            doc.save(update_fields=['status', 'registration_number',
                                    'registration_date', 'updated_at'])
            Notification.objects.create(
                recipient=doc.owner,
                message=(
                    f'Документ «{doc.title}» утверждён '
                    f'({display_name(request.user)})'
                ),
                type='DOCUMENT_APPROVED', link=f'/documents/{doc.id}/',
            )

        AuditLog.objects.create(user=request.user, action='APPROVE',
                                object_type='Document', object_id=doc.id)
        return Response(ApprovalRouteSerializer(route).data)

    @action(detail=True, methods=['post'], url_path='reject')
    def reject(self, request, pk=None):
        doc = self.get_object()

        if sv(doc.status) != sv(DocumentStatus.PENDING_APPROVAL):
            return Response({'error': f'Документ не на согласовании (статус: {status_label(doc.status)})'}, status=400)
        if request.user.role not in ['DIRECTOR', 'DEPARTMENT_HEAD']:
            return Response({'error': 'Отклонять может директор или руководитель отдела'}, status=403)

        route = self._get_or_create_route(doc, request.user)
        comment = request.data.get('comment', '')
        route.status = ApprovalStatus.REJECTED
        route.comment = comment
        route.decided_at = timezone.now()
        route.save(update_fields=['status', 'comment', 'decided_at'])

        doc.status = DocumentStatus.REJECTED
        doc.rejection_comment = comment
        doc.save(update_fields=['status', 'rejection_comment', 'updated_at'])
        ApprovalRoute.objects.filter(document=doc, status=ApprovalStatus.PENDING).update(
            status=ApprovalStatus.REJECTED)
        self._finish_tasks(doc)

        Notification.objects.create(
            recipient=doc.owner,
            message=(
                f'Документ «{doc.title}» отклонён '
                f'({display_name(request.user)}): {comment}'
            ),
            type='DOCUMENT_REJECTED', link=f'/documents/{doc.id}/',
        )
        AuditLog.objects.create(user=request.user, action='REJECT', object_type='Document',
                                object_id=doc.id, details={'comment': comment})
        return Response(DocumentSerializer(doc).data)

    @action(detail=True, methods=['post'], url_path='archive')
    def archive(self, request, pk=None):
        doc = self.get_object()
        if sv(doc.status) not in [sv(DocumentStatus.APPROVED), sv(DocumentStatus.REJECTED)]:
            return Response({'error': 'В архив можно отправить только утверждённые или отклонённые документы'}, status=400)
        if Task.objects.filter(document=doc, status='PENDING').exists():
            return Response({'error': 'Сначала завершите все задачи по документу'}, status=400)
        doc.status = DocumentStatus.ARCHIVED
        doc.save(update_fields=['status', 'updated_at'])
        AuditLog.objects.create(user=request.user, action='ARCHIVE',
                                object_type='Document', object_id=doc.id)
        return Response(DocumentSerializer(doc).data)

    @action(detail=True, methods=['post'], url_path='assign_executors')
    def assign_executors(self, request, pk=None):
        doc = self.get_object()
        if sv(doc.status) != sv(DocumentStatus.APPROVED):
            return Response({'error': 'Назначать исполнителей можно только для утверждённых документов'}, status=400)
        if request.user.role not in ['DIRECTOR', 'DEPARTMENT_HEAD']:
            return Response({'error': 'Нет прав'}, status=403)
        created = []
        due_date = request.data.get('due_date')
        for item in request.data.get('executors', []):
            task = Task.objects.create(
                assignee_id=item.get('user_id'), document=doc,
                due_date=item.get('due_date', due_date),
            )
            created.append(task.id)
            Notification.objects.create(
                recipient_id=item.get('user_id'),
                message=(
                    f'{display_name(request.user)} назначил вам задачу по документу «{doc.title}»'
                ),
                type='TASK_ASSIGNED', link=f'/documents/{doc.id}/',
            )
        AuditLog.objects.create(user=request.user, action='ASSIGN_EXECUTORS',
                                object_type='Document', object_id=doc.id,
                                details={'task_ids': created})
        return Response({'task_ids': created})

    # ---------- архив (список) ----------

    @action(detail=False, methods=['get'], url_path='archived')
    def archived(self, request):
        user = request.user
        base = Document.objects.filter(
            status__in=[DocumentStatus.APPROVED, DocumentStatus.REJECTED]
        ).select_related('owner', 'target_department', 'document_type')

        if user.role == 'DIRECTOR':
            qs = base
        elif user.role == 'DEPARTMENT_HEAD':
            qs = base.filter(
                Q(target_department_id=user.department_id) |
                Q(target_department__isnull=True) |
                Q(owner=user)
            ).distinct()
        else:
            qs = base.filter(
                Q(target_department_id=user.department_id) |
                Q(owner=user)
            ).distinct()

        serializer = DocumentSerializer(qs.order_by('-created_at'), many=True)
        return Response(serializer.data)

    # ---------- файлы ----------

    @action(detail=True, methods=['get'])
    def download(self, request, pk=None):
        doc = self.get_object()
        if not doc.file:
            raise Http404('Файл не прикреплен к документу')
        if not doc.can_be_viewed_by(request.user):
            return Response({'error': 'Нет прав на скачивание'}, status=403)
        try:
            handle = doc.file.open('rb')
            filename = doc.original_filename or os.path.basename(doc.file.name)
            content_type, _ = mimetypes.guess_type(filename)
            response = FileResponse(handle, as_attachment=True, filename=filename,
                                    content_type=content_type or 'application/octet-stream')
            AuditLog.objects.create(user=request.user, action='DOWNLOAD',
                                    object_type='Document', object_id=doc.id)
            return response
        except Exception as e:
            print(f'Ошибка скачивания файла: {e}')
            raise Http404('Ошибка чтения файла из хранилища')

    @action(detail=True, methods=['get'], url_path='versions')
    def versions(self, request, pk=None):
        doc = self.get_object()
        qs = DocumentVersion.objects.filter(document=doc)
        return Response(DocumentVersionSerializer(qs, many=True).data)

    @action(detail=True, methods=['get'], url_path='approval_routes')
    def approval_routes(self, request, pk=None):
        doc = self.get_object()
        qs = ApprovalRoute.objects.filter(document=doc).order_by('order')
        return Response(ApprovalRouteSerializer(qs, many=True).data)

    @action(detail=False, methods=['get'])
    def my_tasks(self, request):
        user = request.user
        qs = self.get_queryset()
        if user.role == 'DIRECTOR':
            qs = qs.filter(status=DocumentStatus.PENDING_APPROVAL)
        elif user.role == 'DEPARTMENT_HEAD':
            qs = qs.filter(
                status__in=[DocumentStatus.DRAFT, DocumentStatus.PENDING_APPROVAL]
            ).filter(
                Q(target_department_id=user.department_id) | Q(approval_routes__approver=user)
            ).exclude(owner=user).distinct()
        else:
            qs = qs.filter(
                target_department_id=user.department_id,
                status=DocumentStatus.PENDING_APPROVAL,
            ).exclude(owner=user)
        return Response(DocumentSerializer(qs.order_by('-created_at'), many=True).data)


class DocumentTypeViewSet(viewsets.ModelViewSet):
    queryset = DocumentType.objects.all()
    serializer_class = DocumentTypeSerializer
    permission_classes = [permissions.IsAuthenticated]


class ApprovalTemplateViewSet(viewsets.ModelViewSet):
    queryset = ApprovalTemplate.objects.all()
    serializer_class = ApprovalTemplateSerializer
    permission_classes = [permissions.IsAuthenticated]


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    """Журнал аудита. Доступ для директора и руководителей отделов."""
    serializer_class = AuditLogSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        user = self.request.user
        role = str(getattr(user, 'role', '') or '')

        if role == 'DIRECTOR' or role == 'AUDITOR':
            qs = AuditLog.objects.all()
        elif role == 'DEPARTMENT_HEAD':
            qs = AuditLog.objects.filter(
                Q(user__department_id=user.department_id) | Q(user=user)
            )
        else:
            qs = AuditLog.objects.filter(user=user)

        p = self.request.query_params
        if p.get('action'):
            qs = qs.filter(action=p['action'])
        if p.get('object_type'):
            qs = qs.filter(object_type=p['object_type'])
        if p.get('user_id'):
            qs = qs.filter(user_id=p['user_id'])
        if p.get('date_from'):
            qs = qs.filter(created_at__date__gte=p['date_from'])
        if p.get('date_to'):
            qs = qs.filter(created_at__date__lte=p['date_to'])

        return qs.select_related('user').order_by('-created_at')