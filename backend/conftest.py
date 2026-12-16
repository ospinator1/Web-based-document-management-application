import django
from django.conf import settings


def pytest_configure():
    """Настройка Django для pytest."""
    settings.DJANGO_SETTINGS_MODULE = 'config.settings'
    django.setup()