import pytest
from rest_framework.request import Request
from rest_framework.test import APIRequestFactory


@pytest.fixture(autouse=True)
def _fast_hashing(settings):
    settings.PASSWORD_HASHERS = ['django.contrib.auth.hashers.MD5PasswordHasher']


@pytest.fixture
def api_factory():
    return APIRequestFactory()


@pytest.fixture
def post_request(api_factory):
    def _make(user, payload):
        raw = api_factory.post('/', payload, format='json')
        req = Request(raw)
        req.user = user
        return req
    return _make


@pytest.fixture
def get_request(api_factory):
    def _make(user, params=None):
        raw = api_factory.get('/', data=params or {})
        req = Request(raw)
        req.user = user
        return req
    return _make