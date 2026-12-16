import pytest

from documents.views import DocumentViewSet
from users.models import User, RoleEnum


class TestPerformCreate:
    @pytest.mark.parametrize('role', [
        RoleEnum.DIRECTOR, RoleEnum.DEPARTMENT_HEAD,
    ])
    def test_sets_owner_to_current_user(self, role, get_request, mocker):
        owner = User(id=5, role=role, department_id=1)
        view = DocumentViewSet()
        view.request = get_request(owner)
        serializer = mocker.MagicMock()

        view.perform_create(serializer)

        serializer.save.assert_called_once_with(owner=owner)