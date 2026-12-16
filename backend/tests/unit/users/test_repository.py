import pytest

from users.repositories import UserRepository
from users.models import RoleEnum, User


class TestGetByUsername:
    def test_missing_returns_none(self, mocker):
        mgr = mocker.patch('users.repositories.User.objects')
        mgr.get.side_effect = User.DoesNotExist
        assert UserRepository.get_by_username('x') is None

    def test_found(self, mocker):
        mgr = mocker.patch('users.repositories.User.objects')
        mgr.get.return_value = 'U'
        assert UserRepository.get_by_username('x') == 'U'
        mgr.get.assert_called_once_with(username='x')


class TestGetVisibleFor:
    @pytest.fixture
    def chain(self, mocker):
        qs = mocker.MagicMock()
        qs.filter.return_value = qs
        qs.exclude.return_value = qs
        return qs

    def test_director_excludes_self(self, chain, mocker):
        user = User(id=1, role=RoleEnum.DIRECTOR)
        mgr = mocker.patch('users.repositories.User.objects')
        mgr.filter.return_value = chain
        UserRepository.get_visible_for(user)
        chain.exclude.assert_called_once_with(pk=1)

    def test_head_filters_department_and_user_role(self, chain, mocker):
        user = User(role=RoleEnum.DEPARTMENT_HEAD, department_id=3)
        mgr = mocker.patch('users.repositories.User.objects')
        mgr.filter.return_value = chain
        UserRepository.get_visible_for(user)
        chain.filter.assert_called_once_with(department_id=3, role=RoleEnum.USER)

    def test_employee_filters_pk_self(self, chain, mocker):
        user = User(id=42, role=RoleEnum.USER)
        mgr = mocker.patch('users.repositories.User.objects')
        mgr.filter.return_value = chain
        UserRepository.get_visible_for(user)
        chain.filter.assert_called_once_with(pk=42)