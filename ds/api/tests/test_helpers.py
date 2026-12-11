"""Test tanpa database: helper angka, label, periode, dan dokumen OpenAPI."""

from datetime import date

from app.filters import Period
from app.labels import mask_device, mask_phone, percent, rupiah
from app.main import create_app
from app.services.trend import _weekly_growth
from app.stats import change, pct, quantile


def test_pct_and_change():
    assert pct(1, 3) == 33.3
    assert pct(1, 0) is None
    assert change(158000, 24000) == 558.3
    assert change(10, 0) is None


def test_quantile():
    assert quantile([47000, 27000, 33000, 51000], 0.5) == 40000
    assert quantile([], 0.5) is None


def test_period_previous():
    p = Period(date(2026, 11, 2), date(2026, 11, 8))
    assert p.days == 7
    assert p.previous() == Period(date(2026, 10, 26), date(2026, 11, 1))


def test_labels():
    assert rupiah(1805000) == "Rp1.805.000"
    assert percent(35.24, 1) == "35,2%"
    assert mask_phone("6281234567890") == "62812****890"
    assert mask_device("ab12cd34-0000-0000-0000-000000000000") == "Perangkat ab12"


def test_weekly_growth_is_capped():
    assert _weekly_growth([100, 200, 400, 800]) == 0.10
    assert _weekly_growth([100, 100, 100]) == 0.0


def test_openapi_has_all_endpoints():
    spec = create_app().openapi()
    paths = set(spec["paths"])
    assert len([p for p in paths if p.startswith("/v1/analytics")]) == 20
    assert "/health" in paths
    ops = [op["operationId"] for p in spec["paths"].values() for op in p.values()]
    assert len(ops) == len(set(ops))


def test_openapi_json_is_up_to_date():
    """Kalau gagal: jalankan `python scripts/export_openapi.py` lalu commit openapi.json."""
    import json
    from pathlib import Path

    saved = json.loads((Path(__file__).parents[1] / "openapi.json").read_text(encoding="utf-8"))
    assert saved == json.loads(json.dumps(create_app().openapi()))
