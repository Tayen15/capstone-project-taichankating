"""Test endpoint dengan data fixture kecil (tests/fixture.sql); angka dihitung manual.

Ringkasan fixture periode 2026-11-02..08:
  O1 kasir 47.000 (Senin 19.10) · O2 WA Budi 27.000 (Senin 20.05) · O3 QR M01 33.000 (Rabu 19.30)
  O4 kasir batal · O5 WA Budi 51.000 (Sabtu 20.40) · O6 QR tidak dibayar, batal
  Periode sebelumnya (10-26..11-01): 1 transaksi 24.000.
"""

import pytest

RANGE = "from=2026-11-02&to=2026-11-08"
A = "/v1/analytics"
CRISPY = "00000000-0000-7000-8000-0000000000a2"


def get(client, path: str, query: str = RANGE) -> dict:
    sep = "&" if "?" in path else "?"
    r = client.get(f"{A}{path}{sep}{query}" if query else f"{A}{path}")
    assert r.status_code == 200, r.text
    return r.json()


def kpis(body: dict) -> dict:
    return {k["key"]: k for k in body["kpis"]}


def test_health(client):
    assert client.get("/health").json() == {"status": "ok", "db": True}


def test_meta(client):
    body = get(client, "/meta", "")
    assert body["dataRange"] == {"from": "2026-10-31", "to": "2026-11-07"}
    assert body["defaultRange"] == {"from": "2026-10-09", "to": "2026-11-07", "days": 30}
    assert len(body["menus"]) == 6
    assert {"code": "qr_table", "label": "QR Meja"} in body["sources"]


def test_overview(client):
    body = get(client, "/overview")
    assert body["range"] == {"from": "2026-11-02", "to": "2026-11-08", "days": 7}
    assert body["previousRange"] == {"from": "2026-10-26", "to": "2026-11-01", "days": 7}
    k = kpis(body)
    assert k["revenue"]["value"] == 158000
    assert k["revenue"]["previous"] == 24000
    assert k["revenue"]["change"] == 558.3
    assert k["revenue"]["status"] == "good"
    assert k["revenue"]["sparkline"] == [74000, 0, 33000, 0, 0, 51000, 0]
    assert k["transactions"]["value"] == 4
    assert k["avgTransaction"]["value"] == 39500
    assert k["itemsSold"]["value"] == 11
    assert k["activeDays"]["value"] == 3
    assert k["cancelRate"]["value"] == 33.3
    assert k["cancelRate"]["better"] == "down"
    assert k["avgLeadTime"]["value"] == pytest.approx(16.25, abs=0.06)


def test_filter_by_source(client):
    k = kpis(get(client, "/overview", RANGE + "&source=whatsapp"))
    assert k["revenue"]["value"] == 78000
    assert k["transactions"]["value"] == 2
    body = get(client, "/overview", RANGE + "&source=whatsapp&source=qr_table")
    assert kpis(body)["revenue"]["value"] == 111000
    assert body["filters"] == {"sources": ["whatsapp", "qr_table"], "types": None}


def test_today(client):
    body = get(client, "/today", "date=2026-11-07")
    assert body["weekdayLabel"] == "Sabtu"
    assert body["compareDate"] == "2026-10-31"
    assert body["totals"]["revenue"] == 51000
    assert body["lastWeek"]["revenue"] == 24000
    assert body["revenueChange"] == 112.5
    assert body["queue"]["completed"] == 1
    assert body["queue"]["cancelled"] == 1
    hours = {h["hour"]: h for h in body["hourly"]}
    assert hours[20]["transactions"] == 1
    assert hours[19]["lastWeekTransactions"] == 1
    assert body["topMenus"][0]["menuName"] == "Taichan Crispy"


def test_trend_day_and_week(client):
    day = get(client, "/trend")
    assert len(day["points"]) == 7
    assert day["points"][0] == {
        "period": "2026-11-02",
        "label": "2 Nov",
        "partial": False,
        "transactions": 2,
        "revenue": 74000,
        "avgTransaction": 37000,
        "itemsSold": 5,
        "cancelledOrders": 0,
        "movingAvgRevenue": None,
    }
    assert day["points"][6]["movingAvgRevenue"] == pytest.approx(158000 / 7, abs=0.1)
    week = get(client, "/trend", RANGE + "&granularity=week")
    assert [p["revenue"] for p in week["points"]] == [158000]
    month = get(client, "/trend", "from=2026-10-31&to=2026-11-08&granularity=month")
    assert [(p["label"], p["revenue"], p["partial"]) for p in month["points"]] == [
        ("Okt 2026", 24000, True),
        ("Nov 2026", 158000, True),
    ]


