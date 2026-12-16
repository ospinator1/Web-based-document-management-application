import unittest

from documents.models import DocumentStatus


class TestDocumentStatus(unittest.TestCase):
    """Тесты перечисления статусов документов."""

    def test_values(self):
        expected = {
            DocumentStatus.DRAFT: 'DRAFT',
            DocumentStatus.PENDING_APPROVAL: 'PENDING',
            DocumentStatus.APPROVED: 'APPROVED',
            DocumentStatus.REJECTED: 'REJECTED',
            DocumentStatus.ARCHIVED: 'ARCHIVED',
        }
        for status, value in expected.items():
            with self.subTest(status=status):
                self.assertEqual(status.value, value)

    def test_choices_count(self):
        self.assertEqual(len(DocumentStatus.choices), 5)