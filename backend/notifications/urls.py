from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import NotificationViewSet, TaskViewSet

router = DefaultRouter()
router.register(r'notifications', NotificationViewSet, basename='notification')
router.register(r'tasks', TaskViewSet, basename='task')

urlpatterns = [
    path('', include(router.urls)),
]