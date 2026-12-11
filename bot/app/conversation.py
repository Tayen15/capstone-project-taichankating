"""Inti percakapan bot, tidak tergantung kanal (WhatsApp / Telegram).

Alur (docs/api-contract.md#bot-telegram--whatsapp-t35):
1. Pesan masuk -> `POST /v1/intent` (model intent tim).
2. `di_luar_konteks` -> tolak dengan sopan. Intent info (menu/harga/jam/antrean) -> jawab template.
3. `pesan` -> `POST /v1/extract-order` (Gemini + cadangan aturan) -> ringkasan + total perkiraan.
4. Pembeli balas YA -> `POST /v1/orders` (source = kanal) -> nomor antrean + link cek antrean.

State per chat disimpan di memori (cukup untuk MVP/demo). Penyimpanan riwayat ke DB = T35.
"""

from __future__ import annotations

import logging
import re
import threading
import time
import uuid
from collections.abc import Callable
from dataclasses import dataclass, field

from . import replies as R
from .ai_client import AI, AIError
from .backend import Backend, BackendError

log = logging.getLogger(__name__)

YES = {
    "ya",
    "iya",
    "y",
    "yes",
    "ok",
    "oke",
    "okey",
    "betul",
    "benar",
    "lanjut",
    "sip",
    "gas",
    "jadi",
    "setuju",
    "konfirmasi",
    "ya kak",
    "iya kak",
    "ok kak",
}
NO = {
    "batal",
    "tidak",
    "nggak",
    "gak",
    "ga",
    "no",
    "cancel",
    "ga jadi",
    "gak jadi",
    "nggak jadi",
    "tidak jadi",
    "batalkan",
}
INFO_INTENTS = {"tanya_menu", "tanya_harga"}
STATUS_TEXT = {
    "antre": "masih antre",
    "diproses": "sedang dibakar 🔥",
    "siap": "SUDAH SIAP ✅",
    "selesai": "sudah selesai",
    "dibatalkan": "dibatalkan",
}


@dataclass
class ChatState:
    pending: dict | None = None  # draf OrderCreate menunggu konfirmasi
    pending_at: float = 0.0  # time.monotonic() saat draf dibuat
    draft_id: str | None = None  # calon idempotency key untuk POST /v1/orders (T35)
    last_order_id: str | None = None
    # Satu pesan per chat diproses berurutan: "ya" dua kali cepat tidak membuat pesanan dobel.
    lock: threading.Lock = field(default_factory=threading.Lock)

    def set_pending(self, order: dict) -> None:
        self.pending, self.pending_at, self.draft_id = order, time.monotonic(), str(uuid.uuid4())

    def clear_pending(self) -> None:
        self.pending, self.pending_at, self.draft_id = None, 0.0, None


