import json
from pathlib import Path
from django.core.management.base import BaseCommand
from users.models import User, UserGroup, RoleEnum


class Command(BaseCommand):
    help = 'Заполняет базу данных пользователями из realm-export.json'

    def handle(self, *args, **options):
        # Путь к JSON файлу
        json_path = Path(__file__).resolve().parents[3] / 'realm-export.json'
        
        if not json_path.exists():
            self.stdout.write(self.style.ERROR(f'Файл не найден: {json_path}'))
            return

        self.stdout.write(self.style.NOTICE(f'Чтение файла: {json_path}'))

        with open(json_path, 'r', encoding='utf-8') as f:
            data = json.load(f)

        users_data = data.get('users', [])
        self.stdout.write(f'Найдено пользователей: {len(users_data)}')

        # Создаём отделы
        groups = data.get('groups', [])
        self.stdout.write(f'\nСоздание отделов: {len(groups)}')
        for group in groups:
            UserGroup.objects.get_or_create(name=group['name'])
            self.stdout.write(f'  + {group["name"]}')

        # Создаём пользователей
        self.stdout.write(f'\nСоздание пользователей...')
        created = 0
        for i, u in enumerate(users_data, 1):
            username = u.get('username', '')
            if not username:
                continue

            # Определяем роль
            realm_roles = u.get('realmRoles', [])
            role = RoleEnum.USER
            if 'DIRECTOR' in realm_roles:
                role = RoleEnum.DIRECTOR
            elif 'DEPARTMENT_HEAD' in realm_roles:
                role = RoleEnum.DEPARTMENT_HEAD

            # Определяем отдел
            user_groups = u.get('groups', [])
            department = None
            if user_groups:
                dept_name = user_groups[0]
                department = UserGroup.objects.filter(name=dept_name).first()

            # Создаём пользователя
            user, is_new = User.objects.get_or_create(
                username=username,
                defaults={
                    'email': u.get('email', ''),
                    'first_name': u.get('firstName', ''),
                    'last_name': u.get('lastName', ''),
                    'role': role,
                    'department': department,
                    'is_active': True,
                }
            )
            
            if is_new:
                created += 1
                user.set_unusable_password()  # Пароль не нужен, авторизация через Keycloak
                user.save()

            if i % 100 == 0:
                self.stdout.write(f'  Обработано: {i}/{len(users_data)}')

        self.stdout.write(self.style.SUCCESS(
            f'\n Seed завершён!'
            f'\n  Создано пользователей: {created}'
            f'\n  Всего в БД: {User.objects.count()}'
            f'\n  Отделов: {UserGroup.objects.count()}'
        ))