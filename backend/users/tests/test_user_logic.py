from django.test import SimpleTestCase

from users.models import User, UserGroup, RoleEnum


class TestUserStr(SimpleTestCase):
    """Тесты __str__."""

    def test_returns_username(self):
        user = User(username='director')
        self.assertEqual(str(user), 'director')


class TestUserFullName(SimpleTestCase):
    """Тесты метода get_full_name (чистая логика, без моков)."""

    def test_with_first_and_last(self):
        user = User(first_name='Иван', last_name='Иванов')
        self.assertEqual(user.get_full_name(), 'Иван Иванов')

    def test_only_first_name(self):
        user = User(first_name='Иван', last_name='')
        self.assertEqual(user.get_full_name(), 'Иван')

    def test_only_last_name(self):
        user = User(first_name='', last_name='Иванов')
        self.assertEqual(user.get_full_name(), 'Иванов')

    def test_no_names_fallback_username(self):
        user = User(username='testuser', first_name='', last_name='')
        self.assertEqual(user.get_full_name(), 'testuser')

    def test_whitespace_only_names(self):
        user = User(username='u1', first_name='   ', last_name='   ')
        self.assertEqual(user.get_full_name(), 'u1')


class TestUserPermissions(SimpleTestCase):
    """Тесты реальной логики has_permission (без моков)."""

    def test_director_has_view_all(self):
        user = User(role=RoleEnum.DIRECTOR)
        self.assertTrue(user.has_permission('view_all_documents'))

    def test_director_has_create(self):
        user = User(role=RoleEnum.DIRECTOR)
        self.assertTrue(user.has_permission('create_document'))

    def test_head_has_view_department(self):
        user = User(role=RoleEnum.DEPARTMENT_HEAD)
        self.assertTrue(user.has_permission('view_department_documents'))

    def test_head_has_create(self):
        user = User(role=RoleEnum.DEPARTMENT_HEAD)
        self.assertTrue(user.has_permission('create_document'))

    def test_head_no_view_all(self):
        user = User(role=RoleEnum.DEPARTMENT_HEAD)
        self.assertFalse(user.has_permission('view_all_documents'))

    def test_user_has_view_own(self):
        user = User(role=RoleEnum.USER)
        self.assertTrue(user.has_permission('view_own_documents'))

    def test_user_no_create(self):
        user = User(role=RoleEnum.USER)
        self.assertFalse(user.has_permission('create_document'))

    def test_user_no_view_all(self):
        user = User(role=RoleEnum.USER)
        self.assertFalse(user.has_permission('view_all_documents'))


class TestUserIsHeadOf(SimpleTestCase):
    """Тесты реальной логики is_head_of (без моков)."""

    def test_true_for_own_department(self):
        hr = UserGroup(name='HR', id=1)
        user = User(role=RoleEnum.DEPARTMENT_HEAD, department=hr)
        self.assertTrue(user.is_head_of(hr))

    def test_false_for_wrong_role(self):
        hr = UserGroup(name='HR', id=1)
        user = User(role=RoleEnum.USER, department=hr)
        self.assertFalse(user.is_head_of(hr))

    def test_false_for_other_department(self):
        hr = UserGroup(name='HR', id=1)
        it = UserGroup(name='IT', id=2)
        user = User(role=RoleEnum.DEPARTMENT_HEAD, department=hr)
        self.assertFalse(user.is_head_of(it))

    def test_false_when_user_has_no_department(self):
        hr = UserGroup(name='HR', id=1)
        user = User(role=RoleEnum.DEPARTMENT_HEAD, department=None)
        self.assertFalse(user.is_head_of(hr))