from django.test import SimpleTestCase

from documents.models import Document, DocumentStatus
from users.models import User, UserGroup, RoleEnum


class TestDocumentCreation(SimpleTestCase):
    """Тесты создания документов (in-memory, без БД)."""

    def test_create_document_with_all_fields(self):
        owner = User(username='owner', role=RoleEnum.USER)
        hr = UserGroup(name='HR')
        doc = Document(
            title='Приказ №123',
            description='Описание',
            owner=owner,
            target_department=hr,
            status=DocumentStatus.DRAFT,
            version=1,
        )
        self.assertEqual(doc.title, 'Приказ №123')
        self.assertEqual(doc.description, 'Описание')
        self.assertEqual(doc.owner, owner)
        self.assertEqual(doc.target_department, hr)
        self.assertEqual(doc.status, DocumentStatus.DRAFT)
        self.assertEqual(doc.version, 1)

    def test_create_document_default_status(self):
        owner = User(username='owner')
        doc = Document(title='Test', owner=owner)
        self.assertEqual(doc.status, DocumentStatus.DRAFT)

    def test_create_document_default_version(self):
        owner = User(username='owner')
        doc = Document(title='Test', owner=owner)
        self.assertEqual(doc.version, 1)

    def test_create_public_document(self):
        owner = User(username='owner')
        doc = Document(title='Public', owner=owner, target_department=None)
        self.assertIsNone(doc.target_department)