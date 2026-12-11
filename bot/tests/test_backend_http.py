"""HttpBackend terhadap bentuk API v2 (docs/openapi.json), memakai httpx.MockTransport."""

import json

import httpx
import pytest

from app.backend import BackendError, HttpBackend

CRISPY = "01a036dd-3998-73b8-a687-7991815ef6d1"
TEH = "01a036dd-4550-78b8-8e1b-b2f86b65a6a4"
ORDER_ID = "01a036dd-2de0-7e46-8590-67e08b9d2434"

MENUS = {
    "data": [
        {"id": CRISPY, "name": "Taichan Crispy", "categoryId": "c1", "category": "Taichan",
         "price": "23000", "active": True, "updatedAt": "2026-12-01T00:00:00Z"},
        {"id": TEH, "name": "Teh Manis", "categoryId": "c2", "category": "Minuman",
         "price": 5000, "active": True, "updatedAt": "2026-12-01T00:00:00Z"},
        {"id": "x", "name": "Menu Lama", "categoryId": "c3", "category": "Karbo",
         "price": 1, "active": False, "updatedAt": "2026-12-01T00:00:00Z"},
    ]
}  # fmt: skip


def backend(handler):
    calls: list[httpx.Request] = []

    def wrapped(req: httpx.Request) -> httpx.Response:
        calls.append(req)
        return handler(req)

    client = httpx.Client(base_url="http://api.test", transport=httpx.MockTransport(wrapped))
    return HttpBackend("http://api.test", "k" * 64, client=client), calls


def test_menus_are_mapped_and_cached():
    b, calls = backend(lambda req: httpx.Response(200, json=MENUS))
    menus = b.list_menus()
    assert menus == [
        {"id": CRISPY, "name": "Taichan Crispy", "category": "sate", "price": 23000},
        {"id": TEH, "name": "Teh Manis", "category": "minuman", "price": 5000},
    ]
    b.list_menus()
    assert len(calls) == 1 and calls[0].url.path == "/v1/menus"
    assert calls[0].headers["x-api-key"] == "k" * 64


def test_create_order_sends_v2_body_and_idempotency_key():
    def handler(req):
        return httpx.Response(201, json={"id": ORDER_ID, "queueNumber": 7, "totalAmount": "56000"})

    b, calls = backend(handler)
    draft = {
        "type": "bungkus",
        "items": [
            {"menuId": CRISPY, "quantity": 2, "spiceLevel": "extra_pedas", "sambalDipisah": True},
            {"menuId": TEH, "quantity": 2, "spiceLevel": None, "note": None},
        ],
        "note": "jangan lama ya",
    }
    order = b.create_order(
        draft,
        source="whatsapp",
        customer_name="WA ••8111",
        customer_wa="6281234568111",
        idempotency_key="key-1",
    )
    assert order == {"id": ORDER_ID, "queueNumber": 7, "totalPrice": 56000}
    req = calls[0]
    assert req.method == "POST" and req.url.path == "/v1/orders"
    assert req.headers["idempotency-key"] == "key-1"
    assert json.loads(req.content) == {
        "customerName": "WA ••8111",
        "source": "whatsapp",
        "type": "takeaway",
        "customerWa": "6281234568111",
        "notes": "jangan lama ya",
        "items": [
            {"menuId": CRISPY, "quantity": 2, "note": "extra pedas, sambal dipisah"},
            {"menuId": TEH, "quantity": 2},
        ],
    }


@pytest.mark.parametrize(
    ("source", "wa", "code"),
    [("whatsapp", None, "WHATSAPP_REQUIRED"), ("whatsapp", "0812", "WHATSAPP_REQUIRED"),
     ("telegram", None, "SOURCE_NOT_SUPPORTED")],
)  # fmt: skip
def test_order_rejected_locally_before_calling_api(source, wa, code):
    b, calls = backend(lambda req: httpx.Response(500))
    with pytest.raises(BackendError) as exc:
        b.create_order({"type": "bungkus", "items": []}, source=source, customer_name="X",
                       customer_wa=wa, idempotency_key="k")  # fmt: skip
    assert exc.value.code == code and not exc.value.transient
    assert calls == []


def test_telegram_source_is_passed_through_when_api_accepts_it():
    b, calls = backend(
        lambda req: httpx.Response(201, json={"id": ORDER_ID, "queueNumber": 1, "totalAmount": 1})
    )
    b.accepts_telegram = True
    draft = {"type": "pickup_gojek", "items": [{"menuId": CRISPY, "quantity": 1}]}
    b.create_order(draft, source="telegram", customer_name="TG ••1234",
                   customer_wa="6281234568111", idempotency_key="k")  # fmt: skip
    body = json.loads(calls[0].content)
    assert body["source"] == "telegram" and body["type"] == "gojek_pickup"
    assert "customerWa" not in body


def test_limits_match_api_validation():
    from app.backend import build_order_body, clip

    assert len(clip("a" * 120, 100)) == 100
    # Emoji = 2 unit UTF-16 di JS (maxLength API), jadi dipotong lebih awal.
    assert clip("🔥" * 60, 100) == "🔥" * 50
    body = build_order_body(
        {"type": "bungkus", "items": [{"menuId": CRISPY, "quantity": 150, "note": "x" * 300}],
         "note": "y" * 300},
        "whatsapp", "N" * 80, "6281234568111",
    )  # fmt: skip
    assert body["items"][0]["quantity"] == 99
    assert len(body["items"][0]["note"]) == 100
    assert len(body["customerName"]) == 50 and len(body["notes"]) == 200


def test_queue_ticket_uses_new_path():
    ticket = {"id": ORDER_ID, "queueNumber": 7, "status": "queued", "ordersAhead": "2"}
    b, calls = backend(lambda req: httpx.Response(200, json=ticket))
    assert b.get_queue_ticket(ORDER_ID) == {
        "id": ORDER_ID, "queueNumber": 7, "status": "queued", "ordersAhead": 2,
    }  # fmt: skip
    assert calls[0].url.path == f"/v1/queue/orders/{ORDER_ID}"


@pytest.mark.parametrize(
    ("status", "code", "transient"),
    [(422, "INVALID_INPUT", False), (409, "RULE_VIOLATION", False), (503, "RETRY", True),
     (401, "UNAUTHORIZED", True), (403, "FORBIDDEN", True)],
)  # fmt: skip
def test_errors_follow_contract(status, code, transient):
    body = {"error": {"code": code, "message": "Pesan API", "requestId": "r1"}}
    b, _ = backend(lambda req: httpx.Response(status, json=body))
    with pytest.raises(BackendError) as exc:
        b.get_queue_ticket(ORDER_ID)
    assert (exc.value.code, exc.value.message, exc.value.transient) == (
        code,
        "Pesan API",
        transient,
    )


def test_network_error_is_transient():
    def boom(req):
        raise httpx.ConnectError("down")

    b, _ = backend(boom)
    with pytest.raises(BackendError) as exc:
        b.list_menus()
    assert exc.value.code == "API_UNREACHABLE" and exc.value.transient
