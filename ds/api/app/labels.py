"""Kode domain dari skema SQL beserta label Bahasa Indonesia untuk ditampilkan ke penjual.

Nilai kode harus sama dengan CHECK constraint di sql/schema.sql.
"""

from datetime import date
from typing import Literal, get_args

Source = Literal["cashier", "whatsapp", "qr_table"]
OrderType = Literal["dine_in", "takeaway", "gojek_pickup"]
PaymentMethod = Literal["cash", "qris_manual", "gateway"]

SOURCES: dict[str, str] = {"cashier": "Kasir", "whatsapp": "WhatsApp", "qr_table": "QR Meja"}
ORDER_TYPES: dict[str, str] = {
    "dine_in": "Makan di tempat",
    "takeaway": "Bungkus",
    "gojek_pickup": "Pickup Gojek",
}
PAYMENT_METHODS: dict[str, str] = {
    "cash": "Tunai",
    "qris_manual": "QRIS (manual)",
    "gateway": "Payment gateway",
}
PAYMENT_ISSUES: dict[str, str] = {
    "refund_required": "Perlu refund",
    "amount_mismatch": "Nominal tidak cocok",
    "invalid_signature": "Signature tidak valid",
    "unknown_payment": "Pembayaran tidak dikenal",
}
WEEKDAYS: dict[int, str] = {
    1: "Senin",
    2: "Selasa",
    3: "Rabu",
    4: "Kamis",
    5: "Jumat",
    6: "Sabtu",
    7: "Minggu",
}
MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]

# Jam buka 18.00–23.59 WIB: jam ini selalu muncul di grafik walau kosong.
OPEN_HOURS = list(range(18, 24))
TIMEZONE = "Asia/Jakarta"

assert set(SOURCES) == set(get_args(Source))
assert set(ORDER_TYPES) == set(get_args(OrderType))
assert set(PAYMENT_METHODS) == set(get_args(PaymentMethod))


def hour_label(hour: int) -> str:
    return f"{hour:02d}.00–{hour:02d}.59"


def date_label(d: date) -> str:
    return f"{d.day} {MONTHS[d.month - 1]}"


def month_label(d: date) -> str:
    return f"{MONTHS[d.month - 1]} {d.year}"


def rupiah(value: float) -> str:
    """`1805000` -> `Rp1.805.000` (untuk kalimat insight)."""
    return "Rp" + f"{round(value):,}".replace(",", ".")


def percent(value: float, digits: int = 0) -> str:
    """`35.24` -> `35%`, dengan koma desimal gaya Indonesia bila digits > 0."""
    return f"{value:.{digits}f}".replace(".", ",") + "%"


def number(value: float, digits: int = 1) -> str:
    return f"{value:.{digits}f}".replace(".", ",")


def mask_phone(phone: str) -> str:
    """`6281234567890` -> `62812****890`. Nomor asli tidak pernah dikirim ke klien."""
    if len(phone) <= 8:
        return phone[:2] + "****"
    return phone[:5] + "****" + phone[-3:]


def mask_device(token: str) -> str:
    return f"Perangkat {token.replace('-', '')[:4]}"
