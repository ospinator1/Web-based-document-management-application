import pytest

from notifications import tasks
from users.models import RoleEnum


def _fake_doc(target_department=None, owner_id=1, title='T',
              review_deadline=None, id=10):
    doc = type('FakeDoc', (), {})()
    doc.id = id
    doc.title = title
    doc.owner_id = owner_id
    doc.target_department = target_department
    doc.review_deadline = review_deadline
    return doc


def _qs(mocker, *, exists=True, users=(), count=0):
    qs = mocker.MagicMock()
    qs.exists.return_value = exists
    qs.iterator.return_value = iter(users)
    qs.count.return_value = count
    return qs


class TestDepartmentScoped:
    def test_excludes_owner(self, mocker):
        dept = mocker.MagicMock()
        doc = _fake_doc(target_department=dept, owner_id=1)
        dept.members.exclude.return_value = _qs(mocker, exists=False)

        mocker.patch.object(tasks.Document.objects, 'get', return_value=doc)
        bulk = mocker.patch.object(tasks.Notification.objects, 'bulk_create')

        tasks.send_document_notification.apply(args=[10]).get()

        dept.members.exclude.assert_called_once_with(id=1)
        bulk.assert_not_called()

    def test_no_recipients_returns_early(self, mocker):
        dept = mocker.MagicMock()
        doc = _fake_doc(target_department=dept, owner_id=1)
        dept.members.exclude.return_value = _qs(mocker, exists=False)

        mocker.patch.object(tasks.Document.objects, 'get', return_value=doc)
        bulk = mocker.patch.object(tasks.Notification.objects, 'bulk_create')

        result = tasks.send_document_notification.apply(args=[10]).get()

        bulk.assert_not_called()
        assert result == 'No recipients found for this document'


class TestPublicScoped:
    def test_filters_active_users_and_roles(self, mocker):
        doc = _fake_doc(target_department=None, owner_id=1)
        mocker.patch.object(tasks.Document.objects, 'get', return_value=doc)
        user_filter = mocker.patch.object(tasks.User.objects, 'filter')
        mocker.patch.object(tasks.Notification.objects, 'bulk_create')

        base = mocker.MagicMock()
        base.exclude.return_value = _qs(mocker, exists=False)
        user_filter.return_value = base

        tasks.send_document_notification.apply(args=[10]).get()

        user_filter.assert_called_once_with(
            is_active=True,
            role__in=[RoleEnum.USER, RoleEnum.DEPARTMENT_HEAD],
        )
        base.exclude.assert_called_once_with(id=1)


class TestMissingDocument:
    def test_returns_none(self, mocker):
        mocker.patch.object(
            tasks.Document.objects, 'get',
            side_effect=tasks.Document.DoesNotExist,
        )
        result = tasks.send_document_notification.apply(args=[999]).get()
        assert result is None


from users.models import User


class TestBulkCreatePath:
    def test_creates_notification_objects_for_recipients(self, mocker):
        users = [User(id=1), User(id=2)]
        dept = mocker.MagicMock()
        doc = _fake_doc(target_department=dept, owner_id=99,
                        title='T', review_deadline=None)
        dept.members.exclude.return_value = _qs(
            mocker, exists=True, users=users, count=2,
        )

        mocker.patch.object(tasks.Document.objects, 'get', return_value=doc)
        bulk = mocker.patch.object(tasks.Notification.objects, 'bulk_create')

        tasks.send_document_notification.apply(args=[10]).get()

        assert bulk.call_count == 1
        batch = bulk.call_args.args[0]
        assert len(batch) == 2
        assert [n.recipient for n in batch] == users
        assert all(n.type == 'DOCUMENT_REVIEW' for n in batch)
        assert all("'T'" in n.message for n in batch)