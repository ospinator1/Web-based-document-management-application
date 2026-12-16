from rest_framework import permissions
from users.models import RoleEnum
from .models import DocumentStatus


class CanViewDocument(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated

    def has_object_permission(self, request, view, obj):
        return obj.can_be_viewed_by(request.user)


class CanCreateDocument(permissions.BasePermission):
    def has_permission(self, request, view):
        if not request.user.is_authenticated:
            return False
        return request.user.role in [RoleEnum.DIRECTOR, RoleEnum.DEPARTMENT_HEAD, RoleEnum.USER]


class IsDocumentOwnerOrDirector(permissions.BasePermission):
    message = 'Редактировать может только автор или директор'

    def has_object_permission(self, request, view, obj):
        if request.user.role == RoleEnum.DIRECTOR:
            return True
        if obj.owner_id != request.user.id:
            return False
        if request.method not in permissions.SAFE_METHODS:
            return obj.status == DocumentStatus.DRAFT
        return True


class IsAuditor(permissions.BasePermission):

    message = 'Доступ к журналу аудита запрещен'

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        # Директор всегда имеет доступ к журналу аудита
        if request.user.role == RoleEnum.DIRECTOR:
            return True
        # Если есть роль AUDITOR — тоже разрешаем
        if request.user.role == RoleEnum.AUDITOR:
            return True
        return False