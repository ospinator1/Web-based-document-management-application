from typing import Optional
from django.db.models import QuerySet
from .models import User, UserGroup, RoleEnum


class UserRepository:
    @staticmethod
    def get_by_id(user_id) -> Optional[User]:
        try:
            return User.objects.get(pk=user_id)
        except User.DoesNotExist:
            return None

    @staticmethod
    def get_by_username(username: str) -> Optional[User]:
        try:
            return User.objects.get(username=username)
        except User.DoesNotExist:
            return None

    @staticmethod
    def get_by_department(dept: UserGroup) -> QuerySet:
        return User.objects.filter(department=dept)

    @staticmethod
    def get_all_active() -> QuerySet:
        return User.objects.filter(is_active=True)

    @staticmethod
    def get_visible_for(user: User) -> QuerySet:
        base = User.objects.filter(is_superuser=False, is_staff=False)
        if user.role == RoleEnum.DIRECTOR:
            return base.exclude(pk=user.pk)
        if user.role == RoleEnum.DEPARTMENT_HEAD:
            return base.filter(department_id=user.department_id, role=RoleEnum.USER)
        return base.filter(pk=user.pk)

    @staticmethod
    def save(user: User) -> User:
        user.save()
        return user

    @staticmethod
    def delete(user: User) -> None:
        user.delete()