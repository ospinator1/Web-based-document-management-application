import pytest

from users.views import UserViewSet
from users.models import User, RoleEnum


@pytest.fixture
def view_factory(get_request):
    def _make(user):
        v = UserViewSet()
        v.request = get_request(user)
        return v
    return _make


class TestUserViewSetQueryset:
    def test_director_gets_all(self, view_factory, mocker):
        mgr = mocker.patch('users.views.User.objects')
        mgr.all.return_value = 'ALL'
        assert view_factory(User(role=RoleEnum.DIRECTOR)).get_queryset() == 'ALL'
        mgr.all.assert_called_once()

    def test_head_gets_department(self, view_factory, mocker):
        user = User(role=RoleEnum.DEPARTMENT_HEAD, department_id=2)
        mgr = mocker.patch('users.views.User.objects')
        mgr.filter.return_value = 'DEPT'
        assert view_factory(user).get_queryset() == 'DEPT'
        mgr.filter.assert_called_once_with(department_id=2)

    def test_user_gets_only_self(self, view_factory, mocker):
        user = User(id=7, role=RoleEnum.USER, department_id=2)
        mgr = mocker.patch('users.views.User.objects')
        mgr.filter.return_value = 'SELF'
        assert view_factory(user).get_queryset() == 'SELF'
        mgr.filter.assert_called_once_with(id=7)