def test_forecast(client):
    body = get(client, "/forecast", "to=2026-11-08&days=3")
    assert [p["date"] for p in body["points"]] == ["2026-11-09", "2026-11-10", "2026-11-11"]
    assert all(p["revenueLow"] <= p["revenue"] <= p["revenueHigh"] for p in body["points"])
    assert body["total"]["revenue"] == sum(p["revenue"] for p in body["points"])


def test_menus(client):
    body = get(client, "/menus")
    assert body["totals"] == {"quantity": 11, "revenue": 158000, "transactions": 4}
    items = {m["menuName"]: m for m in body["items"]}
    crispy = items["Taichan Crispy"]
    assert (crispy["rank"], crispy["quantity"], crispy["revenue"]) == (1, 4, 92000)
    assert crispy["orderShare"] == 75.0
    original = items["Taichan Original"]
    assert original["quantity"] == 2  # O4 & O6 batal tidak dihitung
    assert original["previousQuantity"] == 1
    assert original["quantityChange"] == 100.0
    cats = {c["category"]: c for c in body["byCategory"]}
    assert cats["Taichan"]["revenue"] == 132000
    minuman = get(client, "/menus", RANGE + "&category=minuman&sort=quantity")
    assert [m["menuName"] for m in minuman["items"]] == ["Jeruk", "Teh Manis"]


def test_menu_detail(client):
    body = get(client, f"/menus/{CRISPY}")
    assert body["menu"]["quantity"] == 4
    assert sum(d["quantity"] for d in body["daily"]) == 4
    assert {s["code"]: s["quantity"] for s in body["bySource"]} == {
        "cashier": 0,
        "whatsapp": 3,
        "qr_table": 1,
    }
    assert all(p["menuA"]["menuId"] == CRISPY for p in body["pairs"])


def test_menu_pairs(client):
    body = get(client, "/menus/pairs")
    assert body["totalTransactions"] == 4
    assert body["items"][0]["lift"] == 2.0
    top = next(
        p
        for p in body["items"]
        if {p["menuA"]["menuName"], p["menuB"]["menuName"]} == {"Taichan Original", "Jeruk"}
    )
    assert top["lift"] == 2.0
    assert top["support"] == 25.0
    assert top["message"] == "100% pembeli Taichan Original juga membeli Jeruk"


def test_menu_matrix(client):
    body = get(client, "/menus/matrix")
    items = {i["menuName"]: i for i in body["items"]}
    # Taichan: Crispy 4 porsi (66,7%), Original 2 porsi (33,3%). Batas populer 70% x 1/2 = 35%,
    # rata-rata omzet per porsi 132.000 / 6 = 22.000.
    assert items["Taichan Crispy"]["quadrant"] == "star"
    assert items["Taichan Original"]["quadrant"] == "dog"
    assert items["Taichan Original"]["quadrantLabel"] == "Evaluasi"
    # Minuman: Jeruk 2 porsi Rp7rb (Andalan), Teh Manis 1 porsi Rp5rb (Evaluasi)
    assert items["Jeruk"]["quadrant"] == "star"
    assert items["Teh Manis"]["quadrant"] == "dog"


def test_basket(client):
    body = get(client, "/basket")
    assert body["transactions"] == 4
    assert body["avgItems"] == 2.75
    assert body["medianTransaction"] == 40000
    rates = {c["category"]: c["attachRate"] for c in body["byCategory"]}
    assert rates == {"Taichan": 100.0, "Minuman": 75.0, "Karbo": 25.0, "Tambahan": 25.0}
    values = {b["label"]: b["transactions"] for b in body["valueDistribution"]}
    assert values["Rp25–50rb"] == 3
    assert values["Rp50–75rb"] == 1


def test_peak_hours(client):
    body = get(client, "/peak-hours")
    assert body["activeDays"] == 3
    hours = {h["hour"]: h for h in body["byHour"]}
    assert hours[19]["transactions"] == 2
    assert hours[20]["transactions"] == 2
    assert hours[18]["transactions"] == 0
    monday = body["byWeekday"][0]
    assert (monday["label"], monday["transactions"], monday["activeDays"]) == ("Senin", 2, 1)
    assert monday["avgRevenuePerDay"] == 74000
    assert body["busiestWeekday"]["label"] == "Senin"
    cell = next(c for c in body["heatmap"] if c["weekday"] == 6 and c["hour"] == 20)
    assert cell["transactions"] == 1


def test_channels(client):
    body = get(client, "/channels")
    src = {s["code"]: s for s in body["bySource"]}
    assert src["whatsapp"]["transactions"] == 2
    assert src["whatsapp"]["revenue"] == 78000
    assert src["whatsapp"]["avgTransaction"] == 39000
    assert src["cashier"]["share"] == 25.0
    assert body["weekly"][0]["transactions"] == 4


