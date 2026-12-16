from celery import shared_task
from django.utils import timezone
from datetime import timedelta
from users.models import User, RoleEnum
from documents.models import Document, DocumentStatus
from .models import Notification


@shared_task(bind=True, max_retries=3, default_retry_delay=5)
def send_document_notification(self, document_id):
    try:
        doc = Document.objects.get(pk=document_id)
        recipients_qs = None
        if doc.target_department_id:
            recipients_qs = doc.target_department.members.exclude(id=doc.owner_id)
        else:
            recipients_qs = User.objects.filter(
                is_active=True,
                role__in=[RoleEnum.USER, RoleEnum.DEPARTMENT_HEAD]
            ).exclude(id=doc.owner_id)
        if not recipients_qs.exists():
            return "No recipients found for this document"
        base_msg = f"Новый документ '{doc.title}' требует ознакомления."
        if doc.review_deadline:
            base_msg += f" Срок: {doc.review_deadline.strftime('%d.%m.%Y')}."
        link_url = f"/documents/{doc.id}/"
        current_time = timezone.now()
        notifications_to_create = []
        for user in recipients_qs.iterator(chunk_size=100):
            notifications_to_create.append(
                Notification(
                    recipient=user,
                    message=base_msg,
                    link=link_url,
                    type='DOCUMENT_REVIEW',
                    created_at=current_time,
                    is_read=False
                )
            )
            if len(notifications_to_create) >= 500:
                Notification.objects.bulk_create(notifications_to_create)
                notifications_to_create.clear()
        if notifications_to_create:
            Notification.objects.bulk_create(notifications_to_create)
        return f"Successfully processed notifications for Doc #{document_id}"
    except Document.DoesNotExist:
        print(f"Error: Document {document_id} does not exist.")
        return None
    except Exception as exc:
        self.retry(exc=exc, countdown=5)


@shared_task
def send_deadline_reminders():
    now = timezone.now()
    count_created = 0
    for days_before in (3, 1):
        target_date = (now + timedelta(days=days_before)).date()
        docs = Document.objects.filter(
            review_deadline=target_date,
            status=DocumentStatus.PENDING_APPROVAL,
        )
        for doc in docs:
            recipients_ids = doc.approval_routes.values_list('approver_id', flat=True)
            for uid in recipients_ids:
                obj, created = Notification.objects.get_or_create(
                    recipient_id=uid,
                    type='DEADLINE_REMINDER',
                    link=f'/documents/{doc.id}/',
                    defaults={
                        'message': (
                            f"Напоминание: срок ознакомления с «{doc.title}» "
                            f"истекает {doc.review_deadline.strftime('%d.%m.%Y')}."
                        ),
                    },
                )
                if created:
                    count_created += 1
    return f"Deadline reminders sent: {count_created}"


@shared_task
def generate_report_async(user_id, fmt):
    from users.models import User
    from analytics.services import ReportService
    user = User.objects.get(pk=user_id)
    if fmt == 'pdf':
        content = ReportService.to_pdf()
        filename = f'report_{user.id}_{timezone.now().strftime("%Y%m%d")}.pdf'
        content_type = 'application/pdf'
    else:
        content = ReportService.to_excel()
        filename = f'report_{user.id}_{timezone.now().strftime("%Y%m%d")}.xlsx'
        content_type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    from django.core.files.base import ContentFile
    from documents.models import AuditLog
    log = AuditLog.objects.create(
        user=user,
        action='GENERATE_REPORT',
        object_type='Report',
        details={'format': fmt, 'filename': filename}
    )
    Notification.objects.create(
        recipient=user,
        message=f'Отчёт "{filename}" готов к скачиванию',
        type='SYSTEM',
        link=f'/api/analytics/report/{fmt}/'
    )
    return {'filename': filename, 'log_id': log.id}