"""Klien API utama v2 (`/v1`, kontrak: docs/api-contract.md#bot-whatsapp--telegram-t35).

Bot tidak menulis ke DB langsung. Lapisan ini menerjemahkan antara bentuk API v2 dan bentuk
yang dipakai percakapan + layanan AI (`ai/` masih memakai nilai lama: `bungkus`, kategori `sate`):

- `HttpBackend`: API sungguhan. Header `x-api-key: SERVICE_API_KEY`, `Idempotency-Key` per draf.
- `MockBackend`: tiruan di memori (menu dari seed), supaya bot bisa dicoba tanpa API/DB.

Bentuk internal yang dikembalikan kedua backend:
- menu:   {id, name, category: sate|minuman|pelengkap|add_on, price: int}
- order:  {id, queueNumber, totalPrice}
- ticket: {id, queueNumber, status: queued|processing|ready|completed|cancelled|awaiting_payment,
           ordersAhead: int|None}
"""

from __future__ import annotations

import logging
import re
import time
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any, Protocol

import httpx

log = logging.getLogger(__name__)
WIB = timedelta(hours=7)

# Kategori API v2 (nama di tabel menu_categories) -> kategori layanan AI.
CATEGORY_TO_AI = {
    "taichan": "sate",
    "sate": "sate",
    "minuman": "minuman",
    "karbo": "pelengkap",
    "pelengkap": "pelengkap",
    "tambahan": "add_on",
    "add_on": "add_on",
}
# Jenis pesanan dari layanan AI -> API v2.
TYPE_TO_API = {"makan_di_tempat": "dine_in", "bungkus": "takeaway", "pickup_gojek": "gojek_pickup"}
SPICE_NOTE = {
    "tidak_pedas": "tidak pedas",
    "sedang": "pedas sedang",
    "pedas": "pedas",
    "extra_pedas": "extra pedas",
}
# Intent model tim -> enum log WA di API.
INTENT_TO_API = {
    "pesan": "place_order",
    "tanya_menu": "ask_menu",
    "tanya_harga": "ask_menu",
    "cek_antrean": "check_queue",
}
WA_PHONE = re.compile(r"^62[0-9]{8,13}$")
# Error yang layak dicoba ulang dengan Idempotency-Key yang sama (pesanan mungkin belum tercatat).
TRANSIENT_CODES = {"API_UNREACHABLE", "RETRY", "TIMEOUT", "RATE_LIMITED", "INTERNAL"}
# 401/403 = SERVICE_API_KEY kosong/salah (salah konfigurasi di sisi bot, bukan salah pembeli):
# pembeli cukup melihat "sistem gangguan" dan drafnya tetap disimpan.
CONFIG_ERROR_STATUS = {401, 403}


class BackendError(Exception):
    """Error dari API utama. `code`/`message` sama dengan kontrak; `message` siap ditampilkan."""

    def __init__(self, status: int, code: str, message: str, details: Any = None):
        super().__init__(message)
        self.status, self.code, self.message, self.details = status, code, message, details

    @property
    def transient(self) -> bool:
        return (
            self.status >= 500 or self.status in CONFIG_ERROR_STATUS or self.code in TRANSIENT_CODES
        )


class Backend(Protocol):
    def list_menus(self) -> list[dict]: ...
    def create_order(
        self,
        draft: dict,
        *,
        source: str,
        customer_name: str,
        customer_wa: str | None,
        idempotency_key: str,
    ) -> dict: ...
    def get_queue_ticket(self, order_id: str) -> dict: ...
    def log_message(self, entry: dict) -> None: ...


def clip(text: str, limit: int) -> str:
    """Potong ke `limit` unit UTF-16, sama dengan `maxLength` di validasi API (JavaScript).

    Emoji dihitung 2 unit di JS tapi 1 karakter di Python, jadi `text[:limit]` bisa lolos di sini
    tapi ditolak API (422 VALIDATION).
    """
    out, used = [], 0
    for ch in text:
        size = 2 if ord(ch) > 0xFFFF else 1
        if used + size > limit:
            break
        out.append(ch)
        used += size
    return "".join(out)


def item_note(item: dict) -> str | None:
    """Level pedas & sambal dipisah tidak punya kolom di API v2, jadi masuk catatan item."""
    parts = []
    if item.get("spiceLevel"):
        parts.append(SPICE_NOTE.get(item["spiceLevel"], item["spiceLevel"]))
    if item.get("sambalDipisah"):
        parts.append("sambal dipisah")
    if item.get("note"):
        parts.append(str(item["note"]))
    return clip(", ".join(parts), 100) or None


