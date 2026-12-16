import jwt
import requests
from django.conf import settings
from rest_framework import authentication, exceptions
from users.models import User, RoleEnum, UserGroup


# Кэш для JWKS ключей, чтобы не дергать Keycloak при каждом запросе
_JWKS_CACHE = {'keys': None}


def _fetch_jwks():
    if _JWKS_CACHE['keys'] is not None:
        return _JWKS_CACHE['keys']
    url = (
        f"{settings.KEYCLOAK_SERVER_URL}/realms/"
        f"{settings.KEYCLOAK_REALM}/protocol/openid-connect/certs"
    )
    try:
        resp = requests.get(url, timeout=5)
        resp.raise_for_status()
        data = resp.json()
        _JWKS_CACHE['keys'] = data.get('keys', [])
        return _JWKS_CACHE['keys']
    except Exception as e:
        raise exceptions.AuthenticationFailed(f'Ошибка получения ключей Keycloak: {e}')


class KeycloakAuthentication(authentication.BaseAuthentication):
    """
    Аутентификация через Keycloak с жесткой привязкой ролей и отделов
    исключительно по username пользователя.
    
    ВАЖНО: НЕ перезаписывает first_name и last_name из Keycloak,
    чтобы избежать проблемы с кодировкой (кракозябры).
    Имена берутся из БД (куда их записал seed_data.py в правильной кодировке UTF-8).
    """

    def authenticate(self, request):
        auth_header = request.headers.get('Authorization', '')
        if not auth_header.startswith('Bearer '):
            return None
        token = auth_header.split(' ', 1)[1].strip()
        if not token:
            return None
        try:
            payload = self._decode_token(token)
        except Exception as e:
            raise exceptions.AuthenticationFailed(f'Невалидный токен: {e}')
        user = self._sync_user(payload)
        if user is None or not user.is_active:
            raise exceptions.AuthenticationFailed('Пользователь отключен')
        # Сохраняем payload в request для возможного использования в views
        request.keycloak_payload = payload
        return (user, payload)

    def _decode_token(self, token: str) -> dict:
        """Декодирует JWT токен. Поддерживает RS256 и HS256."""
        header = jwt.get_unverified_header(token)
        kid = header.get('kid')
        alg = header.get('alg', 'RS256')

        # HS256 — симметричный ключ
        if alg == 'HS256':
            client_secret = getattr(settings, 'KEYCLOAK_CLIENT_SECRET', '')
            if not client_secret or client_secret == 'your-client-secret':
                raise exceptions.AuthenticationFailed(
                    'KEYCLOAK_CLIENT_SECRET не настроен для HS256'
                )
            return jwt.decode(
                token,
                key=client_secret,
                algorithms=['HS256'],
                options={'verify_aud': False},
            )

        # RS256 — асимметричный ключ
        keys = _fetch_jwks()
        public_key = None
        for key in keys:
            if key.get('kid') == kid:
                public_key = jwt.algorithms.RSAAlgorithm.from_jwk(key)
                break
        if public_key is None:
            raise exceptions.AuthenticationFailed('Публичный ключ не найден')
        return jwt.decode(
            token,
            key=public_key,
            algorithms=['RS256'],
            options={'verify_aud': False},
        )

    def _get_department_by_username(self, username: str):
        """Определяет отдел строго по префиксу логина."""
        dept_map = {
            'it_': 'IT',
            'hr_': 'HR',
            'sales_': 'Sales',
            'fin_': 'Finance',
            'doc_': 'DocumentFlow',
        }
        username_lower = username.lower()
        for prefix, dept_name in dept_map.items():
            if prefix in username_lower:
                group, _ = UserGroup.objects.get_or_create(name=dept_name)
                return group
        return None

    def _sync_user(self, payload: dict):
        """
        Синхронизирует пользователя из Keycloak в БД.
        
        ВАЖНО: НЕ перезаписывает first_name и last_name из Keycloak,
        чтобы избежать проблемы с кодировкой (кракозябры).
        Имена берутся из БД (куда их записал seed_data.py в правильной кодировке UTF-8).
        """
        username = payload.get('preferred_username')
        if not username:
            return None

        email = payload.get('email', '') or ''

        # Жёсткая привязка ролей по логину
        role = RoleEnum.USER
        if username == 'director':
            role = RoleEnum.DIRECTOR
        elif username in ['it_head', 'hr_head', 'sales_head', 'fin_head', 'doc_head']:
            role = RoleEnum.DEPARTMENT_HEAD

        # Жёсткая привязка отдела по логину
        department = None
        if role != RoleEnum.DIRECTOR:
            department = self._get_department_by_username(username)

        # Создаем или получаем пользователя
        # ВАЖНО: first_name и last_name НЕ передаются в defaults,
        # чтобы не затирать уже существующие правильные значения из seed_data.py
        user, created = User.objects.get_or_create(
            username=username,
            defaults={
                'email': email,
                'role': role,
                'department': department,
                'is_active': True,
            },
        )

        # ПРИНУДИТЕЛЬНАЯ СИНХРОНИЗАЦИЯ
        changed = False

        # Обновляем ТОЛЬКО email (не трогаем first_name и last_name!)
        if email and user.email != email:
            user.email = email
            changed = True

        # Принудительно ставим роль
        if user.role != role:
            user.role = role
            changed = True

        # Принудительно ставим отдел
        if user.department_id != (department.id if department else None):
            user.department = department
            changed = True

        # Для новых пользователей — устанавливаем unusable password
        if created:
            user.set_unusable_password()
            changed = True

        if changed:
            user.save(update_fields=['email', 'role', 'department'])

        return user