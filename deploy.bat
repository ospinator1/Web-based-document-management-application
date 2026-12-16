@echo off
chcp 65001 >nul
echo === Начало развёртывания системы ===

echo [1/6] Остановка текущих контейнеров...
docker-compose down

echo [2/6] Сборка Docker-образов...
docker-compose build --no-cache

echo [3/6] Запуск сервисов...
docker-compose up -d

echo [4/6] Ожидание готовности PostgreSQL...
timeout /t 15 /nobreak >nul

echo [5/6] Применение миграций Django...
docker-compose exec backend python manage.py migrate --noinput

echo [6/6] Загрузка начальных данных...
docker-compose exec backend python /app/seed_data.py

echo === Развёртывание завершено ===
echo Frontend: http://localhost:3000
echo Backend:  http://localhost:8000
echo Keycloak: http://localhost:8090
pause