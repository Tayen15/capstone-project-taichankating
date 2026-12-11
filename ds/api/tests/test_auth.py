"""Autentikasi memakai token API utama.

Owner boleh, kasir ditolak, akun nonaktif / password diganti langsung dicabut.
"""

import time
import uuid

import psycopg
import pytest

from app.auth import AuthSettings, sign_token, verify_token
from tests.conftest import TEST_SECRET

A = "/v1/analytics/overview?from=2026-11-02&to=2026-11-08"
USERS = {
    "owner": ("00000000-0000-7000-8000-0000000000f1", "owner", "$2a$10$ownerhash"),
    "cashier": ("00000000-0000-7000-8000-0000000000f2", "cashier", "$2a$10$cashierhash"),
    "gone": ("00000000-0000-7000-8000-0000000000f3", "owner", "$2a$10$gonehash"),
}


@pytest.fixture(scope="module", autouse=True)
def seed_users(fixture_db_url):
    with psycopg.connect(fixture_db_url, autocommit=True) as conn:
        for name, (uid, role, pw) in USERS.items():
            conn.execute(
                """INSERT INTO users
                     (user_id, full_name, username, password_hash, role, deactivated_at)
                   VALUES (%s, %s, %s, %s, %s, CASE WHEN %s THEN now() END)
                   ON CONFLICT DO NOTHING""",
                (uid, name, f"u_{name}", pw, role, name == "gone"),
            )


def token(name: str, secret: str = TEST_SECRET, **kw) -> dict:
    uid, _, pw = USERS[name]
    return {
        "authorization": f"Bearer {sign_token(secret, uid, kw.get('pw', pw), kw.get('ttl', 3600))}"
    }


def test_health_and_docs_are_public(auth_client):
    assert auth_client.get("/health").status_code == 200
    assert auth_client.get("/docs").status_code == 200


def test_owner_token_from_main_api_is_accepted(auth_client):
    res = auth_client.get(A, headers=token("owner"))
    assert res.status_code == 200
    assert res.json()["kpis"][0]["key"] == "revenue"


@pytest.mark.parametrize(
    ("headers", "status", "code"),
    [
        ({}, 401, "UNAUTHORIZED"),
        ({"authorization": "Bearer abc.def.ghi"}, 401, "UNAUTHORIZED"),
        ("wrong_secret", 401, "UNAUTHORIZED"),
        ("expired", 401, "UNAUTHORIZED"),
        ("password_changed", 401, "UNAUTHORIZED"),
        ("deactivated", 401, "UNAUTHORIZED"),
        ("cashier", 403, "FORBIDDEN"),
    ],
)
def test_rejections(auth_client, headers, status, code):
    if headers == "wrong_secret":
        headers = token("owner", secret="secret-lain-".ljust(40, "y"))
    elif headers == "expired":
        headers = token("owner", ttl=-10)
    elif headers == "password_changed":
        headers = token("owner", pw="$2a$10$passwordlama")
    elif headers == "deactivated":
        headers = token("gone")
    elif headers == "cashier":
        headers = token("cashier")
    res = auth_client.get(A, headers=headers)
    assert res.status_code == status
    assert res.json()["error"]["code"] == code


def test_token_format_matches_main_api():
    # Token contoh dari apps/api signToken (lihat apps/api/src/lib/auth.ts), secret = TEST_SECRET.
    uid = str(uuid.uuid4())
    t = sign_token(TEST_SECRET, uid, "hash")
    header = t.split(".")[0]
    assert header == "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9"
    assert verify_token(TEST_SECRET, t)["sub"] == uid
    assert verify_token(TEST_SECRET, t, now=time.time() + 7200) is None


def test_settings_refuse_weak_or_disabled_auth(monkeypatch):
    with pytest.raises(RuntimeError):
        AuthSettings(required=True, secret="pendek").validate()
    monkeypatch.setenv("APP_ENV", "production")
    with pytest.raises(RuntimeError):
        AuthSettings(required=False).validate()
