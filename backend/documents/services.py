from django.db import transaction
from .models import Document, DocumentStatus, DocumentVersion


class DocumentVersionService:
    @staticmethod
    @transaction.atomic
    def create_new_version(old_doc: Document, new_file, actor) -> Document:
        DocumentVersion.objects.create(
            document=old_doc, version=old_doc.version, file=old_doc.file,
            original_filename=old_doc.original_filename,
            title=old_doc.title, description=old_doc.description, created_by=actor,
        )
        old_doc.file = new_file
        old_doc.version += 1
        old_doc.status = DocumentStatus.DRAFT
        old_doc.save(update_fields=['file', 'version', 'status', 'updated_at'])
        return old_doc