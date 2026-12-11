import hashlib
import hmac
import json

import pytest
from fastapi.testclient import TestClient

from app.ai_client import AIError
from app.backend import BackendError, MockBackend
from app.config import Settings
from app.conversation import Conversation
from app.main import create_app
from app.whatsapp import customer_label, parse_messages, verify_signature


class FakeAI:
    def __init__(self, intent=None, extract=None, fail=False):
        self._intent = intent or {"intent": "pesan", "confidence": 0.9, "outOfScope": False}
        self._extract = extract
        self.fail = fail
        self.extract_calls = 0

    def intent(self, text):
        if self.fail:
            raise AIError("down")
        return self._intent

    def extract_order(self, text, menus):
        self.extract_calls += 1
        if self.fail:
            raise AIError("down")
        return self._extract


CRISPY_BUNGKUS = {
    "order": {
        "type": "bungkus",
        "items": [
            {
                "menuId": "M04",
                "quantity": 2,
                "spiceLevel": "pedas",
                "sambalDipisah": True,
                "note": None,
            },
            {
                "menuId": "M07",
                "quantity": 2,
                "spiceLevel": None,
                "sambalDipisah": None,
                "note": None,
            },
        ],
        "customerName": None,
        "note": None,
    },
    "unmatched": [],
    "confidence": 0.9,
    "outOfScope": False,
    "engine": "gemini",
}


def convo(ai, backend=None):
    return Conversation(ai=ai, backend=backend or MockBackend(), web_url="https://web.test")


def say(c, text, key="wa:6281234568111"):
    return "\n".join(c.handle(key, "whatsapp", text, "WA ••8111", customer_wa="6281234568111"))


def test_order_flow_summary_confirm_and_queue():
    backend = MockBackend()
    c = convo(FakeAI(extract=CRISPY_BUNGKUS), backend)

    out = say(c, "crispy 2 pedes sambel pisah es teh 2 bungkus")
    assert "2x Taichan Crispy (pedas, sambal dipisah) — Rp46.000" in out
    assert "2x Teh Manis — Rp10.000" in out
    assert "Bungkus" in out and "Rp56.000" in out and "YA" in out
    assert backend.orders == {}  # belum dibuat sebelum konfirmasi

    out = say(c, "Iya!")
    order = next(iter(backend.orders.values()))
    body = order["body"]  # body POST /v1/orders (API v2)
    assert body["source"] == "whatsapp"
    assert body["type"] == "takeaway"
    assert body["customerName"] == "WA ••8111"
    assert body["customerWa"] == "6281234568111"
    assert body["items"] == [
        {"menuId": "M04", "quantity": 2, "note": "pedas, sambal dipisah"},
        {"menuId": "M07", "quantity": 2},
    ]
    assert order["totalPrice"] == 56000
    assert "#1" in out and "Rp56.000" in out
    assert f"https://web.test/antrean?order={order['id']}" in out

    out = say(c, "cek antrean")
    assert "#1" in out and "0 pesanan di depan" in out


def test_cancel_pending_order():
    backend = MockBackend()
    c = convo(FakeAI(extract=CRISPY_BUNGKUS), backend)
    say(c, "crispy 2")
    assert "dibatalkan" in say(c, "batal")
    assert backend.orders == {}


@pytest.mark.parametrize(
    "ai",
    [
        FakeAI(intent={"intent": "di_luar_konteks", "confidence": 0.3, "outOfScope": True}),
        FakeAI(
            extract={
                "order": None,
                "unmatched": [],
                "confidence": 0.9,
                "outOfScope": True,
                "engine": "gemini",
            }
        ),
    ],
)
def test_out_of_scope_is_refused(ai):
    out = say(convo(ai), "siapa presiden indonesia")
    assert "cuma bisa bantu soal" in out


def test_unknown_menu_is_reported():
    ai = FakeAI(
        extract={
            "order": None,
            "unmatched": ["bakso urat"],
            "confidence": 0.5,
            "outOfScope": False,
            "engine": "gemini",
        }
    )
    out = say(convo(ai), "bakso urat 1")
    assert "bakso urat" in out and "tidak ada di menu" in out


