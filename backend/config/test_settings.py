from .settings import *

# Переопределяем хост для локального запуска тестов из Windows
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': 'web_docs',
        'USER': 'admin',
        'PASSWORD': 'secure_password',
        'HOST': 'localhost',  # <--- Меняем docker-хост на localhost
        'PORT': '5432',
        'OPTIONS': {
            'options': '-c client_encoding=utf8'  # <--- Принудительный UTF-8
        }
    }
}