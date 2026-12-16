from django.db.models import Q, Count
from django.utils import timezone
from rest_framework import viewsets, status, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from users.models import RoleEnum
from documents.models import AuditLog  # ← ДОБАВИТЬ
from .models import Notification, Task
from .serializers import NotificationSerializer, TaskSerializer, TaskCreateSerializer


class IsOwnerOrReadOnly(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        return obj.recipient == request.user


class NotificationViewSet(viewsets.ModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwnerOrReadOnly]
    http_method_names = ['get', 'patch', 'post', 'head', 'options']

    def get_queryset(self):
        qs = Notification.objects.filter(recipient=self.request.user).order_by('-created_at')
        is_read = self.request.query_params.get('is_read')
        if is_read is not None:
            qs = qs.filter(is_read=is_read.lower() == 'true')
        return qs

    @action(detail=False, methods=['get'], url_path='tasks')
    def my_tasks(self, request):
        tasks = Task.objects.filter(assignee=request.user).select_related('document', 'assignee')
        return Response(TaskSerializer(tasks, many=True).data)

    @action(detail=False, methods=['post'])
    def mark_all_read(self, request):
        updated = self.get_queryset().filter(is_read=False).update(is_read=True)
        return Response({'marked_as_read': updated})

    @action(detail=True, methods=['patch'])
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        notification.mark_as_read()
        return Response(NotificationSerializer(notification).data)

    @action(detail=False, methods=['get'])
    def unread_count(self, request):
        count = self.get_queryset().filter(is_read=False).count()
        return Response({'unread_count': count})


class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        
        # Директор видит все задачи с фильтрацией
        if user.role == RoleEnum.DIRECTOR:
            qs = Task.objects.all().select_related('assignee', 'document', 'created_by')
            
            # Фильтр по отделу исполнителя
            department = self.request.query_params.get('department')
            if department:
                qs = qs.filter(assignee__department__name=department)
            
            # Фильтр по статусу
            task_status = self.request.query_params.get('status')
            if task_status:
                qs = qs.filter(status=task_status)
            
            # Фильтр по приоритету
            priority = self.request.query_params.get('priority')
            if priority:
                qs = qs.filter(priority=priority)
            
            # Фильтр по исполнителю
            assignee = self.request.query_params.get('assignee')
            if assignee:
                qs = qs.filter(assignee__id=assignee)
            
            # Поиск по названию
            search = self.request.query_params.get('search')
            if search:
                qs = qs.filter(
                    Q(title__icontains=search) |
                    Q(description__icontains=search)
                )
            
            return qs
        
        # Руководитель видит задачи своего отдела и созданные им
        if user.role == RoleEnum.DEPARTMENT_HEAD:
            return Task.objects.filter(
                Q(assignee__department=user.department) |
                Q(created_by=user)
            ).select_related('assignee', 'document', 'created_by')
        
        # Обычный сотрудник видит только свои задачи
        return Task.objects.filter(assignee=user).select_related('assignee', 'document', 'created_by')

    def get_serializer_class(self):
        if self.action == 'create':
            return TaskCreateSerializer
        return TaskSerializer

    def perform_create(self, serializer):
        """Создание задачи с логированием."""
        task = serializer.save(created_by=self.request.user)
        # Логирование создания задачи
        AuditLog.objects.create(
            user=self.request.user,
            action='CREATE_TASK',
            object_type='Task',
            object_id=task.id,
            details={
                'title': task.title,
                'assignee': task.assignee.username if task.assignee else None,
                'priority': task.priority,
            }
        )

    def perform_update(self, serializer):
        """Обновление задачи с логированием."""
        old_task = self.get_object()
        task = serializer.save()
        # Логирование обновления задачи
        AuditLog.objects.create(
            user=self.request.user,
            action='UPDATE_TASK',
            object_type='Task',
            object_id=task.id,
            details={
                'title': task.title,
                'status': task.status,
                'priority': task.priority,
            }
        )

    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        serializer = self.get_serializer(queryset, many=True)
        
        # Для директора и руководителей добавляем статистику
        if request.user.role in [RoleEnum.DIRECTOR, RoleEnum.DEPARTMENT_HEAD]:
            stats = {
                'total': queryset.count(),
                'pending': queryset.filter(status='PENDING').count(),
                'in_progress': queryset.filter(status='IN_PROGRESS').count(),
                'completed': queryset.filter(status='COMPLETED').count(),
                'overdue': queryset.filter(
                    due_date__lt=timezone.now(),
                    status__in=['PENDING', 'IN_PROGRESS']
                ).count(),
            }
            
            if request.user.role == RoleEnum.DIRECTOR:
                # Статистика по отделам
                dept_stats = Task.objects.values('assignee__department__name').annotate(
                    count=Count('id')
                ).order_by('assignee__department__name')
                stats['by_department'] = list(dept_stats)
            
            return Response({
                'tasks': serializer.data,
                'stats': stats
            })
        
        return Response(serializer.data)

    @action(detail=False, methods=['get'], url_path='departments')
    def get_departments(self, request):
        """Получить список отделов для фильтрации (только для директора)"""
        if request.user.role != RoleEnum.DIRECTOR:
            return Response({'error': 'Доступно только директору'}, status=403)
        
        from users.models import UserGroup
        departments = UserGroup.objects.all().values('id', 'name')
        return Response(list(departments))

    @action(detail=True, methods=['post'], url_path='acknowledge')
    def acknowledge(self, request, pk=None):
        task = self.get_object()
        if task.assignee != request.user:
            return Response({'error': 'Нет прав'}, status=403)
        if task.status != 'PENDING':
            return Response({'error': 'Задача уже ознакомлена'}, status=400)
        task.mark_acknowledged()
        # Логирование ознакомления
        AuditLog.objects.create(
            user=request.user,
            action='ACKNOWLEDGE_TASK',
            object_type='Task',
            object_id=task.id,
            details={'title': task.title}
        )
        return Response(TaskSerializer(task).data)

    @action(detail=True, methods=['post'], url_path='complete')
    def complete(self, request, pk=None):
        task = self.get_object()
        if task.assignee != request.user:
            return Response({'error': 'Нет прав'}, status=403)
        if task.status == 'COMPLETED':
            return Response({'error': 'Задача уже выполнена'}, status=400)
        task.mark_completed()
        # Логирование завершения
        AuditLog.objects.create(
            user=request.user,
            action='COMPLETE_TASK',
            object_type='Task',
            object_id=task.id,
            details={'title': task.title}
        )
        return Response(TaskSerializer(task).data)

    @action(detail=True, methods=['post'], url_path='start')
    def start(self, request, pk=None):
        task = self.get_object()
        if task.assignee != request.user:
            return Response({'error': 'Нет прав'}, status=403)
        if task.status not in ['PENDING', 'ACKNOWLEDGED']:
            return Response({'error': 'Нельзя начать задачу'}, status=400)
        task.status = 'IN_PROGRESS'
        task.save(update_fields=['status'])
        # Логирование начала работы
        AuditLog.objects.create(
            user=request.user,
            action='START_TASK',
            object_type='Task',
            object_id=task.id,
            details={'title': task.title}
        )
        return Response(TaskSerializer(task).data)

    @action(detail=True, methods=['post'], url_path='submit_result')
    def submit_result(self, request, pk=None):
        task = self.get_object()
        if task.assignee != request.user:
            return Response({'error': 'Нет прав'}, status=403)
        if task.status not in ['IN_PROGRESS', 'RETURNED']:
            return Response({'error': 'Задача не в работе'}, status=400)
        task.result = request.data.get('result', '')
        task.status = 'REVIEW'
        task.save(update_fields=['result', 'status'])
        if task.created_by:
            Notification.objects.create(
                recipient=task.created_by,
                message=f'Задача "{task.title}" передана на проверку',
                type='SYSTEM',
                link='/tasks/'
            )
        # Логирование отправки на проверку
        AuditLog.objects.create(
            user=request.user,
            action='SUBMIT_TASK_RESULT',
            object_type='Task',
            object_id=task.id,
            details={'title': task.title}
        )
        return Response(TaskSerializer(task).data)

    @action(detail=True, methods=['post'], url_path='accept_result')
    def accept_result(self, request, pk=None):
        task = self.get_object()
        if task.status != 'REVIEW':
            return Response({'error': 'Задача не на проверке'}, status=400)
        if request.user != task.created_by and request.user.role not in ['DIRECTOR', 'DEPARTMENT_HEAD']:
            return Response({'error': 'Нет прав'}, status=403)
        task.mark_completed()
        # Логирование принятия результата
        AuditLog.objects.create(
            user=request.user,
            action='ACCEPT_TASK_RESULT',
            object_type='Task',
            object_id=task.id,
            details={'title': task.title}
        )
        return Response(TaskSerializer(task).data)

    @action(detail=True, methods=['post'], url_path='return_result')
    def return_result(self, request, pk=None):
        task = self.get_object()
        if task.status != 'REVIEW':
            return Response({'error': 'Задача не на проверке'}, status=400)
        if request.user != task.created_by and request.user.role not in ['DIRECTOR', 'DEPARTMENT_HEAD']:
            return Response({'error': 'Нет прав'}, status=403)
        task.status = 'RETURNED'
        task.review_comment = request.data.get('comment', '')
        task.save(update_fields=['status', 'review_comment'])
        Notification.objects.create(
            recipient=task.assignee,
            message=f'Задача "{task.title}" возвращена',
            type='SYSTEM',
            link='/tasks/'
        )
        # Логирование возврата задачи
        AuditLog.objects.create(
            user=request.user,
            action='RETURN_TASK',
            object_type='Task',
            object_id=task.id,
            details={'title': task.title, 'comment': task.review_comment}
        )
        return Response(TaskSerializer(task).data)

    @action(detail=False, methods=['get'], url_path='my_tasks')
    def my_tasks(self, request):
        tasks = Task.objects.filter(assignee=request.user).select_related('document', 'assignee')
        return Response(TaskSerializer(tasks, many=True).data)

    @action(detail=False, methods=['get'], url_path='created_tasks')
    def created_tasks(self, request):
        tasks = Task.objects.filter(created_by=request.user).select_related('assignee', 'document')
        return Response(TaskSerializer(tasks, many=True).data)