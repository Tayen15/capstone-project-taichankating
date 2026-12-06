"""Konfigurasi bot dari environment. Rahasia (token, secret) tidak pernah di-commit."""

import os
from dataclasses import dataclass, field


def _env(name: str, default: str = "") -> str:
    return os.environ.get(name, default).strip()


@dataclass(frozen=True)
class Settings:
    ai_url: str = field(default_factory=lambda: _env("AI_URL", "http://localhost:8000"))
    api_url: str = field(default_factory=lambda: _env("API_URL", "http://localhost:3000"))
    backend_mode: str = field(default_factory=lambda: _env("BACKEND_MODE", "mock"))
    web_url: str = field(default_factory=lambda: _env("WEB_URL", "http://localhost:4321"))
    http_timeout_s: float = field(default_factory=lambda: float(_env("HTTP_TIMEOUT_S", "10")))

    wa_access_token: str = field(default_factory=lambda: _env("WA_ACCESS_TOKEN"))
    wa_phone_number_id: str = field(default_factory=lambda: _env("WA_PHONE_NUMBER_ID"))
    wa_verify_token: str = field(default_factory=lambda: _env("WA_VERIFY_TOKEN"))
    wa_app_secret: str = field(default_factory=lambda: _env("WA_APP_SECRET"))
    wa_graph_version: str = field(default_factory=lambda: _env("WA_GRAPH_VERSION", "v27.0"))

    tg_bot_token: str = field(default_factory=lambda: _env("TG_BOT_TOKEN"))
    tg_webhook_secret: str = field(default_factory=lambda: _env("TG_WEBHOOK_SECRET"))
