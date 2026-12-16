import pytest
from django.db.models import Q

from documents.repositories import DocumentRepository
from users.models import RoleEnum, User


class TestGetVisibleFor:
    def test_director_returns_all(self, mocker):
        mgr = mocker.patch('documents.repositories.Document.objects')
        mgr.all.return_value = 'ALL'
        assert DocumentRepository.get_visible_for(
            User(role=RoleEnum.DIRECTOR)) == 'ALL'

    def test_head_filters_department(self, mocker):
        mgr = mocker.patch('documents.repositories.Document.objects')
        mgr.filter.return_value = 'DEPT'
        DocumentRepository.get_visible_for(
            User(role=RoleEnum.DEPARTMENT_HEAD, department_id=3))
        mgr.filter.assert_called_once_with(target_department_id=3)

    def test_user_filters_dept_or_public(self, mocker):
        mgr = mocker.patch('documents.repositories.Document.objects')
        mgr.filter.return_value = 'QS'
        DocumentRepository.get_visible_for(
            User(role=RoleEnum.USER, department_id=5))
        expected = Q(target_department_id=5) | Q(target_department__isnull=True)
        mgr.filter.assert_called_once_with(expected)