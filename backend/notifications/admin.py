from django.contrib import admin
from .models import Notification, Task

@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ('id', 'recipient', 'type', 'is_read', 'created_at')
    list_filter = ('is_read', 'type', 'created_at')
    search_fields = ('message', 'recipient__username')
    readonly_fields = ('created_at',)
    ordering = ('-created_at',)

    def message_short(self, obj):
        return (obj.message[:50] + '...') if len(obj.message) > 50 else obj.message
    message_short.short_description = 'Сообщение'

@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = (
        'id', 'title', 'assignee', 'created_by', 'document', 
        'status', 'priority', 'due_date', 'created_at'
    )
    list_filter = ('status', 'priority', 'due_date', 'created_at')
    search_fields = ('title', 'description', 'assignee__username', 'created_by__username')
    readonly_fields = ('created_at', 'acknowledged_at', 'completed_at')
    ordering = ('-due_date',)