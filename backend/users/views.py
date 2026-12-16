from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.contrib.auth import logout
from django.db.models import Q
from .models import User, UserGroup, RoleEnum
from .serializers import UserSerializer, UserGroupSerializer


class IsDirector(permissions.BasePermission):
    message = 'Доступно только директору'

    def has_permission(self, request, view):
        user = request.user
        return user.is_authenticated and user.role == RoleEnum.DIRECTOR


class UserViewSet(viewsets.ModelViewSet):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        # Директор видит всех, кроме себя, с фильтрацией
        if user.role == RoleEnum.DIRECTOR:
            qs = User.objects.all().exclude(pk=user.pk)

            # Фильтр по отделу
            department = self.request.query_params.get('department')
            if department:
                qs = qs.filter(department__name=department)

            # Фильтр по роли
            role = self.request.query_params.get('role')
            if role:
                qs = qs.filter(role=role)

            # Поиск по имени/логину
            search = self.request.query_params.get('search')
            if search:
                qs = qs.filter(
                    Q(first_name__icontains=search) |
                    Q(last_name__icontains=search) |
                    Q(username__icontains=search)
                )

            return qs

        # Руководитель видит только сотрудников своего отдела, кроме себя
        if user.role == RoleEnum.DEPARTMENT_HEAD and user.department_id:
            qs = User.objects.filter(
                department_id=user.department_id,
                role=RoleEnum.USER
            ).exclude(pk=user.pk)

            search = self.request.query_params.get('search')
            if search:
                qs = qs.filter(
                    Q(first_name__icontains=search) |
                    Q(last_name__icontains=search) |
                    Q(username__icontains=search)
                )

            return qs

        # Обычный сотрудник видит только себя
        return User.objects.filter(id=user.id)

    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'], url_path='departments')
    def departments(self, request):
        """Получить список отделов для фильтрации (только для директора)"""
        if request.user.role == RoleEnum.DIRECTOR:
            departments = UserGroup.objects.all().values('id', 'name')
            return Response(list(departments))
        elif request.user.role == RoleEnum.DEPARTMENT_HEAD:
            if request.user.department:
                return Response([{
                    'id': request.user.department.id,
                    'name': request.user.department.name
                }])
        return Response([])

    @action(detail=False, methods=['get'])
    def me(self, request):
        serializer = self.get_serializer(request.user)
        return Response(serializer.data)

    @action(detail=True, methods=['post'], permission_classes=[IsDirector])
    def block(self, request, pk=None):
        user = self.get_object()
        reason = request.data.get('reason', '')
        user.is_blocked = True
        user.block_reason = reason
        user.is_active = False
        user.save(update_fields=['is_blocked', 'block_reason', 'is_active'])
        return Response({'status': 'blocked'})

    @action(detail=True, methods=['post'], permission_classes=[IsDirector])
    def unblock(self, request, pk=None):
        user = self.get_object()
        user.is_blocked = False
        user.block_reason = ''
        user.is_active = True
        user.save(update_fields=['is_blocked', 'block_reason', 'is_active'])
        return Response({'status': 'unblocked'})


class UserGroupViewSet(viewsets.ModelViewSet):
    queryset = UserGroup.objects.all()
    serializer_class = UserGroupSerializer
    permission_classes = [permissions.IsAuthenticated]


@action(detail=False, methods=['post'])
def logout_view(request):
    logout(request)
    return Response({'status': 'logged_out'})