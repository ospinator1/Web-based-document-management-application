import pytest
from users.models import RoleEnum


class TestRoleEnumContract:
    """Контракт справочника ролей — не должен меняться при рефакторинге."""

    @pytest.mark.parametrize('member,value,label', [
        (RoleEnum.DIRECTOR, 'DIRECTOR', 'Директор'),
        (RoleEnum.DEPARTMENT_HEAD, 'DEPARTMENT_HEAD', 'Руководитель отдела'),
        (RoleEnum.USER, 'USER', 'Сотрудник'),
    ])
    def test_member_value_and_label(self, member, value, label):
        assert member.value == value
        assert member.label == label

    def test_only_three_roles(self):
        assert {r.value for r in RoleEnum} == {
            'DIRECTOR', 'DEPARTMENT_HEAD', 'USER',
        }