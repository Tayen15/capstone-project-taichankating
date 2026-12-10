"""Performa menu, detail satu menu, matriks menu, dan pasangan menu yang sering dibeli bersama."""

from ..db import Database, Row
from ..errors import AppError
from ..filters import Filters
from ..labels import OPEN_HOURS, SOURCES, WEEKDAYS, date_label, hour_label, percent
from ..schemas import (
    CategorySales,
    DayQuantity,
    GroupQuantity,
    HourQuantity,
    MatrixCategory,
    MatrixItem,
    MenuDetail,
    MenuMatrix,
    MenuPair,
    MenuPairs,
    MenuPerformance,
    MenuReport,
    MenuTotals,
    PairMenu,
    QuadrantInfo,
    WeekdayQuantity,
)
from ..sql import ITEMS_CTE, TRX_CTE
from ..stats import change, header, pct

MENU_SQL = f"""
WITH {TRX_CTE}, {ITEMS_CTE},
agg AS (
    SELECT menu_id, sum(quantity)::int AS quantity, sum(subtotal)::bigint AS revenue,
           count(DISTINCT order_id)::int AS orders
    FROM items GROUP BY 1
)
SELECT m.menu_id::text, m.name AS menu_name, c.name AS category, c.sort_order, m.price,
       m.deactivated_at IS NULL AS active,
       coalesce(a.quantity, 0) AS quantity, coalesce(a.revenue, 0) AS revenue,
       coalesce(a.orders, 0) AS orders,
       (SELECT count(*) FROM trx)::int AS total_trx,
       (SELECT count(DISTINCT business_date) FROM trx)::int AS active_days
FROM menus m
JOIN menu_categories c ON c.category_id = m.category_id
LEFT JOIN agg a ON a.menu_id = m.menu_id
"""


def _menu_rows(db: Database, f: Filters) -> list[Row]:
    return db.fetch(MENU_SQL, f.params())


def _performance(db: Database, f: Filters) -> tuple[list[MenuPerformance], dict]:
    cur = _menu_rows(db, f)
    prev = {r["menu_id"]: r for r in _menu_rows(db, f.previous())}
    total_rev = sum(r["revenue"] for r in cur)
    total_qty = sum(r["quantity"] for r in cur)
    total_trx = cur[0]["total_trx"] if cur else 0
    active_days = cur[0]["active_days"] if cur else 0

    items = []
    for r in cur:
        if not r["active"] and r["quantity"] == 0:
            continue  # menu lama yang tidak laku di periode ini tidak perlu tampil
        p = prev.get(r["menu_id"], {"quantity": 0, "revenue": 0})
        items.append(
            MenuPerformance(
                rank=0,
                menu_id=r["menu_id"],
                menu_name=r["menu_name"],
                category=r["category"],
                price=r["price"],
                active=r["active"],
                quantity=r["quantity"],
                revenue=int(r["revenue"]),
                revenue_share=pct(r["revenue"], total_rev),
                quantity_share=pct(r["quantity"], total_qty),
                order_share=pct(r["orders"], total_trx),
                avg_per_day=round(r["quantity"] / active_days, 1) if active_days else 0.0,
                previous_quantity=p["quantity"],
                previous_revenue=int(p["revenue"]),
                quantity_change=change(r["quantity"], p["quantity"]),
                revenue_change=change(r["revenue"], p["revenue"]),
            )
        )
    ctx = {
        "total_rev": total_rev,
        "total_qty": total_qty,
        "total_trx": total_trx,
        "rows": cur,
    }
    return items, ctx


SORT_KEYS = {
    "revenue": lambda m: (-m.revenue, -m.quantity, m.menu_name),
    "quantity": lambda m: (-m.quantity, -m.revenue, m.menu_name),
    "growth": lambda m: (
        m.revenue_change is None,
        -(m.revenue_change or 0),
        -m.revenue,
        m.menu_name,
    ),
}


