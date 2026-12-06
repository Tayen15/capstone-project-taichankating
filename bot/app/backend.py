"""Klien API utama (`/v1`, kontrak: docs/api-contract.md). Bot tidak menulis ke DB langsung.

- `HttpBackend`: API sungguhan (Elysia) — dipakai saat integrasi T35 dengan Irfan.
- `MockBackend`: tiruan di memori dengan menu dari `ds/data/menus.csv`, supaya bot bisa
  dicoba tanpa API/DB. Bentuk data mengikuti `Menu`, `Order`, `QueueTicket` di openapi.json.
"""

from __future__ import annotations

import time
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any, Protocol

import httpx

WIB = timedelta(hours=7)


class BackendError(Exception):
    """Error dari API utama. `code` sama dengan kontrak (`MENU_UNAVAILABLE`, dst.)."""

    def __init__(self, status: int, code: str, message: str, details: Any = None):
        super().__init__(message)
        self.status, self.code, self.message, self.details = status, code, message, details


class Backend(Protocol):
    def list_menus(self) -> list[dict]: ...
    def create_order(self, payload: dict) -> dict: ...
    def get_queue_ticket(self, order_id: str) -> dict: ...


@dataclass
class _Cache:
    value: list[dict] | None = None
    at: float = 0.0


class HttpBackend:
    MENU_TTL_S = 300  # kontrak: cache menu ±5 menit

    def __init__(self, base_url: str, timeout_s: float = 10, client: httpx.Client | None = None):
        self._http = client or httpx.Client(base_url=base_url.rstrip("/"), timeout=timeout_s)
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
            self._menus = _Cache(self._req("GET", "/v1/menus"), now)
        return self._menus.value or []

    def create_order(self, payload: dict) -> dict:
        return self._req("POST", "/v1/orders", json=payload)

    def get_queue_ticket(self, order_id: str) -> dict:
        return self._req("GET", f"/v1/queue/{order_id}")


# Salinan ds/data/menus.csv (data menu dari IG @taichankating) untuk mode mock.
MOCK_MENUS: list[dict] = [
    {"id": "M01", "name": "Taichan Original", "category": "sate", "price": 20000},
    {"id": "M02", "name": "Taichan Kulit", "category": "sate", "price": 20000},
    {"id": "M03", "name": "Taichan Mix", "category": "sate", "price": 20000},
    {"id": "M04", "name": "Taichan Crispy", "category": "sate", "price": 23000},
    {"id": "M05", "name": "Taichan Telur Gulung", "category": "sate", "price": 23000},
    {"id": "M06", "name": "Air Mineral", "category": "minuman", "price": 4000},
    {"id": "M07", "name": "Teh Manis/Tawar", "category": "minuman", "price": 5000},
    {"id": "M08", "name": "Cappucino", "category": "minuman", "price": 7000},
    {"id": "M09", "name": "Jeruk", "category": "minuman", "price": 7000},
    {"id": "M10", "name": "Nasi", "category": "pelengkap", "price": 4000},
    {"id": "M11", "name": "Lontong", "category": "pelengkap", "price": 4000},
    {"id": "M12", "name": "Mie", "category": "pelengkap", "price": 4000},
    {"id": "M13", "name": "Extra Mozzarella", "category": "add_on", "price": 3000},
]


class MockBackend:
    """Tiruan API utama di memori. Nomor antrean mulai dari 1 tiap tanggal WIB."""

    def __init__(self, menus: list[dict] | None = None):
        self.menus = [m | {"isActive": True} for m in (menus or MOCK_MENUS)]
        self.orders: dict[str, dict] = {}

    def list_menus(self) -> list[dict]:
        return self.menus

    def create_order(self, payload: dict) -> dict:
        by_id = {m["id"]: m for m in self.menus}
        missing = [i["menuId"] for i in payload["items"] if i["menuId"] not in by_id]
        if missing:
            raise BackendError(422, "MENU_UNAVAILABLE", "Menu tidak tersedia", {"menuIds": missing})
        now = datetime.now(UTC)
        business_date = (now + WIB).date().isoformat()
        queue = 1 + sum(1 for o in self.orders.values() if o["businessDate"] == business_date)
        items = []
        for i in payload["items"]:
            menu = by_id[i["menuId"]]
            items.append(
                {
                    "menuId": menu["id"],
                    "menuName": menu["name"],
                    "quantity": i["quantity"],
                    "price": menu["price"],
                    "subtotal": menu["price"] * i["quantity"],
                    "spiceLevel": i.get("spiceLevel"),
                    "sambalDipisah": bool(i.get("sambalDipisah")),
                    "note": i.get("note"),
                }
            )
        order = {
            "id": str(uuid.uuid4()),
            "code": f"TK-{business_date.replace('-', '')}-{queue:03d}",
            "businessDate": business_date,
            "queueNumber": queue,
            "customerName": payload.get("customerName"),
            "source": payload.get("source", "kasir"),
            "type": payload["type"],
            "status": "antre",
            "paymentStatus": "belum_bayar",
            "totalPrice": sum(i["subtotal"] for i in items),
            "note": payload.get("note"),
            "items": items,
            "createdAt": now.isoformat(),
        }
        self.orders[order["id"]] = order
        return order

    def get_queue_ticket(self, order_id: str) -> dict:
        order = self.orders.get(order_id)
        if order is None:
            raise BackendError(404, "NOT_FOUND", "Pesanan tidak ditemukan")
        ahead = sum(
            1
            for o in self.orders.values()
            if o["businessDate"] == order["businessDate"]
            and o["status"] in ("antre", "diproses")
            and o["queueNumber"] < order["queueNumber"]
        )
        return {
            k: order[k]
            for k in ("id", "code", "queueNumber", "status", "paymentStatus", "totalPrice", "type")
        } | {"ordersAhead": ahead}


def build_backend(mode: str, api_url: str, timeout_s: float) -> Backend:
    return HttpBackend(api_url, timeout_s) if mode == "http" else MockBackend()
