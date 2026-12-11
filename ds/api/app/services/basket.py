"""Isi keranjang (apa saja yang dibeli per transaksi) dan jam/hari ramai."""

from ..db import Database
from ..filters import Filters
from ..labels import OPEN_HOURS, WEEKDAYS, hour_label
from ..schemas import Basket, Bucket, CategoryAttach, HeatCell, HourStat, PeakHours, WeekdayStat
from ..sql import ITEMS_CTE, TRX_CTE
from ..stats import header, pct, quantile

VALUE_BUCKETS = [
    ("< Rp25rb", 0, 25_000),
    ("Rp25–50rb", 25_000, 50_000),
    ("Rp50–75rb", 50_000, 75_000),
    ("Rp75–100rb", 75_000, 100_000),
    ("Rp100–150rb", 100_000, 150_000),
    (">= Rp150rb", 150_000, None),
]
SIZE_BUCKETS = [
    ("1 porsi", 1, 2),
    ("2 porsi", 2, 3),
    ("3 porsi", 3, 4),
    ("4 porsi", 4, 5),
    ("5 porsi", 5, 6),
    (">= 6 porsi", 6, None),
]


def _buckets(values: list[int], spec: list[tuple]) -> list[Bucket]:
    total = len(values)
    out = []
    for label, lo, hi in spec:
        n = sum(1 for v in values if v >= lo and (hi is None or v < hi))
        out.append(
            Bucket(
                label=label,
                min=lo,
                max=None if hi is None else hi - 1,
                transactions=n,
                share=pct(n, total),
            )
        )
    return out


def basket(db: Database, f: Filters) -> Basket:
    per = db.fetch(
        f"""WITH {TRX_CTE}, {ITEMS_CTE}
            SELECT order_id, max(t_amount) AS amount, sum(quantity)::int AS qty,
                   count(DISTINCT menu_id)::int AS lines, count(DISTINCT category)::int AS cats
            FROM (SELECT items.*, trx.amount AS t_amount FROM items
                  JOIN trx ON trx.order_id = items.order_id) x
            GROUP BY order_id""",
        f.params(),
    )
    cats = db.fetch(
        f"""WITH {TRX_CTE}, {ITEMS_CTE},
            per AS (SELECT order_id, category, sum(quantity) AS q FROM items GROUP BY 1, 2)
            SELECT c.name AS category, c.sort_order,
                   count(per.order_id)::int AS orders, coalesce(sum(per.q), 0)::int AS qty
            FROM menu_categories c LEFT JOIN per ON per.category = c.name
            GROUP BY c.name, c.sort_order ORDER BY c.sort_order, c.name""",
        f.params(),
    )
    n = len(per)
    amounts = [int(r["amount"]) for r in per]
    qtys = [r["qty"] for r in per]
    revenue = sum(amounts)
    return Basket(
        **header(f),
        transactions=n,
        avg_items=round(sum(qtys) / n, 2) if n else None,
        avg_lines=round(sum(r["lines"] for r in per) / n, 2) if n else None,
        avg_transaction=round(revenue / n) if n else 0,
        median_transaction=round(quantile(amounts, 0.5) or 0),
        p90_transaction=round(quantile(amounts, 0.9) or 0),
        single_category_share=pct(sum(1 for r in per if r["cats"] == 1), n),
        by_category=[
            CategoryAttach(
                category=c["category"],
                transactions=c["orders"],
                attach_rate=pct(c["orders"], n),
                avg_quantity=round(c["qty"] / n, 2) if n else 0.0,
                avg_quantity_when_present=round(c["qty"] / c["orders"], 2) if c["orders"] else None,
            )
            for c in cats
        ],
        value_distribution=_buckets(amounts, VALUE_BUCKETS),
        size_distribution=_buckets(qtys, SIZE_BUCKETS),
    )


# ---------------------------------------------------------------- /peak-hours


def peak_hours(db: Database, f: Filters) -> PeakHours:
    rows = db.fetch(
        f"""WITH {TRX_CTE}
            SELECT weekday, hour, count(*)::int AS n, sum(amount)::bigint AS revenue
            FROM trx GROUP BY 1, 2""",
        f.params(),
    )
    days = db.fetch(
        f"""WITH {TRX_CTE}
            SELECT extract(isodow FROM d)::int AS weekday, count(*)::int AS n
            FROM (SELECT DISTINCT business_date AS d FROM trx) s GROUP BY 1""",
        f.params(),
    )
    days_by_wd = {r["weekday"]: r["n"] for r in days}
    active_days = sum(days_by_wd.values())
    total = sum(r["n"] for r in rows)

    hours = sorted(set(OPEN_HOURS) | {r["hour"] for r in rows})
    by_hour = []
    for h in hours:
        n = sum(r["n"] for r in rows if r["hour"] == h)
        rev = sum(r["revenue"] for r in rows if r["hour"] == h)
        by_hour.append(
            HourStat(
                hour=h,
                label=hour_label(h),
                transactions=n,
                revenue=int(rev),
                share=pct(n, total),
                avg_per_day=round(n / active_days, 1) if active_days else 0.0,
            )
        )

    by_weekday = []
    for wd, label in WEEKDAYS.items():
        n = sum(r["n"] for r in rows if r["weekday"] == wd)
        rev = sum(r["revenue"] for r in rows if r["weekday"] == wd)
        d = days_by_wd.get(wd, 0)
        by_weekday.append(
            WeekdayStat(
                weekday=wd,
                label=label,
                active_days=d,
                transactions=n,
                revenue=int(rev),
                avg_transactions_per_day=round(n / d, 1) if d else None,
                avg_revenue_per_day=round(rev / d) if d else None,
            )
        )

    heatmap = []
    for wd in WEEKDAYS:
        d = days_by_wd.get(wd, 0)
        for h in hours:
            n = sum(r["n"] for r in rows if r["weekday"] == wd and r["hour"] == h)
            heatmap.append(
                HeatCell(
                    weekday=wd, hour=h, transactions=n, avg_per_day=round(n / d, 1) if d else None
                )
            )

    busiest_hour = max(by_hour, key=lambda x: x.transactions) if total else None
    with_days = [w for w in by_weekday if w.avg_revenue_per_day is not None]
    busiest_wd = max(with_days, key=lambda w: w.avg_revenue_per_day or 0) if with_days else None
    return PeakHours(
        **header(f),
        active_days=active_days,
        by_hour=by_hour,
        by_weekday=by_weekday,
        heatmap=heatmap,
        busiest_hour=busiest_hour,
        busiest_weekday=busiest_wd,
    )