def test_customers(client):
    body = get(client, "/customers")
    t = body["totals"]
    assert t["customers"] == 2
    assert t["repeatCustomers"] == 1
    assert t["newCustomers"] == 2
    assert t["coverage"] == 75.0
    top = body["top"][0]
    assert top["customerKey"] == "62812****890"
    assert (top["name"], top["transactions"], top["revenue"]) == ("Budi", 2, 78000)
    assert top["favoriteMenu"] == "Taichan Crispy"
    assert "6281234567890" not in str(body)


def test_tables(client):
    body = get(client, "/tables")
    assert body["qrTransactions"] == 1
    assert body["qrShare"] == 25.0
    assert body["items"][0]["tableCode"] == "M01"
    assert body["items"][0]["avgVisitMinutes"] == 20.0


def test_lead_time(client):
    body = get(client, "/operations/lead-time")
    assert body["orders"] == 4
    assert body["withinTargetRate"] == 50.0
    stages = {s["key"]: s for s in body["stages"]}
    assert stages["awaitingPayment"]["avgMinutes"] == 2.0
    assert stages["queueToReady"]["medianMinutes"] == 17.5
    src = {s["code"]: s for s in body["bySource"]}
    assert src["whatsapp"]["avgMinutes"] == 20.0


def test_cancellations(client):
    body = get(client, "/operations/cancellations")
    assert (body["orders"], body["cancelled"], body["cancelRate"]) == (6, 2, 33.3)
    assert body["lostRevenue"] == 40000
    assert (body["beforePayment"], body["afterQueue"]) == (1, 1)
    assert {r["reason"] for r in body["byReason"]} == {
        "Salah input",
        "Tidak dibayar dalam 15 menit",
    }


def test_payments(client):
    body = get(client, "/payments")
    m = {x["method"]: x for x in body["byMethod"]}
    assert (m["cash"]["transactions"], m["cash"]["revenue"]) == (2, 98000)
    att = {x["method"]: x for x in body["attempts"]}
    assert (att["gateway"]["attempts"], att["gateway"]["paid"]) == (2, 1)
    assert att["gateway"]["expired"] == 1
    assert att["gateway"]["successRate"] == 50.0
    assert att["gateway"]["avgMinutesToPay"] == 2.0
    assert get(client, "/payments/issues", "") == {"count": 0, "items": []}


def test_insights(client):
    body = get(client, "/insights")
    ids = [i["id"] for i in body["items"]]
    assert "revenue_up" in ids
    assert "cancel_high" in ids
    types = [i["type"] for i in body["items"]]
    assert types == sorted(types, key=["warning", "positive", "info"].index)


def test_export_csv(client):
    r = client.get(f"{A}/export/daily.csv?{RANGE}")
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/csv")
    assert "taichan-daily-2026-11-02_2026-11-08.csv" in r.headers["content-disposition"]
    lines = r.content.decode("utf-8-sig").strip().splitlines()
    assert lines[0] == "tanggal,hari,transaksi,omzet,rata_rata_transaksi,porsi,batal"
    assert lines[1] == "2026-11-02,Senin,2,74000,37000,5,0"
    assert len(lines) == 8
    r = client.get(f"{A}/export/transactions.csv?{RANGE}&delimiter=semicolon")
    rows = r.content.decode("utf-8-sig").strip().splitlines()
    assert rows[1].split(";")[4:8] == ["Kasir", "Makan di tempat", "Tunai", "47000"]


def test_default_range_uses_last_data_date(client):
    body = get(client, "/overview", "")
    assert body["range"] == {"from": "2026-10-09", "to": "2026-11-07", "days": 30}


@pytest.mark.parametrize(
    ("query", "status", "code"),
    [
        ("/overview?from=2026-11-08&to=2026-11-01", 422, "INVALID_RANGE"),
        ("/overview?from=2025-01-01&to=2026-11-01", 422, "RANGE_TOO_LONG"),
        ("/overview?from=bukan-tanggal", 422, "VALIDATION"),
        ("/overview?source=gofood", 422, "VALIDATION"),
        ("/menus/00000000-0000-7000-8000-000000000999", 404, "MENU_NOT_FOUND"),
        ("/menus/abc", 422, "VALIDATION"),
        ("/tidak-ada", 404, "NOT_FOUND"),
    ],
)
def test_errors(client, query, status, code):
    r = client.get(A + query)
    assert r.status_code == status
    assert r.json()["error"]["code"] == code
