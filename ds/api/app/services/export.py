"""Ekspor CSV untuk dibuka di Excel / Google Sheets. Header kolom Bahasa Indonesia."""

import csv
import io

from ..db import Database
from ..filters import Filters
from ..labels import ORDER_TYPES, PAYMENT_METHODS, SOURCES, WEEKDAYS
from ..sql import TRX_CTE
from .basket import peak_hours
from .menus import menu_report
from .summary import daily_stats

REPORTS = {
    "daily": "Rekap harian",
    "menus": "Penjualan per menu",
    "hourly": "Transaksi per jam",
    "transactions": "Daftar transaksi",
}


def _daily(db: Database, f: Filters) -> list[list]:
    out = [["tanggal", "hari", "transaksi", "omzet", "rata_rata_transaksi", "porsi", "batal"]]
    for r in daily_stats(db, f):
        n = r["transactions"]
        out.append(
            [
                r["day"].isoformat(),
                WEEKDAYS[r["day"].isoweekday()],
                n,
                r["revenue"],
                round(r["revenue"] / n) if n else 0,
                r["items"],
                r["cancelled"],
            ]
        )
    return out


def _menus(db: Database, f: Filters) -> list[list]:
    out = [["peringkat", "menu", "kategori", "harga", "porsi", "omzet", "persen_omzet"]]
    for m in menu_report(db, f, "revenue", None).items:
        out.append(
            [m.rank, m.menu_name, m.category, m.price, m.quantity, m.revenue, m.revenue_share]
        )
    return out


def _hourly(db: Database, f: Filters) -> list[list]:
    out = [["jam", "transaksi", "omzet", "persen_transaksi", "rata_rata_per_hari"]]
    for h in peak_hours(db, f).by_hour:
        out.append([h.label, h.transactions, h.revenue, h.share, h.avg_per_day])
    return out


def _transactions(db: Database, f: Filters) -> list[list]:
    rows = db.fetch(
        f"""WITH {TRX_CTE}
            SELECT t.business_date,
                   to_char(t.created_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI') AS jam,
                   t.queue_number, t.customer_name, t.order_source, t.order_type, t.method,
                   t.amount,
                   string_agg(i.quantity || 'x ' || m.name, '; ' ORDER BY m.name) AS items
            FROM trx t
            JOIN order_items i ON i.order_id = t.order_id
            JOIN menus m ON m.menu_id = i.menu_id
            GROUP BY t.order_id, t.business_date, t.created_at, t.queue_number, t.customer_name,
                     t.order_source, t.order_type, t.method, t.amount
            ORDER BY t.created_at""",
        f.params(),
    )
    out = [
        ["tanggal", "jam", "no_antrean", "nama", "kanal", "jenis", "metode_bayar", "total", "item"]
    ]
    for r in rows:
        out.append(
            [
                r["business_date"].isoformat(),
                r["jam"],
                r["queue_number"],
                r["customer_name"],
                SOURCES.get(r["order_source"], r["order_source"]),
                ORDER_TYPES.get(r["order_type"], r["order_type"]),
                PAYMENT_METHODS.get(r["method"], r["method"]),
                r["amount"],
                r["items"],
            ]
        )
    return out


BUILDERS = {"daily": _daily, "menus": _menus, "hourly": _hourly, "transactions": _transactions}


def export_csv(db: Database, f: Filters, report: str, delimiter: str) -> str:
    buf = io.StringIO()
    # BOM supaya Excel membaca UTF-8 dengan benar.
    buf.write("﻿")
    writer = csv.writer(buf, delimiter=";" if delimiter == "semicolon" else ",")
    writer.writerows(BUILDERS[report](db, f))
    return buf.getvalue()
