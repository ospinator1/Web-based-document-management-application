from rest_framework import serializers
from .models import (
    Document, ApprovalRoute, DocumentVersion,
    DocumentType, ApprovalTemplate, AuditLog,
)


class DocumentTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = DocumentType
        fields = ['id', 'code', 'name', 'required_fields', 'allowed_roles']


class ApprovalTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ApprovalTemplate
        fields = ['id', 'name', 'document_type', 'steps']


class DocumentSerializer(serializers.ModelSerializer):
    owner_name = serializers.CharField(source='owner.get_full_name', read_only=True)
    target_department_name = serializers.CharField(
        source='target_department.name', read_only=True, default=None,
    )
    document_type_name = serializers.CharField(
        source='document_type.name', read_only=True, default=None,
    )

    class Meta:
        model = Document
        fields = [
            'id', 'title', 'description', 'status', 'version',
            'owner', 'owner_name', 'target_department', 'target_department_name',
            'document_type', 'document_type_name',
            'review_deadline', 'file', 'original_filename',
            'rejection_comment', 'registration_number', 'registration_date',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['owner', 'created_at', 'updated_at', 'version', 'status', 'original_filename', 'rejection_comment']


class DocumentCreateSerializer(serializers.ModelSerializer):
    file = serializers.FileField(required=False, write_only=True)

    class Meta:
        model = Document
        fields = ['title', 'description', 'target_department', 'document_type', 'review_deadline', 'file']


class DocumentUpdateSerializer(serializers.ModelSerializer):
    file = serializers.FileField(required=False, write_only=True)

    class Meta:
        model = Document
        fields = ['title', 'description', 'target_department', 'document_type', 'review_deadline', 'file']


class DocumentVersionSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.get_full_name', read_only=True)

    class Meta:
        model = DocumentVersion
        fields = ['id', 'version', 'title', 'description', 'original_filename', 'created_at', 'created_by', 'created_by_name']


class ApprovalRouteSerializer(serializers.ModelSerializer):
    approver_name = serializers.CharField(source='approver.get_full_name', read_only=True)

    class Meta:
        model = ApprovalRoute
        fields = ['id', 'document', 'approver', 'approver_name',
                  'order', 'status', 'comment', 'decided_at']
        read_only_fields = ['status', 'decided_at', 'order']


class AuditLogSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)

    class Meta:
        model = AuditLog
        fields = ['id', 'user', 'user_name', 'action', 'object_type', 'object_id', 'details', 'created_at']