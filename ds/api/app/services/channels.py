"""Kanal penjualan, pelanggan (WhatsApp & perangkat QR), dan pemakaian QR meja."""

from datetime import date

from ..db import Database
from ..filters import Filters
from ..labels import ORDER_TYPES, SOURCES, date_label, mask_device, mask_phone
from ..schemas import (
    ChannelCell,
    Channels,
    ChannelShare,
    ChannelStat,
    CustomerKind,
    Customers,
    CustomerTotals,
    FrequencyBucket,
    Tables,
    TableStat,
    TopCustomer,
    WeeklyChannels,
)
from ..sql import ORDER_FILTER, TRX_CTE, VALID_PAYMENT
from ..stats import header, pct


def _stat(code: str, label: str, n: int, rev: int, total_n: int, total_rev: int) -> ChannelStat:
    return ChannelStat(
        code=code,
        label=label,
        transactions=n,
        revenue=int(rev),
        share=pct(n, total_n),
        revenue_share=pct(rev, total_rev),
        avg_transaction=round(rev / n) if n else None,
    )


def channels(db: Database, f: Filters) -> Channels:
    rows = db.fetch(
        f"""WITH {TRX_CTE}
            SELECT order_source, order_type, count(*)::int AS n, sum(amount)::bigint AS revenue
            FROM trx GROUP BY 1, 2""",
        f.params(),
    )
    weekly_rows = db.fetch(
        f"""WITH {TRX_CTE}
            SELECT date_trunc('week', business_date)::date AS week, order_source, count(*)::int AS n
            FROM trx GROUP BY 1, 2 ORDER BY 1""",
        f.params(),
    )
    total_n = sum(r["n"] for r in rows)
    total_rev = sum(r["revenue"] for r in rows)

    def agg(key: str, code: str) -> tuple[int, int]:
        sel = [r for r in rows if r[key] == code]
        return sum(r["n"] for r in sel), sum(r["revenue"] for r in sel)

    by_source = [
        _stat(code, label, *agg("order_source", code), total_n, total_rev)
        for code, label in SOURCES.items()
    ]
    by_type = [
        _stat(code, label, *agg("order_type", code), total_n, total_rev)
        for code, label in ORDER_TYPES.items()
    ]
    matrix = [
        ChannelCell(
            source=r["order_source"],
            source_label=SOURCES[r["order_source"]],
            type=r["order_type"],
            type_label=ORDER_TYPES[r["order_type"]],
            transactions=r["n"],
            revenue=int(r["revenue"]),
            share=pct(r["n"], total_n),
            avg_transaction=round(r["revenue"] / r["n"]) if r["n"] else None,
        )
        for r in sorted(rows, key=lambda r: -r["n"])
    ]

    weeks: dict[date, dict[str, int]] = {}
    for r in weekly_rows:
        weeks.setdefault(r["week"], {})[r["order_source"]] = r["n"]
    weekly = []
    for week, counts in sorted(weeks.items()):
        total = sum(counts.values())
        weekly.append(
            WeeklyChannels(
                week_start=week,
                label=f"Mgg {date_label(week)}",
                transactions=total,
                sources=[
                    ChannelShare(
                        code=code,
                        label=label,
                        transactions=counts.get(code, 0),
                        share=pct(counts.get(code, 0), total),
                    )
                    for code, label in SOURCES.items()
                ],
            )
        )
    return Channels(**header(f), by_source=by_source, by_type=by_type, matrix=matrix, weekly=weekly)


# ---------------------------------------------------------------- /customers

KIND_LABELS = {"whatsapp": "WhatsApp", "qr_device": "Perangkat QR meja"}
CUSTOMER_NOTE = (
    "Pembeli dikenali dari nomor WhatsApp (pesanan WA) atau ID perangkat (pesanan QR meja). "
    "Pesanan kasir tanpa nomor tidak bisa dikenali, jadi angka pelanggan hanya mencakup "
    "transaksi yang dikenali (lihat `coverage`). Nomor WA selalu disamarkan."
)

CUSTOMERS_SQL = f"""
WITH valid AS (
    SELECT o.order_id, o.business_date, o.created_at, o.customer_name, p.amount,
           CASE WHEN o.customer_wa IS NOT NULL THEN 'whatsapp'
                WHEN o.guest_token IS NOT NULL THEN 'qr_device' END AS kind,
           coalesce(o.customer_wa, o.guest_token::text) AS ident
    FROM orders o
    JOIN payments p ON p.order_id = o.order_id AND {VALID_PAYMENT}
    WHERE o.cancelled_at IS NULL
),
first_seen AS (
    SELECT ident, min(business_date) AS first_date FROM valid WHERE ident IS NOT NULL GROUP BY 1
),
cur AS (
    SELECT v.* FROM valid v JOIN orders o ON o.order_id = v.order_id WHERE {ORDER_FILTER}
),
agg AS (
    SELECT ident, kind, count(*)::int AS n, sum(amount)::bigint AS revenue,
           min(business_date) AS first_in_range, max(business_date) AS last_date,
           (array_agg(customer_name ORDER BY created_at DESC))[1] AS name
    FROM cur WHERE ident IS NOT NULL GROUP BY 1, 2
),
fav AS (
    SELECT DISTINCT ON (c.ident) c.ident, m.name AS favorite
    FROM cur c
    JOIN order_items i ON i.order_id = c.order_id
    JOIN menus m ON m.menu_id = i.menu_id
    WHERE c.ident IS NOT NULL
    GROUP BY c.ident, m.name
    ORDER BY c.ident, sum(i.quantity) DESC, m.name
)
SELECT agg.*, first_seen.first_date, fav.favorite
FROM agg
JOIN first_seen ON first_seen.ident = agg.ident
LEFT JOIN fav ON fav.ident = agg.ident
"""


