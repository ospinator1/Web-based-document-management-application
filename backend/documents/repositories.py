from typing import Optional
from django.db.models import Q, QuerySet
from .models import Document
from users.models import User, RoleEnum


class DocumentRepository:
    @staticmethod
    def get_by_id(doc_id) -> Optional[Document]:
        try:
            return Document.objects.get(pk=doc_id)
        except Document.DoesNotExist:
            return None

    @staticmethod
    def get_visible_for(user: User) -> QuerySet:
        if user.role == RoleEnum.DIRECTOR:
            return Document.objects.all()
        if user.role == RoleEnum.AUDITOR:
            return Document.objects.all()
        if user.role == RoleEnum.DEPARTMENT_HEAD:
            return Document.objects.filter(target_department_id=user.department_id)
        return Document.objects.filter(
            Q(target_department_id=user.department_id)
            | Q(target_department__isnull=True)
        )

    @staticmethod
    def get_by_owner(owner: User) -> QuerySet:
        return Document.objects.filter(owner=owner)

    @staticmethod
    def get_by_department(dept) -> QuerySet:
        return Document.objects.filter(target_department=dept)

    @staticmethod
    def save(doc: Document) -> Document:
        doc.save()
        return doc

    @staticmethod
    def delete(doc: Document) -> None:
        doc.delete()