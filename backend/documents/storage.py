from django.core.files.storage import Storage
from django.core.files.base import ContentFile
from bson import ObjectId
from .mongodb import MongoDBConnection


class GridFSStorage(Storage):
    def __init__(self):
        self.mongo = MongoDBConnection()
        self.fs = self.mongo.fs

    def deconstruct(self):
        return (
            'documents.storage.GridFSStorage',
            (),
            {}
        )

    def _open(self, name, mode='rb'):
        try:
            file_obj = self.fs.get(ObjectId(name))
            return ContentFile(file_obj.read(), name=file_obj.filename)
        except Exception:
            raise FileNotFoundError(f"Файл {name} не найден в GridFS")

    def _save(self, name, content):
        file_id = self.fs.put(content.read(), filename=name)
        return str(file_id)

    def exists(self, name):
        try:
            return self.fs.exists(ObjectId(name))
        except Exception:
            return False

    def delete(self, name):
        try:
            self.fs.delete(ObjectId(name))
        except Exception:
            pass

    def url(self, name):
        return f"/api/documents/{name}/download/"