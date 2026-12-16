from django.test import SimpleTestCase

from keycloak_auth.authentication import KeycloakAuthentication
from users.models import RoleEnum


class TestKeycloakExtractRole(SimpleTestCase):
    """Тесты реальной логики extract_role (чистая функция, без моков)."""

    def setUp(self):
        self.auth = KeycloakAuthentication()

    def _payload(self, roles):
        return {'realm_access': {'roles': roles}}

    def test_director_role(self):
        result = self.auth.extract_role(self._payload(['DIRECTOR']))
        self.assertEqual(result, RoleEnum.DIRECTOR)

    def test_department_head_role(self):
        result = self.auth.extract_role(self._payload(['DEPARTMENT_HEAD']))
        self.assertEqual(result, RoleEnum.DEPARTMENT_HEAD)

    def test_user_role(self):
        result = self.auth.extract_role(self._payload(['USER']))
        self.assertEqual(result, RoleEnum.USER)

    def test_case_insensitive(self):
        result = self.auth.extract_role(self._payload(['director']))
        self.assertEqual(result, RoleEnum.DIRECTOR)

    def test_unknown_role_defaults_to_user(self):
        result = self.auth.extract_role(self._payload(['UNKNOWN']))
        self.assertEqual(result, RoleEnum.USER)

    def test_empty_roles_defaults_to_user(self):
        result = self.auth.extract_role(self._payload([]))
        self.assertEqual(result, RoleEnum.USER)

    def test_missing_realm_access_defaults_to_user(self):
        result = self.auth.extract_role({})
        self.assertEqual(result, RoleEnum.USER)

    def test_priority_director_over_head(self):
        """Если обе роли — приоритет у DIRECTOR."""
        result = self.auth.extract_role(
            self._payload(['DEPARTMENT_HEAD', 'DIRECTOR'])
        )
        self.assertEqual(result, RoleEnum.DIRECTOR)