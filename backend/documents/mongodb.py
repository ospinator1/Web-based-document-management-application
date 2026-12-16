import gridfs
from pymongo import MongoClient
from django.conf import settings


class MongoDBConnection:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance.client = MongoClient(settings.MONGO_URI)
            cls._instance.db = cls._instance.client[settings.MONGO_DB]
            cls._instance._fs = gridfs.GridFS(cls._instance.db, collection="documents")
        return cls._instance

    @property
    def fs(self):
        return self._instance._fs