def test_info_intents_use_templates_without_extraction():
    ai = FakeAI(intent={"intent": "tanya_harga", "confidence": 0.9, "outOfScope": False})
    out = say(convo(ai), "harga crispy berapa")
    assert "Taichan Crispy — Rp23.000" in out
    assert ai.extract_calls == 0
    assert "18.00" in say(
        convo(FakeAI(intent={"intent": "tanya_jam_buka", "outOfScope": False})), "buka jam berapa"
    )


def test_ai_down_gives_clear_error():
    out = say(convo(FakeAI(fail=True)), "crispy 2")
    assert "gangguan" in out


def test_api_down_keeps_pending_order_for_retry():
    class DownBackend(MockBackend):
        down = True

        keys: list[str] = []

        def create_order(self, draft, **kw):
            self.keys.append(kw["idempotency_key"])
            if self.down:
                raise BackendError(503, "API_UNREACHABLE", "x")
            return super().create_order(draft, **kw)

    backend = DownBackend()
    c = convo(FakeAI(extract=CRISPY_BUNGKUS), backend)
    say(c, "crispy 2")
    assert "belum* tercatat" in say(c, "ya")
    backend.down = False
    assert "Pesanan diterima" in say(c, "ya")
    # Coba ulang memakai Idempotency-Key yang sama: API mengembalikan pesanan yang sama.
    assert len(backend.keys) == 2 and backend.keys[0] == backend.keys[1]


def test_menu_unavailable_from_api():
    class Unavailable(MockBackend):
        def create_order(self, draft, **kw):
            raise BackendError(409, "RULE_VIOLATION", "Stok Taichan Crispy habis hari ini")

    c = convo(FakeAI(extract=CRISPY_BUNGKUS), Unavailable())
    say(c, "crispy 2")
    out = say(c, "ya")
    assert "Stok Taichan Crispy habis hari ini" in out
    assert "Belum ada pesanan yang menunggu" in say(c, "ya")  # draf dibuang


# ---- WhatsApp webhook -----------------------------------------------------------------

WA_PAYLOAD = {
    "object": "whatsapp_business_account",
    "entry": [
        {
            "changes": [
                {
                    "field": "messages",
                    "value": {
                        "messaging_product": "whatsapp",
                        "contacts": [{"profile": {"name": "Raka"}, "wa_id": "6281234568111"}],
                        "messages": [
                            {
                                "from": "6281234568111",
                                "id": "wamid.1",
                                "type": "text",
                                "text": {"body": "crispy 2 bungkus"},
                            },
                            {
                                "from": "6281234568111",
                                "id": "wamid.2",
                                "type": "image",
                                "image": {},
                            },
                        ],
                    },
                }
            ]
        }
    ],
}


def test_parse_messages_and_label():
    msgs = parse_messages(WA_PAYLOAD)
    assert [(m.message_id, m.text) for m in msgs] == [
        ("wamid.1", "crispy 2 bungkus"),
        ("wamid.2", None),
    ]
    assert customer_label("6281234568111") == "WA ••8111"
    assert parse_messages({"entry": [{"changes": [{"value": {"statuses": [{}]}}]}]}) == []


def test_signature():
    body = b'{"a":1}'
    sig = "sha256=" + hmac.new(b"s3cret", body, hashlib.sha256).hexdigest()
    assert verify_signature("s3cret", body, sig)
    assert not verify_signature("s3cret", body, "sha256=00")
    assert not verify_signature("s3cret", body, None)


def make_client(**kw):
    sent: list[tuple[str, str]] = []
    settings = Settings(wa_verify_token="vt", wa_app_secret="s3cret", tg_webhook_secret="tg", **kw)
    app = create_app(
        settings,
        conversation=convo(FakeAI(extract=CRISPY_BUNGKUS)),
        wa_send=lambda to, body: sent.append((to, body)),
        tg_send=lambda chat, body: sent.append((str(chat), body)),
    )
    return TestClient(app), sent


def test_webhook_verification():
    c, _ = make_client()
    params = {"hub.mode": "subscribe", "hub.verify_token": "vt", "hub.challenge": "12345"}
    res = c.get("/webhook/whatsapp", params=params)
    assert res.status_code == 200 and res.text == "12345"
    res = c.get("/webhook/whatsapp", params=params | {"hub.verify_token": "salah"})
    assert res.status_code == 403