@dataclass
class Conversation:
    ai: AI
    backend: Backend
    web_url: str
    # Hook link bayar sandbox (T35, Midtrans/Xendit). None = belum ada.
    payment_link: Callable[[dict], str | None] = lambda order: None
    # Draf yang tidak dikonfirmasi dalam waktu ini dianggap batal (default 20 menit).
    pending_ttl_s: float = 20 * 60
    _states: dict[str, ChatState] = field(default_factory=dict)
    _lock: threading.Lock = field(default_factory=threading.Lock)

    def state(self, chat_key: str) -> ChatState:
        with self._lock:
            return self._states.setdefault(chat_key, ChatState())

    # ---- entry point -------------------------------------------------------------------
    def handle(self, chat_key: str, source: str, text: str, customer_label: str) -> list[str]:
        st = self.state(chat_key)
        with st.lock:
            return self._handle(st, source, text, customer_label)

    def _handle(self, st: ChatState, source: str, text: str, customer_label: str) -> list[str]:
        norm = _norm(text)
        if not norm:
            return [R.NOT_UNDERSTOOD]

        expired = False
        if st.pending is not None and time.monotonic() - st.pending_at > self.pending_ttl_s:
            st.clear_pending()
            expired = True

        if st.pending is not None:
            if norm in YES:
                return self._confirm(st, source, customer_label)
            if norm in NO:
                st.clear_pending()
                return [R.CANCELLED]
        elif norm in YES or norm in NO:
            # Balasan "ya"/"ok" tanpa draf aktif tidak boleh membuat pesanan.
            return [R.DRAFT_EXPIRED if expired else R.NOTHING_TO_CONFIRM]

        # Perintah cepat tanpa memanggil AI.
        if norm in {"menu", "daftar menu", "harga", "list menu"}:
            return [self._menu_text()]
        if norm in {"antrean", "antrian", "cek antrean", "cek antrian", "status"}:
            return [self._queue_text(st)]
        if norm in {"help", "bantuan", "/start", "start"}:
            return [R.GREETING]

        try:
            intent = self.ai.intent(text)
        except AIError as exc:
            log.warning("Intent gagal, langsung coba ekstraksi: %s", exc)
            intent = {"intent": "pesan", "outOfScope": False}

        if intent.get("outOfScope") or intent.get("intent") == "di_luar_konteks":
            return [R.OUT_OF_SCOPE]
        name = intent.get("intent")
        if name == "sapaan":
            return [R.GREETING]
        if name == "tanya_jam_buka":
            return [R.HOURS]
        if name in INFO_INTENTS:
            return [self._menu_text()]
        if name == "cek_antrean":
            return [self._queue_text(st)]
        return self._extract(st, text)

    # ---- langkah-langkah ----------------------------------------------------------------
    def _menus(self) -> list[dict]:
        return [m for m in self.backend.list_menus() if m.get("isActive", True)]

    def _menu_text(self) -> str:
        try:
            return R.menu_list(self._menus())
        except BackendError:
            return R.MENU_DOWN

    def _queue_text(self, st: ChatState) -> str:
        if not st.last_order_id:
            return R.NO_ORDER_YET
        try:
            t = self.backend.get_queue_ticket(st.last_order_id)
        except BackendError as exc:
            log.warning("Gagal ambil tiket antrean: %s", exc)
            return "Maaf kak, status antrean belum bisa dicek sekarang. Coba lagi sebentar ya."
        status = STATUS_TEXT.get(t["status"], t["status"])
        ahead = (
            f"\nAda {t['ordersAhead']} pesanan di depan kakak." if t["status"] == "antre" else ""
        )
        return (
            f"Pesanan *#{t['queueNumber']}* ({t['code']}) {status}.{ahead}\n"
            f"Pantau: {self._ticket_url(t['id'])}"
        )

    def _extract(self, st: ChatState, text: str) -> list[str]:
        try:
            menus = self._menus()
        except BackendError as exc:
            log.error("Menu tidak bisa diambil: %s", exc)
            return [R.MENU_DOWN]
        try:
            res = self.ai.extract_order(text, menus)
        except AIError as exc:
            log.error("Ekstraksi gagal: %s", exc)
            return [R.AI_DOWN]

        if res.get("outOfScope"):
            return [R.OUT_OF_SCOPE]
        order, unmatched = res.get("order"), res.get("unmatched") or []
        if not order or not order.get("items"):
            if unmatched and res.get("engine") == "gemini":
                return [_unmatched_text(unmatched) + "\n\nKetik _menu_ untuk lihat yang tersedia."]
            return [R.NOT_UNDERSTOOD]

        st.set_pending(order)
        summary = _summary(order, {m["id"]: m for m in menus})
        if unmatched and res.get("engine") == "gemini":
            summary += "\n\n" + _unmatched_text(unmatched)
        return [summary + "\n\n" + R.CONFIRM_HINT]

    def _confirm(self, st: ChatState, source: str, customer_label: str) -> list[str]:
        draft = st.pending or {}
        payload = {
            "source": source,
            "type": draft["type"],
            "customerName": (draft.get("customerName") or customer_label)[:60],
            "items": [{k: v for k, v in item.items() if v is not None} for item in draft["items"]],
        }
        if draft.get("note"):
            payload["note"] = draft["note"]
        # TODO(T35): kirim st.draft_id sebagai idempotency key kalau API sudah mendukung, supaya
        # "YA" ulang setelah timeout (padahal API sudah menyimpan) tidak membuat pesanan baru.
        try:
            order = self.backend.create_order(payload)
        except BackendError as exc:
            if exc.code == "MENU_UNAVAILABLE":
                st.clear_pending()
                ids = ", ".join((exc.details or {}).get("menuIds", []))
                msg = f"Maaf kak, menu {ids} sedang tidak tersedia. Silakan pilih menu lain ya."
                return [msg + "\n\n" + self._menu_text()]
            log.error("Gagal membuat pesanan: %s %s", exc.code, exc.message)
            return [R.API_DOWN]

        st.clear_pending()
        st.last_order_id = order["id"]
        lines = [
            "Pesanan diterima! 🎉",
            f"Nomor antrean: *#{order['queueNumber']}* ({order['code']})",
            f"Total: *{R.rupiah(order['totalPrice'])}*",
            f"Pantau antrean: {self._ticket_url(order['id'])}",
        ]
        link = self.payment_link(order)
        lines.append(
            f"Link bayar (mode uji coba): {link}"
            if link
            else "Pembayaran: bayar di kasir saat ambil."
        )
        lines.append("Ketik _cek antrean_ kapan saja untuk lihat posisi pesanan.")
        return ["\n".join(lines)]

    def _ticket_url(self, order_id: str) -> str:
        return f"{self.web_url.rstrip('/')}/antrean?order={order_id}"


def _norm(text: str) -> str:
    t = re.sub(r"[^\w\s/]", " ", text.lower())
    return re.sub(r"\s+", " ", t).strip()


def _unmatched_text(unmatched: list[str]) -> str:
    names = ", ".join(f"_{u}_" for u in unmatched[:5])
    return f"Maaf kak, {names} tidak ada di menu kami."


def _summary(order: dict, menus: dict[str, dict]) -> str:
    lines = ["Pesanan kakak:"]
    total = 0
    for item in order["items"]:
        menu = menus.get(item["menuId"], {"name": item["menuId"], "price": 0})
        sub = menu["price"] * item["quantity"]
        total += sub
        extra = []
        if item.get("spiceLevel"):
            extra.append(R.SPICE_LABEL.get(item["spiceLevel"], item["spiceLevel"]))
        if item.get("sambalDipisah"):
            extra.append("sambal dipisah")
        if item.get("note"):
            extra.append(item["note"])
        detail = f" ({', '.join(extra)})" if extra else ""
        lines.append(f"• {item['quantity']}x {menu['name']}{detail} — {R.rupiah(sub)}")
    lines.append(f"Jenis: {R.ORDER_TYPE_LABEL.get(order['type'], order['type'])}")
    if order.get("note"):
        lines.append(f"Catatan: {order['note']}")
    lines.append(f"Perkiraan total: *{R.rupiah(total)}*")
    return "\n".join(lines)
