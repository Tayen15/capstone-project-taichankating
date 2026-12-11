"""Test integrasi terhadap data dummy lengkap (`IT_DATABASE_URL`).

Memastikan angka endpoint sama persis dengan view SQL buatan tim back-end
(`v_daily_sales`, `v_menu_sales_daily`), jadi definisi angka tidak bergeser.
"""

import psycopg
import pytest
from psycopg.rows import dict_row

A = "/v1/analytics"


@pytest.fixture(scope="module")
def views(it_url):
    with psycopg.connect(it_url, row_factory=dict_row) as conn:
        rng = conn.execute(
            "SELECT max(business_date) - 29 AS from_, max(business_date) AS to FROM v_daily_sales"
        ).fetchone()
        daily = conn.execute(
            "SELECT * FROM v_daily_sales WHERE business_date BETWEEN %s AND %s",
            (rng["from_"], rng["to"]),
        ).fetchall()
        menus = conn.execute(
            """SELECT menu_id::text, sum(qty_sold)::int AS qty, sum(revenue)::bigint AS revenue
               FROM v_menu_sales_daily WHERE business_date BETWEEN %s AND %s GROUP BY 1""",
            (rng["from_"], rng["to"]),
        ).fetchall()
    return {
        "query": f"from={rng['from_']}&to={rng['to']}",
        "daily": {r["business_date"].isoformat(): r for r in daily},
        "menus": {r["menu_id"]: r for r in menus},
    }


def test_trend_matches_v_daily_sales(it_client, views):
    body = it_client.get(f"{A}/trend?{views['query']}").json()
    assert len(body["points"]) == 30
    for p in body["points"]:
        v = views["daily"].get(p["period"])
        assert p["transactions"] == (v["transaction_count"] if v else 0), p["period"]
        assert p["revenue"] == (v["total_sales"] if v else 0), p["period"]


def test_overview_matches_v_daily_sales(it_client, views):
    body = it_client.get(f"{A}/overview?{views['query']}").json()
    k = {x["key"]: x for x in body["kpis"]}
    assert k["revenue"]["value"] == sum(v["total_sales"] for v in views["daily"].values())
    assert k["transactions"]["value"] == sum(
        v["transaction_count"] for v in views["daily"].values()
    )


def test_menus_match_v_menu_sales_daily(it_client, views):
    body = it_client.get(f"{A}/menus?{views['query']}").json()
    for m in body["items"]:
        v = views["menus"].get(m["menuId"], {"qty": 0, "revenue": 0})
        assert (m["quantity"], m["revenue"]) == (v["qty"], v["revenue"]), m["menuName"]


def test_channels_and_payments_match_v_daily_sales(it_client, views):
    d = views["daily"].values()
    ch = it_client.get(f"{A}/channels?{views['query']}").json()
    src = {s["code"]: s["transactions"] for s in ch["bySource"]}
    assert src == {
        "cashier": sum(v["trx_cashier"] for v in d),
        "whatsapp": sum(v["trx_whatsapp"] for v in d),
        "qr_table": sum(v["trx_qr_table"] for v in d),
    }
    pay = it_client.get(f"{A}/payments?{views['query']}").json()
    rev = {m["method"]: m["revenue"] for m in pay["byMethod"]}
    assert rev == {
        "cash": sum(v["total_cash"] for v in d),
        "qris_manual": sum(v["total_qris"] for v in d),
        "gateway": sum(v["total_gateway"] for v in d),
    }


@pytest.mark.parametrize(
    "path",
    [
        "/meta",
        "/today",
        "/insights",
        "/trend?granularity=month",
        "/forecast?days=14",
        "/menus/matrix",
        "/menus/pairs",
        "/basket",
        "/peak-hours",
        "/customers",
        "/tables",
        "/operations/lead-time",
        "/operations/cancellations",
        "/payments/issues",
        "/export/transactions.csv",
    ],
)
def test_all_endpoints_ok(it_client, path):
    assert it_client.get(A + path).status_code == 200
