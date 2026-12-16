from django.db.models.signals import post_save
from django.dispatch import receiver
from documents.models import Document, DocumentStatus
from .tasks import send_document_notification


@receiver(post_save, sender=Document)
def notify_department_on_document_change(sender, instance, created, update_fields=None, **kwargs):
    """
    Триггерит отправку уведомлений только если документ создан ИЛИ
    его статус изменился на APPROVED.
    """
    should_notify = False
    
    # 1. Новый документ сразу в статусе APPROVED -> Уведомляем
    if created and instance.status == DocumentStatus.APPROVED:
        should_notify = True
    
    # 2. Документ обновлен, и теперь он APPROVED
    elif not created:
        if update_fields is None or 'status' in update_fields:
            if instance.status == DocumentStatus.APPROVED:
                should_notify = True
    
    # 3. Уведомляем при создании любого нового документа с дедлайном
    if created and instance.review_deadline and not should_notify:
        should_notify = True
    
    if should_notify:
        try:
            # ИСПРАВЛЕНИЕ 3: Прямой вызов вместо .delay() для избежания Celery Connection refused
            # Если Celery настроен правильно, можно вернуть .delay()
            send_document_notification(instance.id)
        except Exception as e:
            print(f"Notification dispatch error: {e}")