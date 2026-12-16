import pytest
from django.db.models import Q

from documents.views import DocumentViewSet
from users.models import User, RoleEnum


@pytest.fixture
def view_factory(get_request):
    def _make(user):
        v = DocumentViewSet()
        v.request = get_request(user)
        return v
    return _make


class TestGetQuerysetDirector:
    def test_returns_all(self, view_factory, mocker):
        user = User(id=1, role=RoleEnum.DIRECTOR)
        mgr = mocker.patch('documents.views.Document.objects')
        mgr.all.return_value.select_related.return_value = 'ALL'

        assert view_factory(user).get_queryset() == 'ALL'
        mgr.all.assert_called_once()


class TestGetQuerysetWithDepartment:
    def test_filters_own_department_or_public(self, view_factory, mocker):
        user = User(id=1, role=RoleEnum.USER, department_id=7)
        mgr = mocker.patch('documents.views.Document.objects')
        qs = mocker.MagicMock()
        mgr.select_related.return_value = qs
        qs.filter.return_value = 'DEPT'

        assert view_factory(user).get_queryset() == 'DEPT'

        expected = Q(target_department_id=7) | Q(target_department__isnull=True)
        qs.filter.assert_called_once_with(expected)


class TestGetQuerysetWithoutDepartment:
    def test_filters_only_public(self, view_factory, mocker):
        user = User(id=1, role=RoleEnum.USER, department_id=None)
        mgr = mocker.patch('documents.views.Document.objects')
        qs = mocker.MagicMock()
        mgr.select_related.return_value = qs
        qs.filter.return_value = 'PUBLIC'

        assert view_factory(user).get_queryset() == 'PUBLIC'
        qs.filter.assert_called_once_with(target_department__isnull=True)