def build_order_body(draft: dict, source: str, customer_name: str, customer_wa: str | None) -> dict:
    """Draf dari layanan AI -> body `POST /v1/orders` (OrderCreate v2).

    Batas sama dengan apps/api (orders/model.ts + CHECK SQL): quantity 1-99, note item <= 100,
    customerName <= 50, notes <= 200, maksimal 30 item.
    """
    items = []
    for it in draft["items"]:
        body = {"menuId": it["menuId"], "quantity": max(1, min(int(it["quantity"]), 99))}
        if note := item_note(it):
            body["note"] = note
        items.append(body)
    order = {
        "customerName": clip(customer_name.strip() or "Pembeli", 50),
        "source": source,
        "type": TYPE_TO_API.get(draft.get("type", ""), "dine_in"),
        "items": items,
    }
    if customer_wa:
        order["customerWa"] = customer_wa
    if draft.get("note"):
        order["notes"] = clip(str(draft["note"]), 200)
    return order


def _int(v: Any) -> int:
    return int(v) if v is not None else 0


@dataclass
class _Cache:
    value: list[dict] | None = None
    at: float = 0.0


class HttpBackend:
    MENU_TTL_S = 300  # kontrak: cache menu ±5 menit

    def __init__(
        self,
        base_url: str,
        api_key: str,
        timeout_s: float = 10,
        client: httpx.Client | None = None,
        accepts_telegram: bool = False,
    ):
        # API v2 saat ini hanya menerima source=whatsapp (+ customerWa). Set True (env
        # API_ACCEPTS_TELEGRAM=1) setelah API mengizinkan source=telegram tanpa customerWa.
        self.accepts_telegram = accepts_telegram
        headers = {"x-api-key": api_key} if api_key else {}
        self._http = client or httpx.Client(
            base_url=base_url.rstrip("/"), timeout=timeout_s, headers=headers
        )
        if client is not None and api_key:
            self._http.headers.update(headers)
        self._menus = _Cache()

    def _req(self, method: str, path: str, **kw) -> Any:
        try:
            res = self._http.request(method, path, **kw)
        except httpx.HTTPError as exc:
            raise BackendError(503, "API_UNREACHABLE", "API utama tidak bisa dihubungi") from exc
        if res.status_code >= 400:
            try:
                err = res.json()["error"]
            except Exception:  # noqa: BLE001 - bentuk error tidak sesuai kontrak
                err = {"code": "INTERNAL", "message": res.text[:200]}
            raise BackendError(
                res.status_code,
                err.get("code", "INTERNAL"),
                err.get("message", ""),
                err.get("details"),
            )
        return res.json()

    def list_menus(self) -> list[dict]:
        now = time.monotonic()
        if self._menus.value is None or now - self._menus.at > self.MENU_TTL_S:
            data = self._req("GET", "/v1/menus").get("data", [])
            menus = []
            for m in data:
                if not m.get("active", True):
                    continue
                cat = CATEGORY_TO_AI.get(str(m.get("category", "")).strip().lower())
                if cat is None:
                    log.warning(
                        "Kategori menu tidak dikenal, dianggap add_on: %s", m.get("category")
                    )
                    cat = "add_on"
                menus.append(
                    {"id": m["id"], "name": m["name"], "category": cat, "price": _int(m["price"])}
                )
            self._menus = _Cache(menus, now)
        return self._menus.value or []

    def create_order(
        self,
        draft: dict,
        *,
        source: str,
        customer_name: str,
        customer_wa: str | None,
        idempotency_key: str,
    ) -> dict:
        if source == "telegram" and not self.accepts_telegram:
            raise BackendError(
                422,
                "SOURCE_NOT_SUPPORTED",
                "Pemesanan lewat Telegram belum bisa dicatat ke sistem antrean. Silakan pesan "
                "lewat WhatsApp atau langsung di kasir ya kak.",
            )
        if source == "whatsapp" and not (customer_wa and WA_PHONE.match(customer_wa)):
            raise BackendError(
                422,
                "WHATSAPP_REQUIRED",
                "Pemesanan lewat chat ini belum bisa dicatat. Silakan pesan lewat WhatsApp "
                "nomor Indonesia (62...) atau langsung di kasir ya kak.",
            )
        wa = customer_wa if source == "whatsapp" else None
        order = self._req(
            "POST",
            "/v1/orders",
            json=build_order_body(draft, source, customer_name, wa),
            headers={"idempotency-key": idempotency_key},
        )
        return {
            "id": order["id"],
            "queueNumber": order.get("queueNumber"),
            "totalPrice": _int(order.get("totalAmount")),
        }

    def get_queue_ticket(self, order_id: str) -> dict:
        t = self._req("GET", f"/v1/queue/orders/{order_id}")
        ahead = t.get("ordersAhead")
        return {
            "id": t["id"],
            "queueNumber": t.get("queueNumber"),
            "status": t["status"],
            "ordersAhead": None if ahead is None else _int(ahead),
        }

    def log_message(self, entry: dict) -> None:
        self._req("POST", "/v1/wa/messages", json=entry)