def customers(db: Database, f: Filters, limit: int) -> Customers:
    rows = db.fetch(CUSTOMERS_SQL, f.params())
    total_trx = db.fetch_one(f"WITH {TRX_CTE} SELECT count(*)::int AS n FROM trx", f.params())["n"]
    start = f.period.start
    n_cust = len(rows)
    identified = sum(r["n"] for r in rows)
    repeat = sum(1 for r in rows if r["n"] >= 2)
    new = sum(1 for r in rows if r["first_date"] >= start)

    freq_spec = [("1 kali", 1, 2), ("2 kali", 2, 3), ("3 kali", 3, 4), (">= 4 kali", 4, None)]
    frequency = []
    for label, lo, hi in freq_spec:
        c = sum(1 for r in rows if r["n"] >= lo and (hi is None or r["n"] < hi))
        frequency.append(
            FrequencyBucket(
                label=label,
                min=lo,
                max=None if hi is None else hi - 1,
                customers=c,
                share=pct(c, n_cust),
            )
        )

    top_rows = sorted(rows, key=lambda r: (-r["n"], -r["revenue"], r["ident"]))[:limit]
    top = [
        TopCustomer(
            customer_key=mask_phone(r["ident"])
            if r["kind"] == "whatsapp"
            else mask_device(r["ident"]),
            kind=r["kind"],
            kind_label=KIND_LABELS[r["kind"]],
            name=r["name"],
            transactions=r["n"],
            revenue=int(r["revenue"]),
            avg_transaction=round(r["revenue"] / r["n"]),
            first_order_date=r["first_date"],
            last_order_date=r["last_date"],
            favorite_menu=r["favorite"],
        )
        for r in top_rows
    ]
    return Customers(
        **header(f),
        note=CUSTOMER_NOTE,
        totals=CustomerTotals(
            customers=n_cust,
            new_customers=new,
            returning_customers=n_cust - new,
            repeat_customers=repeat,
            repeat_rate=pct(repeat, n_cust),
            identified_transactions=identified,
            coverage=pct(identified, total_trx),
        ),
        by_kind=[
            CustomerKind(
                kind=kind,  # type: ignore[arg-type]
                label=label,
                customers=sum(1 for r in rows if r["kind"] == kind),
                transactions=sum(r["n"] for r in rows if r["kind"] == kind),
            )
            for kind, label in KIND_LABELS.items()
        ],
        frequency=frequency,
        top=top,
    )


# ---------------------------------------------------------------- /tables


def tables(db: Database, f: Filters) -> Tables:
    rows = db.fetch(
        f"""WITH {TRX_CTE}
            SELECT t.table_code, t.seats, t.deactivated_at IS NULL AS active,
                   count(x.order_id)::int AS n, coalesce(sum(x.amount), 0)::bigint AS revenue,
                   avg(extract(epoch FROM o.completed_at - o.created_at) / 60)::float AS visit
            FROM dining_tables t
            LEFT JOIN trx x ON x.table_id = t.table_id
            LEFT JOIN orders o ON o.order_id = x.order_id
            GROUP BY t.table_id ORDER BY t.table_code""",
        f.params(),
    )
    tot = db.fetch_one(
        f"""WITH {TRX_CTE}
            SELECT count(*)::int AS n, count(DISTINCT business_date)::int AS days,
                   count(*) FILTER (WHERE order_source = 'qr_table')::int AS qr
            FROM trx""",
        f.params(),
    )
    qr_n = sum(r["n"] for r in rows)
    days = tot["days"]
    items = [
        TableStat(
            table_code=r["table_code"],
            seats=r["seats"],
            active=r["active"],
            transactions=r["n"],
            revenue=int(r["revenue"]),
            share=pct(r["n"], qr_n),
            avg_transaction=round(r["revenue"] / r["n"]) if r["n"] else None,
            avg_per_day=round(r["n"] / days, 1) if days else 0.0,
            avg_visit_minutes=None if r["visit"] is None else round(r["visit"], 1),
        )
        for r in rows
        if r["active"] or r["n"]
    ]
    return Tables(
        **header(f), qr_transactions=tot["qr"], qr_share=pct(tot["qr"], tot["n"]), items=items
    )
