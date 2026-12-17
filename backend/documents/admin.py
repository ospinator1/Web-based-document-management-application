from django.contrib import admin
from .models import Document


@admin.register(Document)
class DocumentAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'title',
        'status',
        'owner',
        'get_department',
        'document_type',
        'version',
        'created_at',
    )
    list_filter = ('status', 'document_type', 'target_department', 'created_at')
    search_fields = ('title', 'description', 'owner__username', 'registration_number')
    readonly_fields = ('created_at', 'updated_at', 'registration_number', 'registration_date', 'version')
    ordering = ('-created_at',)

    def get_department(self, obj):
        """Отображение названия отдела вместо объекта ForeignKey."""
        return obj.target_department.name if obj.target_department else '—'
    get_department.short_description = 'Отдел назначения'
    get_department.admin_order_field = 'target_department__name'