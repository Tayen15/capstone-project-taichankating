"""Ringkasan: statistik harian (dipakai banyak endpoint), /meta, /today, /overview."""

from datetime import UTC, date, datetime, timedelta

from ..db import Database, Row
from ..filters import Filters, Period, resolve_period, today_wib
from ..labels import (
    OPEN_HOURS,
    ORDER_TYPES,
    PAYMENT_METHODS,
    SOURCES,
    WEEKDAYS,
    hour_label,
)
from ..schemas import (
    CategoryInfo,
    CodeLabel,
    DateRange,
    DayTotals,
    Definition,
    Kpi,
    MenuInfo,
    MenuMini,
    Meta,
    Overview,
    QueueStatus,
    Range,
    TableInfo,
    Today,
    TodayHour,
)
from ..sql import ORDER_FILTER, TRX_CTE, VALID_PAYMENT
from ..stats import change, header, pct, r1

DAILY_SQL = f"""
WITH days AS (
    SELECT d::date AS day FROM generate_series(%(from)s::date, %(to)s::date, interval '1 day') d
),
{TRX_CTE},
t AS (SELECT business_date AS day, count(*) AS trx, sum(amount) AS revenue FROM trx GROUP BY 1),
it AS (
    SELECT t.business_date AS day, sum(i.quantity) AS items
    FROM trx t JOIN order_items i ON i.order_id = t.order_id GROUP BY 1
),
oc AS (
    SELECT o.business_date AS day,
           count(*) AS created,
           count(*) FILTER (WHERE o.cancelled_at IS NOT NULL) AS cancelled,
           sum(extract(epoch FROM o.ready_at - o.queued_at) / 60)
               FILTER (WHERE o.cancelled_at IS NULL AND o.ready_at IS NOT NULL) AS lead_sum,
           count(*) FILTER (WHERE o.cancelled_at IS NULL AND o.ready_at IS NOT NULL) AS lead_n
    FROM orders o WHERE {ORDER_FILTER} GROUP BY 1
)
SELECT days.day,
       coalesce(t.trx, 0)::int AS transactions,
       coalesce(t.revenue, 0)::bigint AS revenue,
       coalesce(it.items, 0)::int AS items,
       coalesce(oc.created, 0)::int AS created,
       coalesce(oc.cancelled, 0)::int AS cancelled,
       coalesce(oc.lead_sum, 0)::float AS lead_sum,
       coalesce(oc.lead_n, 0)::int AS lead_n
FROM days
LEFT JOIN t ON t.day = days.day
LEFT JOIN it ON it.day = days.day
LEFT JOIN oc ON oc.day = days.day
ORDER BY days.day
"""


def daily_stats(db: Database, f: Filters) -> list[Row]:
    """Satu baris per hari kalender di rentang (hari tanpa transaksi = 0)."""
    return db.fetch(DAILY_SQL, f.params())


def sum_daily(rows: list[Row]) -> dict:
    revenue = sum(r["revenue"] for r in rows)
    transactions = sum(r["transactions"] for r in rows)
    lead_n = sum(r["lead_n"] for r in rows)
    return {
        "revenue": int(revenue),
        "transactions": transactions,
        "avg_transaction": round(revenue / transactions) if transactions else 0,
        "items": sum(r["items"] for r in rows),
        "created": sum(r["created"] for r in rows),
        "cancelled": sum(r["cancelled"] for r in rows),
        "active_days": sum(1 for r in rows if r["transactions"] > 0),
        "lead": (sum(r["lead_sum"] for r in rows) / lead_n) if lead_n else None,
    }


def _day_lead(r: Row) -> float | None:
    return r1(r["lead_sum"] / r["lead_n"]) if r["lead_n"] else None


# ---------------------------------------------------------------- /overview


def _kpi(key, label, value, previous, unit, better="up", sparkline=None) -> Kpi:
    ch = change(value, previous)
    if ch is None or abs(ch) < 1:
        status = "neutral"
    else:
        status = "good" if (ch > 0) == (better == "up") else "bad"
    return Kpi(
        key=key,
        label=label,
        value=value,
        previous=previous,
        change=ch,
        unit=unit,
        better=better,
        status=status,
        sparkline=sparkline,
    )


