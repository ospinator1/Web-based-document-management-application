from django.contrib.auth.models import AbstractUser
from django.db import models


class RoleEnum(models.TextChoices):
    DIRECTOR = 'DIRECTOR', 'Директор'
    DEPARTMENT_HEAD = 'DEPARTMENT_HEAD', 'Руководитель отдела'
    USER = 'USER', 'Сотрудник'
    AUDITOR = 'AUDITOR', 'Аудитор'


class UserGroup(models.Model):
    name = models.CharField(max_length=100, unique=True)
    head = models.ForeignKey(
        'User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='head_of_departments',
    )

    class Meta:
        verbose_name = 'Отдел'
        verbose_name_plural = 'Отделы'

    def __str__(self):
        return self.name

    def get_members(self):
        return User.objects.filter(department=self)


class User(AbstractUser):
    role = models.CharField(
        max_length=20,
        choices=RoleEnum.choices,
        default=RoleEnum.USER,
    )
    department = models.ForeignKey(
        UserGroup,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='members',
    )
    position = models.CharField(max_length=150, blank=True)
    is_blocked = models.BooleanField(default=False)
    block_reason = models.TextField(blank=True, default='')

    _PERMISSIONS = {
        RoleEnum.DIRECTOR: {
            'view_all_documents',
            'view_department_documents',
            'view_own_documents',
            'create_document',
        },
        RoleEnum.DEPARTMENT_HEAD: {
            'view_department_documents',
            'view_own_documents',
            'create_document',
        },
        RoleEnum.USER: {
            'view_own_documents',
        },
        RoleEnum.AUDITOR: {
            'view_audit_log',
        },
    }

    class Meta:
        verbose_name = 'Пользователь'
        verbose_name_plural = 'Пользователи'

    def __str__(self):
        return self.username

    def get_full_name(self) -> str:
        full_name = f"{self.first_name} {self.last_name}".strip()
        return full_name if full_name else self.username

    def has_permission(self, perm: str) -> bool:
        return perm in self._PERMISSIONS.get(self.role, set())

    def is_head_of(self, department) -> bool:
        if self.role != RoleEnum.DEPARTMENT_HEAD:
            return False
        if department is None or self.department_id is None:
            return False
        return self.department_id == getattr(department, 'id', department)