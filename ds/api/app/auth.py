"""Autentikasi: memakai token login API utama (apps/api), tanpa login terpisah.

Token = JWT HS256 dari `POST /v1/auth/login` di API utama, ditandatangani `AUTH_SECRET` yang sama.
Setiap request tetap membaca tabel `users`: akun nonaktif, role berubah, atau password diganti
(klaim `pv` = 16 hex pertama sha256 hash password) langsung mencabut akses.

Default hanya role `owner` (data omzet & pelanggan). Atur dengan `ANALYTICS_ROLES=owner,cashier`.
`AUTH_REQUIRED=false` hanya untuk dev/test lokal dan ditolak saat `APP_ENV=production`.
"""

import base64
import hashlib
import hmac
import json
import os
import time
import uuid
from dataclasses import dataclass
from typing import Annotated, Any

from fastapi import Depends, Request, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .errors import AppError

HEADER = base64.urlsafe_b64encode(b'{"alg":"HS256","typ":"JWT"}').rstrip(b"=").decode()
bearer = HTTPBearer(
    auto_error=False,
    scheme_name="bearerAuth",
    description="Token dari POST /v1/auth/login di API utama (apps/api), role owner",
)


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _b64url_decode(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def password_version(password_hash: str) -> str:
    return hashlib.sha256(password_hash.encode()).hexdigest()[:16]


def sign_token(secret: str, user_id: str, password_hash: str, ttl_seconds: int = 3600) -> str:
    """Sama dengan `signToken` di apps/api (dipakai test)."""
    now = int(time.time())
    payload = {
        "sub": user_id,
        "pv": password_version(password_hash),
        "iat": now,
        "exp": now + ttl_seconds,
    }
    body = f"{HEADER}.{_b64url(json.dumps(payload, separators=(',', ':')).encode())}"
    sig = hmac.new(secret.encode(), body.encode(), hashlib.sha256).digest()
    return f"{body}.{_b64url(sig)}"


def verify_token(secret: str, token: str, now: float | None = None) -> dict[str, Any] | None:
    parts = token.split(".")
    if len(parts) != 3 or parts[0] != HEADER:
        return None
    expected = _b64url(
        hmac.new(secret.encode(), f"{parts[0]}.{parts[1]}".encode(), hashlib.sha256).digest()
    )
    if not hmac.compare_digest(expected, parts[2]):
        return None
    try:
        payload = json.loads(_b64url_decode(parts[1]))
    except (ValueError, json.JSONDecodeError):
        return None
    if not isinstance(payload, dict) or not isinstance(payload.get("sub"), str):
        return None
    exp = payload.get("exp")
    if not isinstance(exp, int | float) or exp <= (now if now is not None else time.time()):
        return None
    return payload


@dataclass(frozen=True)
class AuthSettings:
    required: bool = True
    secret: str | None = None
    roles: tuple[str, ...] = ("owner",)

    @classmethod
    def from_env(cls) -> "AuthSettings":
        roles = tuple(
            r.strip() for r in os.getenv("ANALYTICS_ROLES", "owner").split(",") if r.strip()
        )
        return cls(
            required=os.getenv("AUTH_REQUIRED", "true") != "false",
            secret=os.getenv("AUTH_SECRET") or None,
            roles=roles or ("owner",),
        )

    def validate(self) -> None:
        """Dipanggil saat server start: gagal cepat kalau setelan tidak aman."""
        if not self.required:
            if os.getenv("APP_ENV") == "production":
                raise RuntimeError("AUTH_REQUIRED=false tidak boleh saat APP_ENV=production")
            return
        if not self.secret or len(self.secret) < 32:
            raise RuntimeError(
                "AUTH_SECRET wajib diisi (sama dengan API utama, minimal 32 karakter)"
            )


@dataclass(frozen=True)
class Principal:
    user_id: str | None
    role: str


def require_staff(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Security(bearer)] = None,
) -> Principal:
    settings: AuthSettings = request.app.state.auth
    if not settings.required:
        return Principal(user_id=None, role="dev")
    unauthorized = AppError(
        401, "UNAUTHORIZED", "Silakan login dulu (token dari POST /v1/auth/login di API utama)"
    )
    if credentials is None or credentials.scheme.lower() != "bearer" or not settings.secret:
        raise unauthorized
    payload = verify_token(settings.secret, credentials.credentials)
    if not payload:
        raise unauthorized
    try:
        user_id = str(uuid.UUID(payload["sub"]))
    except ValueError as exc:
        raise unauthorized from exc
    row = request.app.state.db.fetch_one(
        "SELECT role, password_hash, deactivated_at FROM users WHERE user_id = %(id)s::uuid",
        {"id": user_id},
    )
    if not row or row["deactivated_at"] is not None:
        raise unauthorized
    if not hmac.compare_digest(password_version(row["password_hash"]), str(payload.get("pv", ""))):
        raise unauthorized
    if row["role"] not in settings.roles:
        raise AppError(403, "FORBIDDEN", "Dasbor analitik hanya untuk owner")
    return Principal(user_id=user_id, role=row["role"])


Staff = Annotated[Principal, Depends(require_staff)]
