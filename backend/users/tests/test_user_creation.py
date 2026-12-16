from django.test import SimpleTestCase
from users.models import User, UserGroup, RoleEnum


class TestUserCreation(SimpleTestCase):
    """Тесты создания пользователей."""

    def test_create_user_with_all_fields(self):
        """Создание пользователя со всеми полями."""
        user = User(
            username='testuser',
            email='test@example.com',
            first_name='Иван',
            last_name='Иванов',
            role=RoleEnum.USER,
        )
        self.assertEqual(user.username, 'testuser')
        self.assertEqual(user.email, 'test@example.com')
        self.assertEqual(user.first_name, 'Иван')
        self.assertEqual(user.last_name, 'Иванов')
        self.assertEqual(user.role, RoleEnum.USER)

    def test_create_user_default_role(self):
        """Пользователь должен иметь роль USER по умолчанию."""
        user = User(username='testuser')
        self.assertEqual(user.role, RoleEnum.USER)

    def test_create_user_with_department(self):
        """Создание пользователя с отделом."""
        hr = UserGroup(name='HR', id=1)
        user = User(username='testuser', department=hr)
        self.assertEqual(user.department, hr)