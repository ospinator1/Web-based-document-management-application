import pytest

from notifications.signals import notify_department_on_document_change
from documents.models import DocumentStatus


class _Doc:
    def __init__(self, status, review_deadline=None, id=1):
        self.status = status
        self.review_deadline = review_deadline
        self.id = id


@pytest.fixture
def delay_mock(mocker):
    task = mocker.patch('notifications.signals.send_document_notification')
    return task.delay


class TestSignalFires:
    def test_new_approved(self, delay_mock):
        notify_department_on_document_change(
            sender=None, instance=_Doc(DocumentStatus.APPROVED), created=True)
        delay_mock.assert_called_once_with(1)

    def test_new_draft_with_deadline(self, delay_mock):
        notify_department_on_document_change(
            sender=None,
            instance=_Doc(DocumentStatus.DRAFT, review_deadline='2026-01-01'),
            created=True)
        delay_mock.assert_called_once_with(1)

    def test_update_with_status_field_to_approved(self, delay_mock):
        notify_department_on_document_change(
            sender=None, instance=_Doc(DocumentStatus.APPROVED),
            created=False, update_fields=['status'])
        delay_mock.assert_called_once_with(1)

    def test_update_without_update_fields_checks_status(self, delay_mock):
        notify_department_on_document_change(
            sender=None, instance=_Doc(DocumentStatus.APPROVED),
            created=False, update_fields=None)
        delay_mock.assert_called_once_with(1)


class TestSignalSilent:
    def test_new_draft_without_deadline(self, delay_mock):
        notify_department_on_document_change(
            sender=None, instance=_Doc(DocumentStatus.DRAFT), created=True)
        delay_mock.assert_not_called()

    def test_update_without_status_field(self, delay_mock):
        notify_department_on_document_change(
            sender=None, instance=_Doc(DocumentStatus.APPROVED),
            created=False, update_fields=['title'])
        delay_mock.assert_not_called()

    def test_update_with_status_field_to_draft(self, delay_mock):
        notify_department_on_document_change(
            sender=None, instance=_Doc(DocumentStatus.DRAFT),
            created=False, update_fields=['status'])
        delay_mock.assert_not_called()


class TestSignalResilience:
    def test_broker_error_is_swallowed(self, delay_mock):
        delay_mock.side_effect = RuntimeError('broker down')
        notify_department_on_document_change(
            sender=None, instance=_Doc(DocumentStatus.APPROVED), created=True)