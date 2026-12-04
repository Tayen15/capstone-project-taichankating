from fastapi.testclient import TestClient

from app.main import create_app
from app.models import Registry
from app.schemas import (
    ExtractResult,
    IntentResult,
    MenuRef,
    OrderDraft,
    OrderItemDraft,
)

MENUS = [{"id": "M04", "name": "Taichan Crispy", "category": "sate"}]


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
            "menuId": "M04",
            "quantity": 2,
            "spiceLevel": "pedas",
            "sambalDipisah": None,
            "note": None,
        }


def test_openapi_has_operation_ids():
    spec = client().get("/openapi.json").json()
    ops = {op["operationId"] for path in spec["paths"].values() for op in path.values()}
    assert {"classifyIntent", "extractOrder"} <= ops