def test_webhook_receives_and_replies_once():
    c, sent = make_client()
    body = json.dumps(WA_PAYLOAD).encode()
    sig = "sha256=" + hmac.new(b"s3cret", body, hashlib.sha256).hexdigest()
    headers = {"x-hub-signature-256": sig, "content-type": "application/json"}

    assert c.post("/webhook/whatsapp", content=body, headers=headers).status_code == 200
    assert c.post("/webhook/whatsapp", content=body, headers=headers).status_code == 200  # retry

    assert len(sent) == 2  # 1 ringkasan + 1 balasan non-teks, retry tidak diproses ulang
    assert sent[0][0] == "6281234568111" and "Taichan Crispy" in sent[0][1]
    assert "pesan teks" in sent[1][1]


def test_webhook_rejects_bad_signature():
    c, sent = make_client()
    res = c.post(
        "/webhook/whatsapp",
        content=json.dumps(WA_PAYLOAD),
        headers={"x-hub-signature-256": "sha256=00"},
    )
    assert res.status_code == 401 and sent == []


def test_telegram_webhook():
    c, sent = make_client()
    update = {"update_id": 7, "message": {"chat": {"id": 99}, "text": "crispy 2"}}
    assert c.post("/webhook/telegram", json=update).status_code == 401
    res = c.post(
        "/webhook/telegram", json=update, headers={"x-telegram-bot-api-secret-token": "tg"}
    )
    assert res.status_code == 200
    assert sent[0][0] == "99" and "Taichan Crispy" in sent[0][1]


# ---- perbaikan dari review PR 10 -------------------------------------------------------


def test_double_yes_creates_only_one_order():
    backend = MockBackend()
    c = convo(FakeAI(extract=CRISPY_BUNGKUS), backend)
    say(c, "crispy 2")
    assert "Pesanan diterima" in say(c, "ya")
    assert "Belum ada pesanan yang menunggu" in say(c, "ya")
    assert len(backend.orders) == 1