def overview(db: Database, f: Filters) -> Overview:
    cur_rows = daily_stats(db, f)
    prev_f = f.previous()
    prev_rows = daily_stats(db, prev_f)
    cur, prev = sum_daily(cur_rows), sum_daily(prev_rows)

    def avg_daily(t: dict) -> int | None:
        return round(t["revenue"] / t["active_days"]) if t["active_days"] else None

    def cancel_rate(t: dict) -> float | None:
        return pct(t["cancelled"], t["created"])

    kpis = [
        _kpi(
            "revenue",
            "Omzet",
            cur["revenue"],
            prev["revenue"],
            "rupiah",
            sparkline=[r["revenue"] for r in cur_rows],
        ),
        _kpi(
            "transactions",
            "Transaksi",
            cur["transactions"],
            prev["transactions"],
            "count",
            sparkline=[r["transactions"] for r in cur_rows],
        ),
        _kpi(
            "avgTransaction",
            "Rata-rata transaksi",
            cur["avg_transaction"] or None,
            prev["avg_transaction"] or None,
            "rupiah",
            sparkline=[
                round(r["revenue"] / r["transactions"]) if r["transactions"] else None
                for r in cur_rows
            ],
        ),
        _kpi(
            "itemsSold",
            "Porsi terjual",
            cur["items"],
            prev["items"],
            "count",
            sparkline=[r["items"] for r in cur_rows],
        ),
        _kpi(
            "avgDailyRevenue",
            "Omzet per hari buka",
            avg_daily(cur),
            avg_daily(prev),
            "rupiah",
        ),
        _kpi("activeDays", "Hari buka", cur["active_days"], prev["active_days"], "days"),
        _kpi(
            "cancelRate",
            "Pesanan batal",
            cancel_rate(cur),
            cancel_rate(prev),
            "percent",
            better="down",
            sparkline=[pct(r["cancelled"], r["created"]) for r in cur_rows],
        ),
        _kpi(
            "avgLeadTime",
            "Rata-rata waktu tunggu",
            r1(cur["lead"]),
            r1(prev["lead"]),
            "minutes",
            better="down",
            sparkline=[_day_lead(r) for r in cur_rows],
        ),
    ]
    p = prev_f.period
    return Overview(
        **header(f),
        previous_range=Range(from_=p.start, to=p.end, days=p.days),
        kpis=kpis,
    )


# ---------------------------------------------------------------- /today


def _day_totals(rows: list[Row]) -> DayTotals:
    t = sum_daily(rows)
    return DayTotals(
        revenue=t["revenue"],
        transactions=t["transactions"],
        avg_transaction=t["avg_transaction"],
        items_sold=t["items"],
        cancelled_orders=t["cancelled"],
        avg_lead_minutes=r1(t["lead"]),
    )


def today(db: Database, day: date | None) -> Today:
    d = day or today_wib()
    last_week = d - timedelta(days=7)
    f = Filters(period=Period(d, d))
    f_prev = Filters(period=Period(last_week, last_week))
    cur = _day_totals(daily_stats(db, f))
    prev = _day_totals(daily_stats(db, f_prev))

    hours = db.fetch(
        f"""WITH {TRX_CTE.replace("%(from)s", "%(lw)s")}
            SELECT hour, business_date, count(*)::int AS n, sum(amount)::bigint AS revenue
            FROM trx GROUP BY 1, 2""",
        {**f.params(), "lw": last_week},
    )
    by_hour: dict[int, dict] = {}
    for r in hours:
        slot = by_hour.setdefault(r["hour"], {"n": 0, "revenue": 0, "lw": 0})
        if r["business_date"] == d:
            slot["n"] += r["n"]
            slot["revenue"] += r["revenue"]
        elif r["business_date"] == last_week:
            slot["lw"] += r["n"]
    hourly = [
        TodayHour(
            hour=h,
            label=hour_label(h),
            transactions=by_hour.get(h, {}).get("n", 0),
            revenue=int(by_hour.get(h, {}).get("revenue", 0)),
            last_week_transactions=by_hour.get(h, {}).get("lw", 0),
        )
        for h in sorted(set(OPEN_HOURS) | set(by_hour))
    ]

    q = db.fetch_one(
        """SELECT
             count(*) FILTER (WHERE queued_at IS NULL AND cancelled_at IS NULL)::int
                 AS waiting_payment,
             count(*) FILTER (WHERE queued_at IS NOT NULL AND processing_at IS NULL
                              AND cancelled_at IS NULL)::int AS waiting,
             count(*) FILTER (WHERE processing_at IS NOT NULL AND ready_at IS NULL
                              AND cancelled_at IS NULL)::int AS processing,
             count(*) FILTER (WHERE ready_at IS NOT NULL AND completed_at IS NULL)::int AS ready,
             count(*) FILTER (WHERE completed_at IS NOT NULL)::int AS completed,
             count(*) FILTER (WHERE cancelled_at IS NOT NULL)::int AS cancelled,
             max(created_at) AS last_order_at
           FROM orders WHERE business_date = %(d)s""",
        {"d": d},
    )
    top = db.fetch(
        f"""WITH {TRX_CTE}
            SELECT i.menu_id::text, m.name AS menu_name, sum(i.quantity)::int AS quantity,
                   sum(i.subtotal)::bigint AS revenue
            FROM trx t JOIN order_items i ON i.order_id = t.order_id
            JOIN menus m ON m.menu_id = i.menu_id
            GROUP BY 1, 2 ORDER BY quantity DESC, revenue DESC, menu_name LIMIT 5""",
        f.params(),
    )
    weekday = d.isoweekday()
    return Today(
        date=d,
        weekday=weekday,
        weekday_label=WEEKDAYS[weekday],
        is_today=d == today_wib(),
        compare_date=last_week,
        totals=cur,
        last_week=prev,
        revenue_change=change(cur.revenue, prev.revenue),
        transactions_change=change(cur.transactions, prev.transactions),
        hourly=hourly,
        queue=QueueStatus(
            waiting_payment=q.get("waiting_payment") or 0,
            waiting=q.get("waiting") or 0,
            processing=q.get("processing") or 0,
            ready=q.get("ready") or 0,
            completed=q.get("completed") or 0,
            cancelled=q.get("cancelled") or 0,
        ),
        top_menus=[MenuMini(**r) for r in top],
        last_order_at=q.get("last_order_at"),
    )


