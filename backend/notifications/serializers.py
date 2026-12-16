from rest_framework import serializers
from .models import Notification, Task


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ['id', 'message', 'link', 'type', 'is_read', 'created_at']


class TaskSerializer(serializers.ModelSerializer):
    assignee_name = serializers.CharField(source='assignee.get_full_name', read_only=True)
    created_by_name = serializers.CharField(source='created_by.get_full_name', read_only=True, default='')
    document_title = serializers.CharField(source='document.title', read_only=True, default='')
    is_overdue = serializers.SerializerMethodField()

    class Meta:
        model = Task
        fields = [
            'id', 'assignee', 'assignee_name', 'created_by', 'created_by_name',
            'document', 'document_title', 'title', 'description',
            'status', 'priority', 'due_date', 'result', 'review_comment',
            'acknowledged_at', 'completed_at', 'created_at', 'is_overdue'
        ]
        read_only_fields = ['acknowledged_at', 'completed_at', 'is_overdue']

    def get_is_overdue(self, obj):
        return obj.is_overdue()


class TaskCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Task
        fields = ['assignee', 'document', 'title', 'description', 'priority', 'due_date']

    def create(self, validated_data):
        validated_data['created_by'] = self.context['request'].user
        task = Task.objects.create(**validated_data)
        
        Notification.objects.create(
            recipient=task.assignee,
            message=f'Вам назначена задача: {task.title}',
            type='TASK_ASSIGNED',
            link=f'/tasks/'
        )
        
        return task