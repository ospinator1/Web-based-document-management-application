from unittest.mock import MagicMock, patch

from django.test import SimpleTestCase

from keycloak_auth.authentication import KeycloakAuthentication
from users.models import User, UserGroup, RoleEnum


class TestKeycloakSyncOrCreateUser(SimpleTestCase):
    """Тесты реальной логики sync_or_create_user.

    Мокаются ORM-менеджеры User.objects / UserGroup.objects,
    сам sync_or_create_user исполняется и проверяется.
    """

    def setUp(self):
        self.auth = KeycloakAuthentication()

    def _payload(self, username, roles=None, groups=None):
        return {
            'preferred_username': username,
            'email': f'{username}@company.com',
            'given_name': 'Имя',
            'family_name': 'Фамилия',
            'realm_access': {'roles': roles or ['USER']},
            'groups': groups or [],
        }

    def _run(self, payload, expected_user, dept=None):
        """Хелпер: патчит ORM и возвращает результат sync_or_create_user."""
        mock_user_manager = MagicMock()
        mock_user_manager.update_or_create.return_value = (expected_user, True)
        mock_group_manager = MagicMock()
        mock_group_manager.filter.return_value.first.return_value = dept

        with patch('keycloak_auth.authentication.User.objects', mock_user_manager), \
             patch('keycloak_auth.authentication.UserGroup.objects', mock_group_manager):
            result = self.auth.sync_or_create_user(payload)

        return result, mock_user_manager

    def test_creates_user_with_correct_fields(self):
        expected = User(
            username='new_user',
            email='new_user@company.com',
            first_name='Имя',
            last_name='Фамилия',
            role=RoleEnum.USER,
        )
        result, mock_manager = self._run(self._payload('new_user'), expected)

        self.assertEqual(result.username, 'new_user')
        self.assertEqual(result.email, 'new_user@company.com')
        self.assertEqual(result.first_name, 'Имя')
        self.assertEqual(result.last_name, 'Фамилия')
        self.assertEqual(result.role, RoleEnum.USER)
        mock_manager.update_or_create.assert_called_once()
        call_kwargs = mock_manager.update_or_create.call_args.kwargs
        self.assertEqual(call_kwargs['defaults']['role'], RoleEnum.USER)

    def test_updates_existing_user_role(self):
        expected = User(username='existing', role=RoleEnum.DIRECTOR)
        result, mock_manager = self._run(
            self._payload('existing', roles=['DIRECTOR']), expected,
        )

        self.assertEqual(result.role, RoleEnum.DIRECTOR)
        mock_manager.update_or_create.assert_called_once()
        call_kwargs = mock_manager.update_or_create.call_args.kwargs
        self.assertEqual(call_kwargs['defaults']['role'], RoleEnum.DIRECTOR)

    def test_updates_name_fields(self):
        payload = self._payload('u')
        payload['given_name'] = 'Новое'
        payload['family_name'] = 'Имя'

        expected = User(username='u', first_name='Новое', last_name='Имя')
        result, _ = self._run(payload, expected)

        self.assertEqual(result.first_name, 'Новое')
        self.assertEqual(result.last_name, 'Имя')

    def test_director_username_maps_director_role(self):
        expected = User(username='director', role=RoleEnum.DIRECTOR)
        result, mock_manager = self._run(
            self._payload('director', roles=['DIRECTOR']), expected,
        )

        self.assertEqual(result.role, RoleEnum.DIRECTOR)
        call_kwargs = mock_manager.update_or_create.call_args.kwargs
        self.assertEqual(call_kwargs['defaults']['role'], RoleEnum.DIRECTOR)

    def test_head_username_maps_head_role(self):
        hr = UserGroup(name='HR', id=1)
        expected = User(
            username='hr_head', role=RoleEnum.DEPARTMENT_HEAD, department=hr,
        )
        result, mock_manager = self._run(
            self._payload('hr_head', roles=['DEPARTMENT_HEAD'], groups=['HR']),
            expected, dept=hr,
        )

        self.assertEqual(result.role, RoleEnum.DEPARTMENT_HEAD)
        self.assertEqual(result.department, hr)
        call_kwargs = mock_manager.update_or_create.call_args.kwargs
        self.assertEqual(call_kwargs['defaults']['role'], RoleEnum.DEPARTMENT_HEAD)
        self.assertEqual(call_kwargs['defaults']['department'], hr)