def menu_report(db: Database, f: Filters, sort: str, category: str | None) -> MenuReport:
    items, ctx = _performance(db, f)
    by_cat: dict[str, dict] = {}
    for r in ctx["rows"]:
        c = by_cat.setdefault(r["category"], {"quantity": 0, "revenue": 0, "sort": r["sort_order"]})
        c["quantity"] += r["quantity"]
        c["revenue"] += r["revenue"]

    # Peringkat dihitung dari semua menu (urut omzet), sebelum disaring kategori.
    for rank, m in enumerate(sorted(items, key=SORT_KEYS["revenue"]), start=1):
        m.rank = rank
    if category:
        items = [m for m in items if m.category.lower() == category.lower()]
    items.sort(key=SORT_KEYS[sort])

    return MenuReport(
        **header(f),
        sort=sort,
        totals=MenuTotals(
            quantity=ctx["total_qty"], revenue=int(ctx["total_rev"]), transactions=ctx["total_trx"]
        ),
        items=items,
        by_category=[
            CategorySales(
                category=name,
                quantity=c["quantity"],
                revenue=int(c["revenue"]),
                revenue_share=pct(c["revenue"], ctx["total_rev"]),
            )
            for name, c in sorted(by_cat.items(), key=lambda kv: (kv[1]["sort"], kv[0]))
        ],
    )


# ---------------------------------------------------------------- pasangan menu

PAIRS_SQL = f"""
WITH {TRX_CTE},
om AS (
    SELECT DISTINCT t.order_id, i.menu_id
    FROM trx t JOIN order_items i ON i.order_id = t.order_id
),
cnt AS (SELECT menu_id, count(*)::int AS n FROM om GROUP BY 1),
pr AS (
    SELECT a.menu_id AS a, b.menu_id AS b, count(*)::int AS n
    FROM om a JOIN om b ON a.order_id = b.order_id AND a.menu_id < b.menu_id
    GROUP BY 1, 2
)
SELECT pr.a::text AS a_id, ma.name AS a_name, ca.name AS a_cat, cnt_a.n AS a_n,
       pr.b::text AS b_id, mb.name AS b_name, cb.name AS b_cat, cnt_b.n AS b_n,
       pr.n, (SELECT count(*) FROM trx)::int AS total
FROM pr
JOIN cnt cnt_a ON cnt_a.menu_id = pr.a
JOIN cnt cnt_b ON cnt_b.menu_id = pr.b
JOIN menus ma ON ma.menu_id = pr.a JOIN menu_categories ca ON ca.category_id = ma.category_id
JOIN menus mb ON mb.menu_id = pr.b JOIN menu_categories cb ON cb.category_id = mb.category_id
WHERE (%(menu)s::uuid IS NULL OR pr.a = %(menu)s::uuid OR pr.b = %(menu)s::uuid)
"""


def _pairs(
    db: Database, f: Filters, *, menu_id: str | None, min_support: float, sort: str, limit: int
) -> tuple[list[MenuPair], int]:
    rows = db.fetch(PAIRS_SQL, f.params(menu=menu_id))
    total = rows[0]["total"] if rows else _count_trx(db, f)
    pairs = []
    for r in rows:
        a = PairMenu(
            menu_id=r["a_id"], menu_name=r["a_name"], category=r["a_cat"], transactions=r["a_n"]
        )
        b = PairMenu(
            menu_id=r["b_id"], menu_name=r["b_name"], category=r["b_cat"], transactions=r["b_n"]
        )
        if menu_id and b.menu_id == menu_id:
            a, b = b, a  # menu yang diminta selalu di posisi A
        support = r["n"] / total * 100
        if support < min_support:
            continue
        conf_ab = r["n"] / a.transactions * 100
        conf_ba = r["n"] / b.transactions * 100
        lift = r["n"] * total / (a.transactions * b.transactions)
        src, dst, conf = (a, b, conf_ab) if conf_ab >= conf_ba or menu_id else (b, a, conf_ba)
        pairs.append(
            MenuPair(
                menu_a=a,
                menu_b=b,
                transactions=r["n"],
                support=round(support, 1),
                confidence_a_to_b=round(conf_ab, 1),
                confidence_b_to_a=round(conf_ba, 1),
                lift=round(lift, 2),
                message=f"{percent(conf)} pembeli {src.menu_name} juga membeli {dst.menu_name}",
            )
        )
    if sort == "lift":
        pairs.sort(key=lambda p: (-p.lift, -p.transactions, p.menu_a.menu_name))
    else:
        pairs.sort(key=lambda p: (-p.transactions, -p.lift, p.menu_a.menu_name))
    return pairs[:limit], total


