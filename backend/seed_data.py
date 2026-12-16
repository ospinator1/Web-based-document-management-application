import os
import sys
import json
import django
from datetime import date, timedelta

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from faker import Faker
from django.utils import timezone
from django.core.files.base import ContentFile

from users.models import User, UserGroup, RoleEnum
from documents.models import Document, DocumentStatus, ApprovalRoute, ApprovalStatus
from notifications.models import Notification, Task

fake = Faker('ru_RU')
Faker.seed(42)

JSON_PATH = os.environ.get('REALM_EXPORT_PATH', '/keycloak/realm-export.json')
RESET = '--reset' in sys.argv

ST_DRAFT = DocumentStatus.DRAFT
ST_PENDING = DocumentStatus.PENDING_APPROVAL
ST_APPROVED = DocumentStatus.APPROVED

DEPTS = ['IT', 'HR', 'Sales', 'Finance', 'DocumentFlow']
PREFIX_MAP = {
    'it_': 'IT', 'hr_': 'HR', 'sales_': 'Sales',
    'finance_': 'Finance', 'fin_': 'Finance',
    'documentflow_': 'DocumentFlow', 'doc_': 'DocumentFlow',
}
ROLE_MAP = {
    'ADMIN': RoleEnum.DIRECTOR, 'DIRECTOR': RoleEnum.DIRECTOR,
    'DEPARTMENT_HEAD': RoleEnum.DEPARTMENT_HEAD, 'USER': RoleEnum.USER,
}
FIXED_NAMES = {
    'director': ('Александр', 'Петров'),
    'admin': ('Админ', 'Системный'),
    'it_head': ('Иван', 'Сидоров'),
    'hr_head': ('Мария', 'Иванова'),
    'sales_head': ('Дмитрий', 'Козлов'),
    'fin_head': ('Елена', 'Смирнова'),
    'finance_head': ('Елена', 'Смирнова'),
    'doc_head': ('Андрей', 'Волков'),
    'documentflow_head': ('Андрей', 'Волков'),
}


# ============================================================================
# ХЕЛПЕРЫ
# ============================================================================

def fields(model):
    return {f.name for f in model._meta.get_fields()}


def only(model, **kw):
    names = fields(model)
    return {k: v for k, v in kw.items() if k in names}


