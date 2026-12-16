from rest_framework import permissions

from users.models import RoleEnum


class IsDirector(permissions.BasePermission):
    message = 'Доступно только директору'

    def has_permission(self, request, view):
        user = request.user
        return user.is_authenticated and user.role == RoleEnum.DIRECTOR


class IsDepartmentHead(permissions.BasePermission):
    message = 'Доступно только руководителю отдела'

    def has_permission(self, request, view):
        user = request.user
        return user.is_authenticated and user.role in (
            RoleEnum.DEPARTMENT_HEAD, RoleEnum.DIRECTOR,
        )


class IsDepartmentHeadOf(permissions.BasePermission):
    message = 'Нет прав на управление этим отделом'

    def has_object_permission(self, request, view, obj):
        user = request.user
        if user.role == RoleEnum.DIRECTOR:
            return True
        if user.role != RoleEnum.DEPARTMENT_HEAD:
            return False
        target_dept = getattr(obj, 'department', None) or getattr(obj, 'name', None)
        return bool(target_dept) and target_dept == user.department