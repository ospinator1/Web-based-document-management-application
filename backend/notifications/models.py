from django.db import models
from django.utils import timezone
from users.models import User


class Notification(models.Model):
    """Уведомления для пользователей системы."""
    
    TYPE_CHOICES = [
        ('DOCUMENT_REVIEW', 'Требуется ознакомление'),
        ('TASK_ASSIGNED', 'Назначена задача'),
        ('TASK_COMPLETED', 'Задача выполнена'),
        ('STATUS_CHANGE', 'Изменение статуса'),
        ('DEADLINE_REMINDER', 'Напоминание о сроке'),
        ('SYSTEM', 'Системное'),
    ]
    
    recipient = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='notifications',
        verbose_name='Получатель'
    )
    message = models.TextField(verbose_name='Сообщение')
    link = models.URLField(blank=True, default='', verbose_name='Ссылка')
    type = models.CharField(
        max_length=20,
        choices=TYPE_CHOICES,
        default='SYSTEM',
        verbose_name='Тип'
    )
    is_read = models.BooleanField(default=False, verbose_name='Прочитано')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Дата создания')

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Уведомление'
        verbose_name_plural = 'Уведомления'
        indexes = [
            models.Index(fields=['recipient', 'is_read']),
            models.Index(fields=['recipient', 'created_at']),
        ]

    def __str__(self):
        return f"[{self.get_type_display()}] {self.message[:50]}"

    def mark_as_read(self):
        """Отметить уведомление как прочитанное."""
        if not self.is_read:
            self.is_read = True
            self.save(update_fields=['is_read'])


class Task(models.Model):
    """Задачи для пользователей системы."""
    
    STATUS_CHOICES = [
        ('PENDING', 'Ожидает'),
        ('ACKNOWLEDGED', 'Ознакомился'),
        ('IN_PROGRESS', 'В работе'),
        ('REVIEW', 'На проверке'),
        ('COMPLETED', 'Выполнено'),
        ('RETURNED', 'Возвращено'),
        ('OVERDUE', 'Просрочено'),
    ]
    
    PRIORITY_CHOICES = [
        ('LOW', 'Низкий'),
        ('MEDIUM', 'Средний'),
        ('HIGH', 'Высокий'),
    ]
    
    assignee = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='assigned_tasks',
        verbose_name='Исполнитель'
    )
    created_by = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='created_tasks',
        null=True,
        blank=True,
        verbose_name='Постановщик'
    )
    document = models.ForeignKey(
        'documents.Document',
        on_delete=models.CASCADE,
        related_name='tasks',
        null=True,
        blank=True,
        verbose_name='Документ'
    )
    title = models.CharField(
        max_length=200,
        default='Без названия',
        verbose_name='Название задачи'
    )
    description = models.TextField(
        blank=True,
        default='',
        verbose_name='Описание'
    )
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='PENDING',
        verbose_name='Статус'
    )
    priority = models.CharField(
        max_length=10,
        choices=PRIORITY_CHOICES,
        default='MEDIUM',
        verbose_name='Приоритет'
    )
    due_date = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name='Срок выполнения'
    )
    result = models.TextField(
        blank=True,
        default='',
        verbose_name='Результат'
    )
    review_comment = models.TextField(
        blank=True,
        default='',
        verbose_name='Комментарий проверки'
    )
    acknowledged_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name='Дата ознакомления'
    )
    completed_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name='Дата выполнения'
    )
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Дата создания')

    class Meta:
        ordering = ['due_date', '-created_at']
        verbose_name = 'Задача'
        verbose_name_plural = 'Задачи'
        indexes = [
            models.Index(fields=['assignee', 'status']),
            models.Index(fields=['created_by', 'status']),
            models.Index(fields=['status', 'due_date']),
        ]

    def __str__(self):
        return f"{self.title} ({self.get_status_display()})"

    def is_overdue(self):
        """Проверить, просрочена ли задача."""
        if self.due_date and self.status not in ['COMPLETED', 'OVERDUE']:
            return timezone.now() > self.due_date
        return False

    def mark_acknowledged(self):
        """Отметить задачу как ознакомленную."""
        if self.status == 'PENDING':
            self.status = 'ACKNOWLEDGED'
            self.acknowledged_at = timezone.now()
            self.save(update_fields=['status', 'acknowledged_at'])

    def mark_completed(self):
        """Отметить задачу как выполненную и уведомить постановщика."""
        if self.status != 'COMPLETED':
            self.status = 'COMPLETED'
            self.completed_at = timezone.now()
            self.save(update_fields=['status', 'completed_at'])
            
            # Уведомляем постановщика задачи
            if self.created_by:
                Notification.objects.create(
                    recipient=self.created_by,
                    message=f'Задача "{self.title}" выполнена',
                    type='TASK_COMPLETED',
                    link=f'/tasks/'
                )

    def mark_overdue(self):
        """Отметить задачу как просроченную (вызывается Celery-задачей)."""
        if self.status not in ['COMPLETED', 'OVERDUE'] and self.is_overdue():
            self.status = 'OVERDUE'
            self.save(update_fields=['status'])
            
            # Уведомляем исполнителя о просрочке
            Notification.objects.create(
                recipient=self.assignee,
                message=f'Задача "{self.title}" просрочена! Срок: {self.due_date.strftime("%d.%m.%Y %H:%M")}',
                type='DEADLINE_REMINDER',
                link=f'/tasks/'
            )