def _count_trx(db: Database, f: Filters) -> int:
    return db.fetch_one(f"WITH {TRX_CTE} SELECT count(*)::int AS n FROM trx", f.params())["n"]


def menu_pairs(
    db: Database, f: Filters, *, menu_id: str | None, min_support: float, sort: str, limit: int
) -> MenuPairs:
    if menu_id:
        _menu_exists(db, menu_id)
    items, total = _pairs(db, f, menu_id=menu_id, min_support=min_support, sort=sort, limit=limit)
    return MenuPairs(
        **header(f), total_transactions=total, min_support=min_support, sort=sort, items=items
    )


# ---------------------------------------------------------------- detail menu


def _menu_exists(db: Database, menu_id: str) -> None:
    if not db.fetch("SELECT 1 FROM menus WHERE menu_id = %(id)s::uuid", {"id": menu_id}):
        raise AppError(404, "MENU_NOT_FOUND", "Menu tidak ditemukan")


def menu_detail(db: Database, f: Filters, menu_id: str) -> MenuDetail:
    _menu_exists(db, menu_id)
    items, _ = _performance(db, f)
    for rank, m in enumerate(sorted(items, key=SORT_KEYS["revenue"]), start=1):
        m.rank = rank
    menu = next((m for m in items if m.menu_id == menu_id), None)
    if menu is None:  # menu nonaktif tanpa penjualan
        raise AppError(404, "MENU_NOT_FOUND", "Menu tidak ditemukan atau tidak aktif")

    rows = db.fetch(
        f"""WITH days AS (
                SELECT d::date AS day
                FROM generate_series(%(from)s::date, %(to)s::date, interval '1 day') d
            ), {TRX_CTE}, {ITEMS_CTE},
            mine AS (SELECT * FROM items WHERE menu_id = %(menu)s::uuid)
            SELECT 'day' AS dim, days.day::text AS k, coalesce(sum(mine.quantity), 0)::int AS qty,
                   coalesce(sum(mine.subtotal), 0)::bigint AS revenue
            FROM days LEFT JOIN mine ON mine.business_date = days.day GROUP BY days.day
            UNION ALL
            SELECT 'hour', hour::text, sum(quantity)::int, sum(subtotal)::bigint
            FROM mine GROUP BY hour
            UNION ALL
            SELECT 'weekday', weekday::text, sum(quantity)::int, sum(subtotal)::bigint
            FROM mine GROUP BY weekday
            UNION ALL
            SELECT 'source', order_source, sum(quantity)::int, sum(subtotal)::bigint
            FROM mine GROUP BY order_source""",
        f.params(menu=menu_id),
    )
    dims: dict[str, dict[str, Row]] = {}
    for r in rows:
        dims.setdefault(r["dim"], {})[r["k"]] = r

    daily = [
        DayQuantity(
            date=d,
            label=date_label(d),
            quantity=dims.get("day", {}).get(d.isoformat(), {}).get("qty", 0),
            revenue=int(dims.get("day", {}).get(d.isoformat(), {}).get("revenue", 0)),
        )
        for d in f.period.dates()
    ]
    hours = sorted(set(OPEN_HOURS) | {int(h) for h in dims.get("hour", {})})
    by_hour = [
        HourQuantity(
            hour=h, label=hour_label(h), quantity=dims.get("hour", {}).get(str(h), {}).get("qty", 0)
        )
        for h in hours
    ]
    by_weekday = [
        WeekdayQuantity(
            weekday=wd, label=label, quantity=dims.get("weekday", {}).get(str(wd), {}).get("qty", 0)
        )
        for wd, label in WEEKDAYS.items()
    ]
    total_qty = menu.quantity
    by_source = [
        GroupQuantity(
            code=code,
            label=label,
            quantity=dims.get("source", {}).get(code, {}).get("qty", 0),
            share=pct(dims.get("source", {}).get(code, {}).get("qty", 0), total_qty),
        )
        for code, label in SOURCES.items()
    ]
    pairs, _ = _pairs(db, f, menu_id=menu_id, min_support=0, sort="count", limit=5)
    return MenuDetail(
        **header(f),
        menu=menu,
        daily=daily,
        by_hour=by_hour,
        by_weekday=by_weekday,
        by_source=by_source,
        pairs=pairs,
    )


