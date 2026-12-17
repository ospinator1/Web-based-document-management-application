from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User, UserGroup

@admin.register(User)
class CustomUserAdmin(BaseUserAdmin):
    list_display = (
        'username', 'first_name', 'last_name', 'email', 
        'role', 'department', 'position', 'is_active', 'is_blocked'
    )
    list_filter = ('is_active', 'is_staff', 'is_superuser', 'role', 'is_blocked', 'department')
    search_fields = ('username', 'first_name', 'last_name', 'email', 'position')
    ordering = ('-date_joined',)
    
    fieldsets = BaseUserAdmin.fieldsets + (
        ('Бизнес-данные', {'fields': ('role', 'department', 'position', 'is_blocked', 'block_reason')}),
    )

@admin.register(UserGroup)
class UserGroupAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'head')
    search_fields = ('name',)
    list_filter = ('head',)