# Salinan apps/api/seed/01_master.sql (menu & harga dari IG @taichankating) untuk mode mock.
MOCK_MENUS: list[dict] = [
    {"id": "M01", "name": "Taichan Original", "category": "sate", "price": 20000},
    {"id": "M02", "name": "Taichan Kulit", "category": "sate", "price": 20000},
    {"id": "M03", "name": "Taichan Mix", "category": "sate", "price": 20000},
    {"id": "M04", "name": "Taichan Crispy", "category": "sate", "price": 23000},
    {"id": "M05", "name": "Taichan Telur Gulung", "category": "sate", "price": 23000},
    {"id": "M06", "name": "Air Mineral", "category": "minuman", "price": 4000},
    {"id": "M07", "name": "Teh Manis", "category": "minuman", "price": 5000},
    {"id": "M14", "name": "Teh Tawar", "category": "minuman", "price": 5000},
    {"id": "M08", "name": "Cappucino", "category": "minuman", "price": 7000},
    {"id": "M09", "name": "Jeruk", "category": "minuman", "price": 7000},
    {"id": "M10", "name": "Nasi", "category": "pelengkap", "price": 4000},
    {"id": "M11", "name": "Lontong", "category": "pelengkap", "price": 4000},
    {"id": "M12", "name": "Mie", "category": "pelengkap", "price": 4000},
    {"id": "M13", "name": "Extra Mozarella", "category": "add_on", "price": 3000},
]


class MockBackend:
    """Tiruan API v2 di memori: nomor antrean per tanggal WIB, Idempotency-Key, log WA."""

    def __init__(self, menus: list[dict] | None = None):
        self.menus = [dict(m) for m in (menus or MOCK_MENUS)]
        self.orders: dict[str, dict] = {}
        self.by_key: dict[str, str] = {}
        self.wa_log: list[dict] = []

    def list_menus(self) -> list[dict]:
        return self.menus

    def create_order(
        self,
        draft: dict,
        *,
        source: str,
        customer_name: str,
        customer_wa: str | None,
        idempotency_key: str,
    ) -> dict:
        if idempotency_key in self.by_key:
            o = self.orders[self.by_key[idempotency_key]]
            return {"id": o["id"], "queueNumber": o["queueNumber"], "totalPrice": o["totalPrice"]}
        body = build_order_body(draft, source, customer_name, customer_wa)
        by_id = {m["id"]: m for m in self.menus}
        missing = [i["menuId"] for i in body["items"] if i["menuId"] not in by_id]
        if missing:
            raise BackendError(422, "INVALID_INPUT", f"Menu tidak ditemukan: {', '.join(missing)}")
        now = datetime.now(UTC)
        business_date = (now + WIB).date().isoformat()
        queue = 1 + sum(1 for o in self.orders.values() if o["businessDate"] == business_date)
        order = {
            "id": str(uuid.uuid4()),
            "businessDate": business_date,
            "queueNumber": queue,
            "status": "queued",
            "body": body,
            "totalPrice": sum(by_id[i["menuId"]]["price"] * i["quantity"] for i in body["items"]),
        }
        self.orders[order["id"]] = order
        self.by_key[idempotency_key] = order["id"]
        return {"id": order["id"], "queueNumber": queue, "totalPrice": order["totalPrice"]}

    def get_queue_ticket(self, order_id: str) -> dict:
        order = self.orders.get(order_id)
        if order is None:
            raise BackendError(404, "NOT_FOUND", "Pesanan tidak ditemukan")
        ahead = sum(
            1
            for o in self.orders.values()
            if o["businessDate"] == order["businessDate"]
            and o["status"] in ("queued", "processing")
            and o["queueNumber"] < order["queueNumber"]
        )
        active = order["status"] in ("queued", "processing")
        return {
            "id": order["id"],
            "queueNumber": order["queueNumber"],
            "status": order["status"],
            "ordersAhead": ahead if active else None,
        }

    def log_message(self, entry: dict) -> None:
        self.wa_log.append(entry)


def build_backend(
    mode: str, api_url: str, api_key: str, timeout_s: float, accepts_telegram: bool = False
) -> Backend:
    if mode == "http":
        if not api_key:
            log.error("BACKEND_MODE=http tapi SERVICE_API_KEY kosong: POST /v1/orders akan 401")
        return HttpBackend(api_url, api_key, timeout_s, accepts_telegram=accepts_telegram)
    return MockBackend()
