import pytest

from documents.views import DocumentViewSet
from documents.models import DocumentStatus
from users.models import User, RoleEnum


@pytest.fixture
def make_view(get_request):
    def _make(user):
        v = DocumentViewSet()
        v.request = get_request(user)
        return v
    return _make


@pytest.fixture
def run_action(make_view, mocker):
    def _run(user):
        v = make_view(user)
        qs = mocker.MagicMock()
        qs.filter.return_value = qs
        qs.exclude.return_value = qs
        qs.order_by.return_value = qs
        v.get_queryset = lambda: qs
        ser = mocker.patch('documents.views.DocumentSerializer')
        ser.return_value.data = []
        v.my_tasks(v.request)
        return qs
    return _run


class TestMyTasksFilters:
    def test_director_filters_pending(self, run_action):
        qs = run_action(User(role=RoleEnum.DIRECTOR))
        qs.filter.assert_called_once_with(status=DocumentStatus.PENDING_APPROVAL)

    def test_head_filters_dept_draft_and_pending_excluding_owner(self, run_action):
        user = User(id=1, role=RoleEnum.DEPARTMENT_HEAD, department_id=3)
        qs = run_action(user)
        qs.filter.assert_called_once_with(
            target_department_id=3,
            status__in=[DocumentStatus.DRAFT, DocumentStatus.PENDING_APPROVAL],
        )
        qs.exclude.assert_called_once_with(owner=user)

    def test_employee_filters_dept_pending_excluding_owner(self, run_action):
        user = User(id=1, role=RoleEnum.USER, department_id=3)
        qs = run_action(user)
        qs.filter.assert_called_once_with(
            target_department_id=3,
            status=DocumentStatus.PENDING_APPROVAL,
        )
        qs.exclude.assert_called_once_with(owner=user)