def test_concurrent_yes_is_serialized_per_chat():
    import threading

    backend = MockBackend()
    c = convo(FakeAI(extract=CRISPY_BUNGKUS), backend)
    say(c, "crispy 2")
    threads = [threading.Thread(target=say, args=(c, "ya")) for _ in range(5)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert len(backend.orders) == 1


def test_expired_draft_is_not_ordered(monkeypatch):
    import app.conversation as conv

    backend = MockBackend()
    c = convo(FakeAI(extract=CRISPY_BUNGKUS), backend)
    now = [1000.0]
    monkeypatch.setattr(conv.time, "monotonic", lambda: now[0])
    say(c, "crispy 2")
    now[0] += c.pending_ttl_s + 1
    assert "kedaluwarsa" in say(c, "ok")
    assert backend.orders == {}


def test_yes_without_draft_does_not_call_ai():
    ai = FakeAI(extract=CRISPY_BUNGKUS)
    assert "Belum ada pesanan" in say(convo(ai), "gas")
    assert ai.extract_calls == 0


def test_menu_down_message_is_not_about_orders():
    class MenuDown(MockBackend):
        def list_menus(self):
            raise BackendError(503, "API_UNREACHABLE", "x")

    ai = FakeAI(intent={"intent": "tanya_menu", "outOfScope": False}, extract=CRISPY_BUNGKUS)
    c = convo(ai, MenuDown())
    assert "daftar menu belum bisa diambil" in say(c, "menu apa aja")
    assert "daftar menu belum bisa diambil" in say(c, "crispy 2")


def test_webhook_fails_closed_without_app_secret():
    sent: list = []
    app = create_app(
        Settings(wa_verify_token="vt", wa_app_secret=""),
        conversation=convo(FakeAI(extract=CRISPY_BUNGKUS)),
        wa_send=lambda to, body: sent.append(body),
    )
    res = TestClient(app).post("/webhook/whatsapp", json=WA_PAYLOAD)
    assert res.status_code == 401 and sent == []

    app = create_app(
        Settings(wa_verify_token="vt", wa_app_secret="", wa_skip_signature=True),
        conversation=convo(FakeAI(extract=CRISPY_BUNGKUS)),
        wa_send=lambda to, body: sent.append(body),
    )
    assert TestClient(app).post("/webhook/whatsapp", json=WA_PAYLOAD).status_code == 200
    assert sent


def test_telegram_ignores_edited_message_and_keeps_url_underscores():
    from app.telegram import parse_update, plain

    assert (
        parse_update({"update_id": 1, "edited_message": {"chat": {"id": 1}, "text": "ya"}}) is None
    )
    out = plain("Ketik _menu_ ya. Pantau: https://web.test/antrean?order=a_b_c *Total*")
    assert out == "Ketik menu ya. Pantau: https://web.test/antrean?order=a_b_c Total"


def test_webhook_logs_inbound_and_outbound_to_api():
    backend = MockBackend()
    ai = FakeAI(intent={"intent": "pesan", "confidence": 0.93, "outOfScope": False},
                extract=CRISPY_BUNGKUS)  # fmt: skip
    app = create_app(
        Settings(wa_verify_token="vt", wa_app_secret="s3cret"),
        conversation=Conversation(ai=ai, backend=backend, web_url="https://web.test"),
        wa_send=lambda to, body: "wamid.out1",
    )
    payload = json.loads(json.dumps(WA_PAYLOAD))
    payload["entry"][0]["changes"][0]["value"]["messages"] = payload["entry"][0]["changes"][0][
        "value"
    ]["messages"][:1]
    body = json.dumps(payload).encode()
    sig = "sha256=" + hmac.new(b"s3cret", body, hashlib.sha256).hexdigest()
    TestClient(app).post("/webhook/whatsapp", content=body, headers={"x-hub-signature-256": sig})

    inbound, outbound = backend.wa_log
    assert inbound["waMessageId"] == "wamid.1" and inbound["direction"] == "inbound"
    assert inbound["intent"] == "place_order" and inbound["intentConfidence"] == 0.93
    assert outbound["waMessageId"] == "wamid.out1" and outbound["direction"] == "outbound"
    assert "Taichan Crispy" in outbound["body"]


def test_telegram_order_in_http_mode_gets_clear_message():
    class NeedsWa(MockBackend):
        def create_order(self, draft, **kw):
            if not kw["customer_wa"]:
                raise BackendError(422, "WHATSAPP_REQUIRED", "Silakan pesan lewat WhatsApp")
            return super().create_order(draft, **kw)

    c = convo(FakeAI(extract=CRISPY_BUNGKUS), NeedsWa())
    c.handle("tg:99", "telegram", "crispy 2", "TG ••99")
    out = "\n".join(c.handle("tg:99", "telegram", "ya", "TG ••99"))
    assert "Silakan pesan lewat WhatsApp" in out


def test_wrong_api_key_keeps_draft_and_hides_raw_error():
    class BadKey(MockBackend):
        bad = True

        def create_order(self, draft, **kw):
            if self.bad:
                raise BackendError(401, "UNAUTHORIZED", "Token tidak berlaku")
            return super().create_order(draft, **kw)

    backend = BadKey()
    c = convo(FakeAI(extract=CRISPY_BUNGKUS), backend)
    say(c, "crispy 2")
    out = say(c, "ya")
    assert "belum* tercatat" in out and "Token tidak berlaku" not in out
    backend.bad = False
    assert "Pesanan diterima" in say(c, "ya")  # draf masih ada


def test_source_is_passed_to_backend():
    backend = MockBackend()
    c = convo(FakeAI(extract=CRISPY_BUNGKUS), backend)
    c.handle("tg:99", "telegram", "crispy 2", "TG ••99")
    c.handle("tg:99", "telegram", "ya", "TG ••99")
    order = next(iter(backend.orders.values()))
    assert order["body"]["source"] == "telegram" and "customerWa" not in order["body"]


def test_handle_turn_returns_log_info_for_that_message():
    ai = FakeAI(intent={"intent": "pesan", "confidence": 0.81, "outOfScope": False},
                extract=CRISPY_BUNGKUS)  # fmt: skip
    c = convo(ai)
    first = c.handle_turn("wa:6281234568111", "whatsapp", "crispy 2", "WA", "6281234568111")
    assert first.intent == "pesan" and first.confidence == 0.81 and first.created_order_id is None
    second = c.handle_turn("wa:6281234568111", "whatsapp", "ya", "WA", "6281234568111")
    assert second.intent is None and second.created_order_id is not None
