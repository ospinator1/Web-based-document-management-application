import pytest
from users.models import RoleEnum, User


class TestUserHasPermission:
    """Матрица прав как чистая функция от роли."""

    @pytest.mark.parametrize('role,perm,expected', [
        (RoleEnum.DIRECTOR, 'view_all_documents', True),
        (RoleEnum.DIRECTOR, 'view_department_documents', True),
        (RoleEnum.DIRECTOR, 'create_document', True),
        (RoleEnum.DEPARTMENT_HEAD, 'view_all_documents', False),
        (RoleEnum.DEPARTMENT_HEAD, 'view_department_documents', True),
        (RoleEnum.DEPARTMENT_HEAD, 'create_document', True),
        (RoleEnum.USER, 'view_own_documents', True),
        (RoleEnum.USER, 'create_document', False),
        (RoleEnum.USER, 'view_all_documents', False),
    ])
    def test_matrix(self, role, perm, expected):
        assert User(role=role).has_permission(perm) is expected

    def test_unknown_permission_is_false(self):
        assert User(role=RoleEnum.DIRECTOR).has_permission('nope') is False


class TestUserIsHeadOf:
    """is_head_of — чистая логика без БД (сравнение id)."""

    def test_false_when_role_not_head(self):
        u = User(role=RoleEnum.USER, department_id=1)
        assert u.is_head_of(type('D', (), {'id': 1})()) is False

    def test_false_when_department_none(self):
        u = User(role=RoleEnum.DEPARTMENT_HEAD, department_id=1)
        assert u.is_head_of(None) is False

    def test_false_when_user_has_no_department(self):
        u = User(role=RoleEnum.DEPARTMENT_HEAD, department_id=None)
        assert u.is_head_of(type('D', (), {'id': 1})()) is False

    def test_true_for_same_department(self):
        u = User(role=RoleEnum.DEPARTMENT_HEAD, department_id=7)
        assert u.is_head_of(type('D', (), {'id': 7})()) is True

    def test_accepts_raw_id(self):
        u = User(role=RoleEnum.DEPARTMENT_HEAD, department_id=7)
        assert u.is_head_of(7) is True

    def test_false_for_other_department(self):
        u = User(role=RoleEnum.DEPARTMENT_HEAD, department_id=7)
        assert u.is_head_of(type('D', (), {'id': 8})()) is False