def clean(obj):
    if isinstance(obj, dict):
        return {(k.strip() if isinstance(k, str) else k): clean(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [clean(i) for i in obj]
    if isinstance(obj, str):
        return obj.strip()
    return obj


def due_in(days, hour=18):
    return (timezone.now() + timedelta(days=days)).replace(
        hour=hour, minute=0, second=0, microsecond=0)


def display_name(user) -> str:
    """Возвращает читаемое имя пользователя: ФИО или username как fallback."""
    if not user:
        return 'Неизвестный пользователь'
    full = f'{user.last_name} {user.first_name}'.strip()
    return full or user.username


def clean_title(title: str) -> str:
    """Убирает из заголовка технический логин в скобках вида (it_user_5)."""
    if not title:
        return title
    import re
    return re.sub(r'\s*\([a-zA-Z0-9_]+\)\s*$', '', title).strip()


def load_realm():
    if not os.path.exists(JSON_PATH):
        print(f'   {JSON_PATH} не найден — генерируем пользователей сами')
        return {}
    with open(JSON_PATH, 'r', encoding='utf-8-sig') as f:
        return clean(json.load(f))


def sync_departments(data):
    print('\n=== 1. Отделы ===')
    departments = {}
    names = [g.get('name') for g in data.get('groups', []) if g.get('name')] or DEPTS
    for name in names:
        g, created = UserGroup.objects.get_or_create(name=name)
        departments[name] = g
        print(f'   {name}: {"создан" if created else "есть"}')
    for name in DEPTS:
        departments.setdefault(name, UserGroup.objects.get_or_create(name=name)[0])
    return departments


def dept_by_username(username, departments):
    low = username.lower()
    for prefix, name in PREFIX_MAP.items():
        if low.startswith(prefix):
            return departments.get(name)
    return None


def sync_users(data, departments):
    print('\n=== 2. Пользователи ===')
    users_json = data.get('users', [])
    if not users_json:
        users_json = [{'username': 'director', 'realmRoles': ['DIRECTOR']}]
        pref = {'IT': 'it', 'HR': 'hr', 'Sales': 'sales',
                'Finance': 'finance', 'DocumentFlow': 'documentflow'}
        for dept in DEPTS:
            p = pref[dept]
            users_json.append({'username': f'{p}_head',
                               'realmRoles': ['DEPARTMENT_HEAD'], 'groups': [dept]})
            for i in range(1, 6):
                users_json.append({'username': f'{p}_user_{i}',
                                   'realmRoles': ['USER'], 'groups': [dept]})

    existing = {u.username: u for u in User.objects.all()}
    to_create, to_update = [], []

    for item in users_json:
        username = (item.get('username') or '').strip()
        if not username:
            continue

        role = RoleEnum.USER
        for r in item.get('realmRoles', []):
            if r in ROLE_MAP:
                role = ROLE_MAP[r]
                break
        if username.endswith('_head'):
            role = RoleEnum.DEPARTMENT_HEAD
        if username in ('director', 'admin'):
            role = RoleEnum.DIRECTOR

        department = None
        if role != RoleEnum.DIRECTOR:
            for g in item.get('groups', []):
                if g in departments:
                    department = departments[g]
                    break
            if department is None:
                department = dept_by_username(username, departments)

        # имена из JSON битые — берём справочник или Faker
        if username in FIXED_NAMES:
            first_name, last_name = FIXED_NAMES[username]
        else:
            first_name, last_name = fake.first_name(), fake.last_name()

        payload = only(
            User,
            email=item.get('email') or f'{username}@company.com',
            first_name=first_name, last_name=last_name,
            role=role, department=department,
            is_active=bool(item.get('enabled', True)),
        )

        if username in existing:
            user = existing[username]
            changed = False
            for f, v in payload.items():
                if getattr(user, f) != v:
                    setattr(user, f, v)
                    changed = True
            if changed:
                to_update.append(user)
        else:
            user = User(username=username, **payload)
            user.set_unusable_password()
            to_create.append(user)

    User.objects.bulk_create(to_create, batch_size=500)
    if to_update:
        User.objects.bulk_update(to_update, list(payload.keys()), batch_size=500)

    print(f'   Создано: {len(to_create)}, обновлено: {len(to_update)}')
    print(f'   Всего: {User.objects.count()}')


def create_documents():
    print('\n=== 3. Документы ===')
    director = User.objects.filter(role=RoleEnum.DIRECTOR).order_by('id').first()
    heads = list(User.objects.filter(role=RoleEnum.DEPARTMENT_HEAD).select_related('department'))
    workers = list(User.objects.filter(role=RoleEnum.USER).select_related('department')[:20])

    systems = ['CRM', 'ERP', 'Billing', 'Portal', 'DocumentFlow']
    cycle = [ST_PENDING, ST_APPROVED, ST_DRAFT]
    docs = []

    for head in heads:
        dept = head.department
        dept_name = dept.name if dept else '—'
        for j in range(3):
            st = cycle[j % 3]
            num = j + 1
            if st == ST_PENDING:
                title = f'План развития отдела {dept_name} на 2027 год (№{num})'
            elif st == ST_APPROVED:
                title = f'Приказ №{num}: о премировании отдела {dept_name}'
            else:
                title = f'Регламент работы с клиентами v{num}.0 ({dept_name})'
            docs.append(Document(**only(
                Document, title=clean_title(title),
                description=fake.paragraph(nb_sentences=4),
                owner=head, target_department=dept, status=st, version=1,
                review_deadline=(date.today() + timedelta(days=7 + j * 5)) if st != ST_DRAFT else None,
            )))

    if director:
        for k in range(3):
            docs.append(Document(**only(
                Document,
                title=f'Генеральный приказ №{k + 1}: изменения в организационной структуре',
                description='Утверждаются изменения в организационной структуре компании.',
                owner=director, target_department=None, status=ST_APPROVED, version=1,
                review_deadline=date.today() + timedelta(days=14),
            )))

    # ✅ ИСПРАВЛЕНО: используем ФИО вместо username
    for user in workers[:10]:
        full_name = display_name(user)
        docs.append(Document(**only(
            Document, title=clean_title(f'Черновик: план работ на неделю — {full_name}'),
            description=fake.text(max_nb_chars=200),
            owner=user, target_department=user.department,
            status=ST_DRAFT, version=1, review_deadline=None,
        )))

    Document.objects.bulk_create(docs, batch_size=500)
    print(f'   Создано: {len(docs)}')

    attached = 0
    for doc in Document.objects.all():
        if getattr(doc, 'file', None):
            continue
        doc.file.save(f'doc_{doc.id}.txt',
                      ContentFile(f'{doc.title}\n\n{doc.description}\n'.encode('utf-8')),
                      save=False)
        if 'original_filename' in fields(Document):
            doc.original_filename = f'doc_{doc.id}.txt'
        doc.save()
        attached += 1
    print(f'   Файлов добавлено: {attached}')


def make_task(assignee, creator, document, title, description, priority, days):
    kw = only(Task, assignee=assignee, created_by=creator, document=document,
              title=clean_title(title), description=description, status='PENDING',
              priority=priority, due_date=due_in(days))
    if document is None and 'document' in fields(Task):
        if not Task._meta.get_field('document').null:
            return None
    return Task.objects.create(**kw)


def notify(user, message, link, ntype):
    Notification.objects.create(**only(
        Notification, recipient=user, message=message, link=link, type=ntype))


def create_routes_and_tasks():
    print('\n=== 4. Маршруты, задачи, уведомления ===')
    directors = list(User.objects.filter(role=RoleEnum.DIRECTOR))
    heads = list(User.objects.filter(role=RoleEnum.DEPARTMENT_HEAD).select_related('department'))
    workers = list(User.objects.filter(role=RoleEnum.USER).select_related('department'))

    routes = tasks = notifs = 0

    # 4.1 согласование: маршруты берём из бизнес-логики документа
    pending = list(Document.objects.filter(status=ST_PENDING))
    print(f'   Документов на согласовании: {len(pending)}')
    for doc in pending:
        if not ApprovalRoute.objects.filter(document=doc).exists():
            if hasattr(doc, 'create_default_route'):
                doc.create_default_route()
            else:
                for i, approver in enumerate((directors + [h for h in heads if h.id != doc.owner_id])[:3], 1):
                    ApprovalRoute.objects.create(**only(
                        ApprovalRoute, document=doc, approver=approver,
                        status=ApprovalStatus.PENDING, order=i))
        for route in ApprovalRoute.objects.filter(document=doc):
            routes += 1
            if make_task(route.approver, doc.owner, doc,
                         f'Согласовать: {doc.title}',
                         f'Принять решение по документу «{doc.title}».', 'HIGH', 5):
                tasks += 1
            notify(route.approver, f'Вам назначено согласование документа «{doc.title}»',
                   f'/documents/{doc.id}/', 'TASK_ASSIGNED')
            notifs += 1

    # 4.2 директор -> руководители
    if directors:
        d = directors[0]
        for head in heads:
            for i, (title, pr) in enumerate([
                ('Подготовить квартальный отчёт по отделу', 'HIGH'),
                ('Провести аудит процессов в отделе', 'MEDIUM'),
            ]):
                dn = head.department.name if head.department else '—'
                if make_task(head, d, None, f'{title} ({dn})',
                             'Задача от директора.', pr, 10 + i):
                    tasks += 1

    # 4.3 руководители -> сотрудники своего отдела
    # ✅ ИСПРАВЛЕНО: используем ФИО вместо username
    templates = [('Подготовить ежемесячный отчёт', 'MEDIUM'),
                 ('Обновить документацию по проекту', 'LOW'),
                 ('Завершить работы текущего спринта', 'HIGH')]
    for head in heads:
        if not head.department_id:
            continue
        members = [w for w in workers if w.department_id == head.department_id][:5]
        for i, m in enumerate(members):
            title, pr = templates[i % len(templates)]
            full_name = display_name(m)
            if make_task(m, head, None, f'{title} — {full_name}',
                         'Задача от руководителя отдела.', pr, 5 + i):
                tasks += 1

    # 4.4 кросс-функциональные
    # ✅ ИСПРАВЛЕНО: используем ФИО вместо username
    for i, user in enumerate(workers[:12]):
        if not workers:
            break
        other = workers[(i + 5) % len(workers)]
        full_name = display_name(user)
        if other.id != user.id and make_task(
                other, user, None, f'Согласовать требования с отделом — {full_name}',
                'Кросс-функциональная задача.', 'MEDIUM', 12):
            tasks += 1

    # 4.5 уведомления об ознакомлении
    for doc in Document.objects.filter(review_deadline__isnull=False).exclude(status=ST_DRAFT):
        members = (User.objects.filter(department_id=doc.target_department_id)
                   if doc.target_department_id else User.objects.filter(is_active=True))
        members = members.exclude(id=doc.owner_id)[:10]
        batch = [Notification(**only(
            Notification, recipient=m,
            message=f'Документ «{doc.title}» требует ознакомления до '
                    f'{doc.review_deadline.strftime("%d.%m.%Y")}.',
            link=f'/documents/{doc.id}/', type='DOCUMENT_REVIEW')) for m in members]
        if batch:
            Notification.objects.bulk_create(batch)
            notifs += len(batch)

    print(f'   Маршрутов: {routes}')
    print(f'   Задач: {tasks}')
    print(f'   Уведомлений: {notifs}')


def reset_data():
    print('\n=== Очистка (--reset) ===')
    Task.objects.all().delete()
    Notification.objects.all().delete()
    ApprovalRoute.objects.all().delete()
    Document.objects.all().delete()
    print('   Документы, маршруты, задачи, уведомления удалены')


def main():
    print('=' * 60)
    print('ЗАПОЛНЕНИЕ БАЗЫ ДАННЫХ')
    print('=' * 60)
    if RESET:
        reset_data()
    data = load_realm()
    departments = sync_departments(data)
    sync_users(data, departments)
    create_documents()
    create_routes_and_tasks()
    print('\n' + '=' * 60)
    print('ГОТОВО')
    print('=' * 60)
    print(f'   Отделов:         {UserGroup.objects.count()}')
    print(f'   Пользователей:   {User.objects.count()}')
    print(f'   Документов:      {Document.objects.count()}')
    print(f'   На согласовании: {Document.objects.filter(status=ST_PENDING).count()}')
    print(f'   Маршрутов:       {ApprovalRoute.objects.count()}')
    print(f'   Задач:           {Task.objects.count()}')
    print(f'   Уведомлений:     {Notification.objects.count()}')


if __name__ == '__main__':
    main()