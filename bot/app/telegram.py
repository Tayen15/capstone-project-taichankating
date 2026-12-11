"""Kanal Telegram (cadangan demo di Project Plan), alur percakapan sama dengan WhatsApp.

Dua cara menjalankan:
- Webhook: POST /webhook/telegram (butuh URL publik), header
  `X-Telegram-Bot-Api-Secret-Token` dicek dengan TG_WEBHOOK_SECRET.
- Polling (paling mudah untuk lokal, tanpa URL publik): `python -m app.telegram_poll`.
"""

from __future__ import annotations

import logging
import re
from dataclasses import dataclass

import httpx

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class TgMessage:
    update_id: int
    chat_id: int
    text: str | None


def parse_update(update: dict) -> TgMessage | None:
    # edited_message sengaja diabaikan: mengedit pesan lama jadi "ya" tidak boleh mengonfirmasi.
    msg = update.get("message")
    if not msg or "chat" not in msg:
        return None
    return TgMessage(update.get("update_id", 0), msg["chat"]["id"], msg.get("text"))


def customer_label(chat_id: int) -> str:
    return f"TG ••{str(chat_id)[-4:]}"


def plain(text: str) -> str:
    """Telegram dikirim tanpa parse_mode; buang penanda *tebal* / _miring_ gaya WhatsApp."""
    # Hanya buang _miring_ yang membungkus kata; "_" di dalam URL/teks pembeli tetap utuh.
    return _ITALIC.sub(r"\1", text.replace("*", ""))


_ITALIC = re.compile(r"(?<![\w/])_([^_\n]+?)_(?![\w/])")


class TelegramSender:
    def __init__(self, token: str, client: httpx.Client | None = None):
        self._base = f"https://api.telegram.org/bot{token}"
        self._http = client or httpx.Client(timeout=35)

    def send_text(self, chat_id: int, body: str) -> None:
        res = self._http.post(
            f"{self._base}/sendMessage", json={"chat_id": chat_id, "text": plain(body)[:4096]}
        )
        if res.status_code >= 400:
            log.error("Kirim Telegram gagal %s: %s", res.status_code, res.text[:300])

    def get_updates(self, offset: int, timeout: int = 30) -> list[dict]:
        res = self._http.get(
            f"{self._base}/getUpdates", params={"offset": offset, "timeout": timeout}
        )
        res.raise_for_status()
        return res.json().get("result", [])
