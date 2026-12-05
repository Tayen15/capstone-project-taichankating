import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.models import Registry, load_models
from app.schemas import (
    ExtractResult,
    IntentResult,
    MenuRef,
    OrderDraft,
    OrderItemDraft,
)

MENUS = [
    {"id": "M01", "name": "Taichan Original", "category": "sate"},
    {"id": "M02", "name": "Taichan Kulit", "category": "sate"},
    {"id": "M04", "name": "Taichan Crispy", "category": "sate"},
    {"id": "M07", "name": "Teh Manis/Tawar", "category": "minuman"},
    {"id": "M10", "name": "Nasi", "category": "pelengkap"},
    {"id": "M13", "name": "Extra Mozzarella", "category": "add_on"},
]


class StubIntent:
    def predict(self, text: str) -> IntentResult:
        return IntentResult(intent="pesan", confidence=0.9, out_of_scope=False)


class StubExtractor:
    def extract(self, text: str, menus: list[MenuRef]) -> ExtractResult:
        item = OrderItemDraft(menu_id=menus[0].id, quantity=2, spice_level="pedas")
        return ExtractResult(
            order=OrderDraft(type="bungkus", items=[item]), unmatched=[], confidence=0.8
        )


def client(registry: Registry | None = None) -> TestClient:
    return TestClient(create_app(registry or Registry()))


def test_without_model_returns_503():
    with client() as c:
        res = c.get("/health")
        assert res.status_code == 503
        assert res.json() == {"status": "degraded", "modelLoaded": False}

        res = c.post("/v1/intent", json={"text": "halo"})
        assert res.status_code == 503
        assert res.json()["error"]["code"] == "MODEL_NOT_READY"


def test_validation_error_shape():
    with client() as c:
        res = c.post("/v1/extract-order", json={"text": "", "menus": []})
        assert res.status_code == 422
        body = res.json()["error"]
        assert body["code"] == "VALIDATION"
        assert {d["path"] for d in body["details"]} == {"/text", "/menus"}


def test_with_model_uses_camel_case():
    with client(Registry(intent=StubIntent(), extractor=StubExtractor())) as c:
        assert c.get("/health").json() == {"status": "ok", "modelLoaded": True}

        res = c.post("/v1/intent", json={"text": "taichan crispy 2"})
        assert res.json() == {"intent": "pesan", "confidence": 0.9, "outOfScope": False}

        res = c.post("/v1/extract-order", json={"text": "crispy 2 pedes bungkus", "menus": MENUS})
        assert res.status_code == 200
        order = res.json()["order"]
        assert order["type"] == "bungkus"
        assert order["items"][0] == {
            "menuId": "M01",
            "quantity": 2,
            "spiceLevel": "pedas",
            "sambalDipisah": None,
            "note": None,
        }


def test_openapi_has_operation_ids():
    spec = client().get("/openapi.json").json()
    ops = {op["operationId"] for path in spec["paths"].values() for op in path.values()}
    assert {"classifyIntent", "extractOrder"} <= ops


@pytest.mark.parametrize(
    ("text", "expected_intent"),
    [
        ("halo min selamat malam", "sapaan"),
        ("jam berapa buka hari ini", "tanya_jam_buka"),
        ("ada menu apa aja kak", "tanya_menu"),
        ("harga taichan crispy berapaan", "tanya_harga"),
        ("kak pesan taichan crispy 2 pedas bungkus", "pesan"),
        ("cek antrean nomor 5 udah jadi belum", "cek_antrean"),
    ],
)
def test_trained_intent_model_in_scope(text: str, expected_intent: str):
    reg = load_models()
    assert reg.loaded is True
    with client(reg) as c:
        res = c.post("/v1/intent", json={"text": text})
        assert res.status_code == 200
        body = res.json()
        assert body["intent"] == expected_intent
        assert body["outOfScope"] is False
        assert body["confidence"] > 0.35


@pytest.mark.parametrize(
    "text",
    [
        "siapa presiden indonesia sekarang",
        "tolong buatkan kode python sorting",
        "berapa hasil dari 25 dikali 48",
        "cuaca di bogor hari ini hujan gak",
        "jelaskan teori relativitas einstein",
        "rekomendasi film horor netflix dong",
        "apa ibukota negara jepang",
        "harga saham bbca hari ini berapa",
        "resep cara membuat rendang padang",
        "siapa penulis novel laskar pelangi",
        "apa rumus luas permukaan bola",
    ],
)
def test_trained_intent_model_rejects_out_of_scope(text: str):
    reg = load_models()
    with client(reg) as c:
        res = c.post("/v1/intent", json={"text": text})
        assert res.status_code == 200
        body = res.json()
        assert body["outOfScope"] is True
        assert body["intent"] == "di_luar_konteks"


def test_rule_order_extractor_parses_items_and_options():
    reg = load_models()
    with client(reg) as c:
        res = c.post(
            "/v1/extract-order",
            json={
                "text": (
                    "kak pesan 2 taichan crispy pedes sambal dipisah sama 2 es teh manis bungkus"
                ),
                "menus": MENUS,
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["unmatched"] == []
        order = data["order"]
        assert order["type"] == "bungkus"
        by_id = {item["menuId"]: item for item in order["items"]}
        assert by_id["M04"]["quantity"] == 2
        assert by_id["M04"]["spiceLevel"] == "pedas"
        assert by_id["M04"]["sambalDipisah"] is True
        assert by_id["M07"]["quantity"] == 2
        assert by_id["M07"]["spiceLevel"] is None


def test_rule_order_extractor_handles_unmatched_text():
    reg = load_models()
    with client(reg) as c:
        res = c.post(
            "/v1/extract-order",
            json={"text": "mau beli bakso urat", "menus": MENUS},
        )
        assert res.status_code == 200
        data = res.json()
        assert data["order"] is None
        assert len(data["unmatched"]) == 1
