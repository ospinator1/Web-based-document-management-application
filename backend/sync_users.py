import json
import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from users.models import User, UserGroup, RoleEnum

JSON_PATH = '/keycloak/realm-export.json'

print("Начало синхронизации...")

with open(JSON_PATH, 'r', encoding='utf-8-sig') as f:
    data = json.load(f)
# 1. Создаем отделы
groups_map = {}
for group in data.get('groups', []):
    g, _ = UserGroup.objects.get_or_create(name=group['name'])
    groups_map[group['name']] = g
    print(f"   Отдел: {g.name}")

# 2. Маппинг префиксов
DEPT_PREFIX_MAP = {
    'it_': 'IT',
    'hr_': 'HR',
    'sales_': 'Sales',
    'finance_': 'Finance',
    'fin_': 'Finance',
    'documentflow_': 'DocumentFlow',
    'doc_': 'DocumentFlow',
}

# 3. Создаем пользователей
created = updated = 0
for u in data.get('users', []):
    username = u.get('username')
    if not username:
        continue
        
    # Роль
    roles = u.get('realmRoles', [])
    if 'DIRECTOR' in roles: role = RoleEnum.DIRECTOR
    elif 'DEPARTMENT_HEAD' in roles: role = RoleEnum.DEPARTMENT_HEAD
    else: role = RoleEnum.USER
    
    # Отдел
    dept = None
    user_groups = u.get('groups', [])
    
    # Сначала пробуем взять из групп Keycloak
    if user_groups and role != RoleEnum.DIRECTOR:
        for grp_name in user_groups:
            if grp_name in groups_map:
                dept = groups_map[grp_name]
                break
    
    # Fallback на префикс логина
    if not dept and role != RoleEnum.DIRECTOR:
        lower_username = username.lower()
        for prefix, dept_name in DEPT_PREFIX_MAP.items():
            if prefix in lower_username:
                dept = groups_map.get(dept_name)
                break
    
    # Запись в БД
    user, is_created = User.objects.update_or_create(
        username=username,
        defaults={
            'email': u.get('email', ''),
            'first_name': u.get('firstName', ''),
            'last_name': u.get('lastName', ''),
            'role': role,
            'department': dept,
            'is_active': u.get('enabled', True),
        }
    )
    
    if is_created:
        created += 1
        user.set_unusable_password()
        user.save(update_fields=['password'])
    else:
        updated += 1

print(f"\nГОТОВО!")
print(f"   Создано новых: {created}")
print(f"   Обновлено существующих: {updated}")
print(f"   Всего пользователей: {User.objects.count()}")
print(f"   Всего отделов: {UserGroup.objects.count()}")