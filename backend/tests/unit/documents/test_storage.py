import pytest
from bson import ObjectId

from documents.storage import GridFSStorage


@pytest.fixture
def storage(mocker):
    fs = mocker.MagicMock()
    conn = mocker.patch('documents.storage.MongoDBConnection')
    conn.return_value.fs = fs
    s = GridFSStorage()
    return s, fs


class TestSave:
    def test_reads_content_and_returns_str_id(self, storage):
        s, fs = storage
        oid = ObjectId()
        fs.put.return_value = oid
        content = type('C', (), {'read': lambda self: b'data'})()

        name = s._save('f.txt', content)

        assert name == str(oid)
        fs.put.assert_called_once_with(b'data', filename='f.txt')


class TestOpen:
    def test_reads_from_fs(self, storage):
        s, fs = storage
        fobj = type('F', (), {
            'read': lambda self: b'payload',
            'filename': 'f.txt',
        })()
        fs.get.return_value = fobj

        cf = s._open(str(ObjectId()), 'rb')
        assert cf.read() == b'payload'

    def test_missing_raises(self, storage):
        s, fs = storage
        fs.get.side_effect = Exception('boom')
        with pytest.raises(FileNotFoundError):
            s._open(str(ObjectId()))


class TestExists:
    def test_true(self, storage):
        s, fs = storage
        fs.exists.return_value = True
        assert s.exists(str(ObjectId())) is True

    def test_invalid_returns_false(self, storage):
        s, fs = storage
        fs.exists.side_effect = Exception('bad')
        assert s.exists('nope') is False


class TestDelete:
    def test_swallows_errors(self, storage):
        s, fs = storage
        fs.delete.side_effect = Exception('x')
        s.delete('nope')


class TestDeconstruct:
    def test_contract(self, storage):
        s, _ = storage
        path, args, kwargs = s.deconstruct()
        assert path == 'documents.storage.GridFSStorage'
        assert args == () and kwargs == {}