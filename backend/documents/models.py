from django.db import models
from core.models import TimeStampedModel
from users.models import User, UserGroup, RoleEnum
from .storage import GridFSStorage


class DocumentType(models.Model):
    code = models.CharField(max_length=50, unique=True)
    name = models.CharField(max_length=150)
    required_fields = models.JSONField(default=list, blank=True)
    allowed_roles = models.JSONField(default=list, blank=True)

    class Meta:
        verbose_name = 'Тип документа'
        verbose_name_plural = 'Типы документов'

    def __str__(self):
        return self.name


class ApprovalTemplate(models.Model):
    name = models.CharField(max_length=150)
    document_type = models.ForeignKey(
        DocumentType, on_delete=models.CASCADE, related_name='templates', null=True, blank=True
    )
    steps = models.JSONField(default=list)

    class Meta:
        verbose_name = 'Шаблон маршрута'
        verbose_name_plural = 'Шаблоны маршрутов'

    def __str__(self):
        return self.name


class DocumentStatus(models.TextChoices):
    DRAFT = 'DRAFT', 'Черновик'
    PENDING_APPROVAL = 'PENDING', 'На согласовании'
    APPROVED = 'APPROVED', 'Утверждён'
    REJECTED = 'REJECTED', 'Отклонён'
    ARCHIVED = 'ARCHIVED', 'В архиве'


class Document(TimeStampedModel):
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    file = models.FileField(storage=GridFSStorage, blank=True, null=True)
    original_filename = models.CharField(max_length=255, blank=True, default='')
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='owned_documents')
    target_department = models.ForeignKey(
        UserGroup, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='targeted_documents',
    )
    document_type = models.ForeignKey(
        DocumentType, on_delete=models.SET_NULL, null=True, blank=True, related_name='documents'
    )
    status = models.CharField(
        max_length=20, choices=DocumentStatus.choices, default=DocumentStatus.DRAFT,
    )
    version = models.IntegerField(default=1)
    review_deadline = models.DateField(null=True, blank=True)
    rejection_comment = models.TextField(blank=True, default='')
    registration_number = models.CharField(max_length=100, blank=True, default='')
    registration_date = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Документ'
        verbose_name_plural = 'Документы'

    def __str__(self):
        return f"{self.title} (v{self.version})"

    def can_be_viewed_by(self, user: User) -> bool:
        if user.role == RoleEnum.DIRECTOR:
            return True
        if user.role == RoleEnum.AUDITOR:
            return True
        if self.target_department_id is None:
            return True
        return user.department_id == self.target_department_id

    def can_be_edited_by(self, user: User) -> bool:
        if user.role == RoleEnum.DIRECTOR:
            return True
        return self.owner_id == user.id and self.status == DocumentStatus.DRAFT

    def increment_version(self) -> None:
        self.version += 1
        self.save(update_fields=['version', 'updated_at'])

    def create_default_route(self):
        order = 1
        if self.target_department_id and self.target_department.head_id:
            ApprovalRoute.objects.create(
                document=self,
                approver_id=self.target_department.head_id,
                order=order,
            )
            order += 1
        director = User.objects.filter(role=RoleEnum.DIRECTOR).first()
        if director:
            ApprovalRoute.objects.create(
                document=self, approver=director, order=order,
            )


class DocumentVersion(models.Model):
    document = models.ForeignKey(
        Document, on_delete=models.CASCADE, related_name='versions',
    )
    version = models.IntegerField()
    file = models.FileField(storage=GridFSStorage, blank=True, null=True)
    original_filename = models.CharField(max_length=255, blank=True, default='')
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name='+',
    )

    class Meta:
        ordering = ['-version']
        unique_together = [('document', 'version')]
        verbose_name = 'Версия документа'
        verbose_name_plural = 'Версии документов'

    def __str__(self):
        return f"{self.document.title} v{self.version}"


class ApprovalStatus(models.TextChoices):
    PENDING = 'PENDING', 'Ожидает'
    APPROVED = 'APPROVED', 'Согласовано'
    REJECTED = 'REJECTED', 'Отклонено'


class ApprovalRoute(models.Model):
    document = models.ForeignKey(
        Document, on_delete=models.CASCADE, related_name='approval_routes',
    )
    approver = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name='approval_tasks',
    )
    order = models.PositiveIntegerField(default=1)
    status = models.CharField(
        max_length=20, choices=ApprovalStatus.choices, default=ApprovalStatus.PENDING,
    )
    comment = models.TextField(blank=True)
    decided_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['order']
        unique_together = [('document', 'approver', 'order')]
        verbose_name = 'Маршрут согласования'
        verbose_name_plural = 'Маршруты согласования'

    def __str__(self):
        return f"{self.document} — {self.approver} ({self.get_status_display()})"


class AuditLog(models.Model):
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='audit_logs')
    action = models.CharField(max_length=100)
    object_type = models.CharField(max_length=100)
    object_id = models.IntegerField(null=True, blank=True)
    details = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Запись журнала'
        verbose_name_plural = 'Журнал действий'

    def __str__(self):
        return f"{self.user} - {self.action} - {self.created_at}"