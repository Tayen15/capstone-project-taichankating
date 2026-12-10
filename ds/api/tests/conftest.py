"""Fixture test.

- `client`: DB sementara (dibuat dari sql/schema.sql + tests/fixture.sql) di server
  `TEST_DATABASE_URL`, lalu dihapus setelah test. Dilewati kalau env tidak diisi.
- `it_client`: langsung ke data dummy lengkap di `IT_DATABASE_URL` (read-only).
"""

import os
import uuid
from collections.abc import Iterator
from pathlib import Path

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg.conninfo import conninfo_to_dict, make_conninfo

from app.auth import AuthSettings
from app.db import Database
from app.main import create_app

ROOT = Path(__file__).resolve().parents[1]


NO_AUTH = AuthSettings(required=False)
TEST_SECRET = "test-secret-".ljust(40, "x")


def _client(url: str, auth: AuthSettings = NO_AUTH) -> Iterator[TestClient]:
    db = Database(url, max_size=2)
    db.open()
    try:
        with TestClient(create_app(db, auth)) as c:
            yield c
    finally:
        db.close()


@pytest.fixture(scope="session")
def fixture_db_url() -> Iterator[str]:
    admin = os.getenv("TEST_DATABASE_URL")
    if not admin:
        pytest.skip("TEST_DATABASE_URL belum diisi (lihat ds/api/README.md)")
    name = f"tk_analytics_test_{uuid.uuid4().hex[:8]}"
    with psycopg.connect(admin, autocommit=True) as conn:
        conn.execute(f'CREATE DATABASE "{name}"')
    url = make_conninfo(**{**conninfo_to_dict(admin), "dbname": name})
    try:
        with psycopg.connect(url, autocommit=True) as conn:
            conn.execute((ROOT / "sql" / "schema.sql").read_text())  # type: ignore[arg-type]
            conn.execute((ROOT / "tests" / "fixture.sql").read_text())  # type: ignore[arg-type]
        yield url
    finally:
        with psycopg.connect(admin, autocommit=True) as conn:
            conn.execute(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)')


@pytest.fixture(scope="session")
def client(fixture_db_url: str) -> Iterator[TestClient]:
    yield from _client(fixture_db_url)


@pytest.fixture(scope="session")
def it_url() -> str:
    url = os.getenv("IT_DATABASE_URL")
    if not url:
        pytest.skip("IT_DATABASE_URL belum diisi (data dummy lengkap)")
    return url


@pytest.fixture(scope="session")
def it_client(it_url: str) -> Iterator[TestClient]:
    yield from _client(it_url)


@pytest.fixture(scope="session")
def auth_client(fixture_db_url: str) -> Iterator[TestClient]:
    yield from _client(fixture_db_url, AuthSettings(required=True, secret=TEST_SECRET))