# ---------------------------------------------------------------- /meta

DEFINITIONS = [
    Definition(
        term="Transaksi",
        meaning="Pesanan yang tidak dibatalkan dan punya pembayaran lunas yang tidak di-refund.",
    ),
    Definition(term="Omzet", meaning="Jumlah nominal pembayaran dari transaksi."),
    Definition(term="Rata-rata transaksi", meaning="Omzet dibagi jumlah transaksi."),
    Definition(term="Hari buka", meaning="Hari yang punya minimal satu transaksi."),
    Definition(
        term="Tanggal & jam",
        meaning="Tanggal bisnis WIB (business_date) dan jam WIB saat pesanan dibuat.",
    ),
    Definition(
        term="Waktu tunggu",
        meaning="Menit dari pesanan masuk antrean (queued_at) sampai siap (ready_at).",
    ),
    Definition(
        term="Pesanan batal",
        meaning="Persen pesanan yang dibuat di rentang ini dan kemudian dibatalkan.",
    ),
]


def meta(db: Database) -> Meta:
    dr = db.fetch_one(
        f"""SELECT min(o.business_date) AS from_, max(o.business_date) AS to
            FROM orders o JOIN payments p ON p.order_id = o.order_id AND {VALID_PAYMENT}
            WHERE o.cancelled_at IS NULL"""
    )
    default = resolve_period(db, None, None)
    categories = db.fetch(
        """SELECT c.name, c.sort_order,
                  count(m.menu_id) FILTER (WHERE m.deactivated_at IS NULL)::int AS menu_count
           FROM menu_categories c LEFT JOIN menus m ON m.category_id = c.category_id
           GROUP BY c.category_id ORDER BY c.sort_order, c.name"""
    )
    menus = db.fetch(
        """SELECT m.menu_id::text, m.name, c.name AS category, m.price,
                  m.deactivated_at IS NULL AS active
           FROM menus m JOIN menu_categories c ON c.category_id = m.category_id
           ORDER BY c.sort_order, m.name"""
    )
    tables = db.fetch(
        """SELECT table_code, seats, deactivated_at IS NULL AS active
           FROM dining_tables ORDER BY table_code"""
    )

    def codes(mapping: dict) -> list[CodeLabel]:
        return [CodeLabel(code=str(k), label=v) for k, v in mapping.items()]

    return Meta(
        data_range=DateRange(from_=dr["from_"], to=dr["to"]) if dr.get("from_") else None,
        default_range=Range(from_=default.start, to=default.end, days=default.days),
        sources=codes(SOURCES),
        types=codes(ORDER_TYPES),
        payment_methods=codes(PAYMENT_METHODS),
        weekdays=codes(WEEKDAYS),
        open_hours=OPEN_HOURS,
        categories=[CategoryInfo(**r) for r in categories],
        menus=[MenuInfo(**r) for r in menus],
        tables=[TableInfo(**r) for r in tables],
        definitions=DEFINITIONS,
        generated_at=datetime.now(UTC),
    )
