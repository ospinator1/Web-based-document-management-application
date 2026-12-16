from unittest.mock import patch

from django.test import SimpleTestCase

from keycloak_auth.authentication import KeycloakAuthentication
from users.models import UserGroup


class TestKeycloakExtractDepartment(SimpleTestCase):
    """Тесты реальной логики extract_department.

    Мокается только ORM (UserGroup.objects), сам extract_department исполняется.
    """

    def setUp(self):
        self.auth = KeycloakAuthentication()

    def _payload(self, username, groups=None):
        return {
            'preferred_username': username,
            'groups': groups or [],
        }

    @patch('keycloak_auth.authentication.UserGroup.objects')
    def test_from_groups(self, mock_group_objects):
        mock_group_objects.filter.return_value.first.return_value = UserGroup(
            name='HR', id=1,
        )

        result = self.auth.extract_department(self._payload('u', groups=['HR']))

        self.assertEqual(result.name, 'HR')
        mock_group_objects.filter.assert_called_once_with(name='HR')

    @patch('keycloak_auth.authentication.UserGroup.objects')
    def test_prefixes(self, mock_group_objects):
        cases = [
            ('it_user_1', 'IT'),
            ('hr_user_1', 'HR'),
            ('sales_user_1', 'Sales'),
            ('finance_user_1', 'Finance'),
            ('documentflow_user_1', 'DocumentFlow'),
        ]
        for username, dept_name in cases:
            with self.subTest(username=username):
                mock_group_objects.filter.return_value.first.return_value = UserGroup(
                    name=dept_name,
                )
                result = self.auth.extract_department(self._payload(username))
                self.assertIsNotNone(result)
                self.assertEqual(result.name, dept_name)

    @patch('keycloak_auth.authentication.UserGroup.objects')
    def test_no_match_returns_none(self, mock_group_objects):
        mock_group_objects.filter.return_value.first.return_value = None

        result = self.auth.extract_department(self._payload('unknown_user'))

        self.assertIsNone(result)