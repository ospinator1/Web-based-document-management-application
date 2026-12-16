from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import UserViewSet, UserGroupViewSet, logout_view

router = DefaultRouter()
router.register(r'groups', UserGroupViewSet, basename='user-groups')
router.register(r'users', UserViewSet, basename='user')

urlpatterns = [
    path('', include(router.urls)),
    path('logout/', logout_view, name='logout'),
]