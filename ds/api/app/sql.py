"""Potongan SQL yang dipakai bersama.

Definisi angka (sama dengan view `v_daily_sales`):
- Transaksi sah = pesanan tidak dibatalkan DAN punya pembayaran lunas sah
  (`paid_at` terisi, `refund_required_at` kosong). Maks 1 per pesanan (uq_payments_one_paid),
  jadi JOIN tidak menggandakan baris.
- Omzet = jumlah `payments.amount` transaksi sah (= `orders.total_amount`, dicek di seed SQL).
- Tanggal = `orders.business_date`; jam = jam WIB dari `orders.created_at`.

Parameter: `%(from)s`, `%(to)s`, `%(sources)s` (text[] atau NULL), `%(types)s` (text[] atau NULL).
Tanda persen literal di SQL harus ditulis `%%`.
"""

from datetime import date
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from .db import Database

# Filter pesanan (semua status) berdasarkan rentang + kanal + jenis.
ORDER_FILTER = """
    o.business_date BETWEEN %(from)s AND %(to)s
    AND (%(sources)s::text[] IS NULL OR o.order_source = ANY(%(sources)s::text[]))
    AND (%(types)s::text[] IS NULL OR o.order_type = ANY(%(types)s::text[]))
"""

VALID_PAYMENT = "p.paid_at IS NOT NULL AND p.refund_required_at IS NULL"

# CTE `trx`: satu baris per transaksi sah.
TRX_CTE = f"""
trx AS (
    SELECT o.order_id, o.business_date, o.created_at, o.queue_number, o.customer_name,
           o.customer_wa, o.guest_token, o.table_id, o.order_source, o.order_type,
           p.amount, p.method, p.paid_at,
           extract(hour FROM o.created_at AT TIME ZONE 'Asia/Jakarta')::int AS hour,
           extract(isodow FROM o.business_date)::int AS weekday
    FROM orders o
    JOIN payments p ON p.order_id = o.order_id AND {VALID_PAYMENT}
    WHERE o.cancelled_at IS NULL AND {ORDER_FILTER}
)"""

# CTE `items`: item dari transaksi sah, lengkap dengan menu & kategori.
ITEMS_CTE = """
items AS (
    SELECT t.order_id, t.business_date, t.hour, t.weekday, t.order_source,
           i.menu_id, m.name AS menu_name, c.name AS category, c.sort_order,
           i.quantity, i.subtotal
    FROM trx t
    JOIN order_items i ON i.order_id = t.order_id
    JOIN menus m ON m.menu_id = i.menu_id
    JOIN menu_categories c ON c.category_id = m.category_id
)"""


def last_data_date(db: "Database") -> date | None:
    row = db.fetch_one(
        f"""SELECT max(o.business_date) AS d FROM orders o
            JOIN payments p ON p.order_id = o.order_id AND {VALID_PAYMENT}
            WHERE o.cancelled_at IS NULL"""
    )
    return row.get("d")