# ---------------------------------------------------------------- matriks menu

QUADRANTS = {
    "star": (
        "Andalan",
        "Laku dan omzet per porsinya tinggi di kategorinya.",
        "Pertahankan rasa & porsi, taruh paling atas di menu dan promosi.",
    ),
    "plowhorse": (
        "Laris",
        "Sering dipesan tapi omzet per porsinya rendah di kategorinya.",
        "Coba jual sebagai paket atau tawarkan tambahan (minuman/mozzarella) "
        "untuk menaikkan nilai transaksi.",
    ),
    "puzzle": (
        "Potensial",
        "Omzet per porsi tinggi tapi jarang dipesan.",
        "Kenalkan lebih sering: rekomendasi kasir, foto di menu, atau promo coba.",
    ),
    "dog": (
        "Evaluasi",
        "Jarang dipesan dan omzet per porsinya rendah.",
        "Pertimbangkan ubah resep/harga, gabungkan ke paket, atau ganti menu.",
    ),
}

MATRIX_METHOD = (
    "Dihitung per kategori. Populer = persen porsi menu di kategorinya >= 70% x (1 / jumlah "
    "menu di kategori). Bernilai tinggi = omzet per porsi >= rata-rata omzet per porsi di "
    "kategorinya. Belum ada data modal bahan, jadi harga jual dipakai sebagai pengganti margin."
)


def menu_matrix(db: Database, f: Filters) -> MenuMatrix:
    items, _ = _performance(db, f)
    groups: dict[str, list[MenuPerformance]] = {}
    for m in items:
        groups.setdefault(m.category, []).append(m)

    categories, out = [], []
    for cat, menus in groups.items():
        qty = sum(m.quantity for m in menus)
        rev = sum(m.revenue for m in menus)
        pop_threshold = 0.7 / len(menus) * 100
        unit_threshold = round(rev / qty) if qty else 0
        categories.append(
            MatrixCategory(
                category=cat,
                menu_count=len(menus),
                popularity_threshold=round(pop_threshold, 1),
                unit_revenue_threshold=unit_threshold,
            )
        )
        for m in menus:
            share = m.quantity / qty * 100 if qty else 0.0
            unit = round(m.revenue / m.quantity) if m.quantity else m.price
            popular, valuable = share >= pop_threshold, unit >= unit_threshold
            code = (
                "star"
                if popular and valuable
                else "plowhorse"
                if popular
                else "puzzle"
                if valuable
                else "dog"
            )
            label, _, advice = QUADRANTS[code]
            out.append(
                MatrixItem(
                    menu_id=m.menu_id,
                    menu_name=m.menu_name,
                    category=cat,
                    quantity=m.quantity,
                    revenue=m.revenue,
                    popularity_share=round(share, 1),
                    unit_revenue=unit,
                    quadrant=code,  # type: ignore[arg-type]
                    quadrant_label=label,
                    recommendation=advice,
                )
            )
    order = {"star": 0, "plowhorse": 1, "puzzle": 2, "dog": 3}
    out.sort(key=lambda i: (order[i.quadrant], -i.revenue))
    return MenuMatrix(
        **header(f),
        method=MATRIX_METHOD,
        quadrants=[
            QuadrantInfo(code=c, label=v[0], description=v[1])  # type: ignore[arg-type]
            for c, v in QUADRANTS.items()
        ],
        categories=categories,
        items=out,
    )
