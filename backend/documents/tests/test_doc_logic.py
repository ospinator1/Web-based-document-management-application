from unittest.mock import MagicMock

from django.test import SimpleTestCase

from documents.models import Document, DocumentStatus
from users.models import User, UserGroup, RoleEnum


class TestDocumentStr(SimpleTestCase):
    """Тесты __str__."""

    def test_returns_title_and_version(self):
        doc = Document(title='Приказ №123', version=2)
        self.assertEqual(str(doc), 'Приказ №123 (v2)')

    def test_version_one(self):
        doc = Document(title='Договор', version=1)
        self.assertEqual(str(doc), 'Договор (v1)')


class TestDocumentIncrementVersion(SimpleTestCase):
    """Тесты increment_version. Мокается только save (побочный эффект БД)."""

    def test_increments_by_one(self):
        doc = Document(title='Test', version=1)
        doc.save = MagicMock()

        doc.increment_version()

        self.assertEqual(doc.version, 2)
        doc.save.assert_called_once()

    def test_multiple_increments(self):
        doc = Document(title='Test', version=1)
        doc.save = MagicMock()

        doc.increment_version()
        doc.increment_version()
        doc.increment_version()

        self.assertEqual(doc.version, 4)
        self.assertEqual(doc.save.call_count, 3)


class TestDocumentVisibility(SimpleTestCase):
    """Тесты реальной логики can_be_viewed_by (без моков)."""

    def setUp(self):
        self.hr = UserGroup(name='HR', id=1)
        self.it = UserGroup(name='IT', id=2)

        self.director = User(role=RoleEnum.DIRECTOR)
        self.hr_head = User(role=RoleEnum.DEPARTMENT_HEAD, department=self.hr)
        self.hr_user = User(role=RoleEnum.USER, department=self.hr)
        self.it_user = User(role=RoleEnum.USER, department=self.it)

    def test_director_sees_anything(self):
        """Директор видит документы любого отдела и публичные."""
        doc_hr = Document(title='T', target_department=self.hr)
        doc_it = Document(title='T', target_department=self.it)
        doc_public = Document(title='T', target_department=None)
        for doc in (doc_hr, doc_it, doc_public):
            with self.subTest(dept=doc.target_department):
                self.assertTrue(doc.can_be_viewed_by(self.director))

    def test_head_sees_own_department(self):
        doc = Document(title='T', target_department=self.hr)
        self.assertTrue(doc.can_be_viewed_by(self.hr_head))

    def test_head_cannot_see_other_department(self):
        doc = Document(title='T', target_department=self.it)
        self.assertFalse(doc.can_be_viewed_by(self.hr_head))

    def test_user_sees_own_department(self):
        doc = Document(title='T', target_department=self.hr)
        self.assertTrue(doc.can_be_viewed_by(self.hr_user))

    def test_user_cannot_see_other_department(self):
        doc = Document(title='T', target_department=self.it)
        self.assertFalse(doc.can_be_viewed_by(self.hr_user))

    def test_public_doc_visible_to_all(self):
        doc = Document(title='T', target_department=None)
        self.assertTrue(doc.can_be_viewed_by(self.hr_user))
        self.assertTrue(doc.can_be_viewed_by(self.it_user))
        self.assertTrue(doc.can_be_viewed_by(self.hr_head))
        self.assertTrue(doc.can_be_viewed_by(self.director))


class TestDocumentEditing(SimpleTestCase):
    """Тесты реальной логики can_be_edited_by (без моков)."""

    def setUp(self):
        self.director = User(role=RoleEnum.DIRECTOR)
        self.owner = User(role=RoleEnum.USER)
        self.other = User(role=RoleEnum.USER)

    def test_director_edits_any(self):
        doc = Document(title='T', owner=self.owner, status=DocumentStatus.APPROVED)
        self.assertTrue(doc.can_be_edited_by(self.director))

    def test_owner_edits_draft(self):
        doc = Document(title='T', owner=self.owner, status=DocumentStatus.DRAFT)
        self.assertTrue(doc.can_be_edited_by(self.owner))

    def test_owner_cannot_edit_approved(self):
        doc = Document(title='T', owner=self.owner, status=DocumentStatus.APPROVED)
        self.assertFalse(doc.can_be_edited_by(self.owner))

    def test_other_cannot_edit(self):
        doc = Document(title='T', owner=self.owner, status=DocumentStatus.DRAFT)
        self.assertFalse(doc.can_be_edited_by(self.other))


class TestDocumentDeletion(SimpleTestCase):
    """Тесты реальной логики can_be_deleted_by (без моков)."""

    def setUp(self):
        self.director = User(role=RoleEnum.DIRECTOR)
        self.owner = User(role=RoleEnum.USER)
        self.other = User(role=RoleEnum.USER)

    def test_director_deletes_any(self):
        doc = Document(title='T', owner=self.owner)
        self.assertTrue(doc.can_be_deleted_by(self.director))

    def test_owner_deletes_own(self):
        doc = Document(title='T', owner=self.owner)
        self.assertTrue(doc.can_be_deleted_by(self.owner))

    def test_other_cannot_delete(self):
        doc = Document(title='T', owner=self.owner)
        self.assertFalse(doc.can_be_deleted_by(self.other))