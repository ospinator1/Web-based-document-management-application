from .models import Document, DocumentStatus
from users.models import User, UserGroup


class DocumentFactory:
    @staticmethod
    def create_draft(title: str, owner: User, dept: UserGroup = None, description: str = '') -> Document:
        return Document(
            title=title, description=description, owner=owner,
            target_department=dept, status=DocumentStatus.DRAFT, version=1,
        )

    @staticmethod
    def create_from_template(template_id, owner: User, dept: UserGroup = None) -> Document:
        return DocumentFactory.create_draft(
            title=f"Документ по шаблону #{template_id}", owner=owner, dept=dept,
        )

    @staticmethod
    def create_new_version(old_doc: Document) -> Document:
        new_doc = Document(
            title=old_doc.title, description=old_doc.description,
            owner=old_doc.owner, target_department=old_doc.target_department,
            status=DocumentStatus.DRAFT, version=old_doc.version + 1,
        )
        old_doc.status = DocumentStatus.ARCHIVED
        old_doc.save(update_fields=['status', 'updated_at'])
        return new_doc