import pytest

from notifications.views import NotificationViewSet
from users.models import User


@pytest.fixture
def make_view(get_request):
    def _make(user, params=None):
        v = NotificationViewSet()
        v.request = get_request(user, params)
        v.format_kwarg = None
        return v
    return _make


class TestGetQueryset:
    def test_filters_by_recipient(self, make_view, mocker):
        user = User(id=1)
        mgr = mocker.patch('notifications.views.Notification.objects')
        qs = mocker.MagicMock()
        mgr.filter.return_value = qs
        qs.order_by.return_value = 'OWN'

        assert make_view(user).get_queryset() == 'OWN'
        mgr.filter.assert_called_once_with(recipient=user)

    @pytest.mark.parametrize('param,expected_bool', [
        ('true', True),
        ('false', False),
    ])
    def test_is_read_filter(self, make_view, mocker, param, expected_bool):
        user = User(id=1)
        v = make_view(user, params={'is_read': param})

        mgr = mocker.patch('notifications.views.Notification.objects')
        qs = mocker.MagicMock()
        mgr.filter.return_value = qs
        qs.order_by.return_value = qs
        qs.filter.return_value = 'RESULT'

        assert v.get_queryset() == 'RESULT'
        qs.filter.assert_called_once_with(is_read=expected_bool)

    def test_no_filter_when_absent(self, make_view, mocker):
        user = User(id=1)
        mgr = mocker.patch('notifications.views.Notification.objects')
        qs = mocker.MagicMock()
        mgr.filter.return_value = qs
        qs.order_by.return_value = 'ALL'

        assert make_view(user).get_queryset() == 'ALL'
        qs.filter.assert_not_called()


class TestMarkAllRead:
    def test_updates_and_returns_count(self, make_view, mocker):
        v = make_view(User(id=1))
        qs = mocker.MagicMock()
        qs.filter.return_value.update.return_value = 3
        mocker.patch.object(v, 'get_queryset', return_value=qs)

        resp = v.mark_all_read(v.request)

        assert resp.status_code == 200
        assert resp.data['marked_as_read'] == 3
        qs.filter.assert_called_once_with(is_read=False)
        qs.filter.return_value.update.assert_called_once_with(is_read=True)


class TestUnreadCount:
    def test_returns_count(self, make_view, mocker):
        v = make_view(User(id=1))
        qs = mocker.MagicMock()
        qs.filter.return_value.count.return_value = 5
        mocker.patch.object(v, 'get_queryset', return_value=qs)

        resp = v.unread_count(v.request)

        assert resp.data == {'unread_count': 5}


class TestMarkRead:
    def test_already_read_no_save(self, make_view, mocker):
        v = make_view(User(id=1))
        n = mocker.MagicMock(is_read=True)
        v.get_object = lambda: n

        resp = v.mark_read(v.request, pk=1)

        assert resp.status_code == 200
        n.save.assert_not_called()

    def test_marks_and_saves(self, make_view, mocker):
        v = make_view(User(id=1))
        n = mocker.MagicMock(is_read=False)
        n.save = mocker.MagicMock()
        v.get_object = lambda: n

        ser = mocker.patch('notifications.views.NotificationSerializer')
        ser.return_value.data = {'is_read': True}

        resp = v.mark_read(v.request, pk=1)

        assert resp.status_code == 200
        n.save.assert_called_once_with(update_fields=['is_read'])
        assert n.is_read is True