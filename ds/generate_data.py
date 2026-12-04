"""Generator data pesanan sintetis Taichan Kating (A26-CS110).

Sesuai saran advisor, MVP memakai data sintetis. Semua transaksi di sini dibuat
oleh skrip ini (tidak ada data pihak lain). Yang diambil dari sumber nyata hanya:
menu, harga, jam buka, dan tanggal soft opening (Instagram @taichankating), serta
jenis kanal penjualan (wawancara PIC UMKM). Pola lain adalah asumsi tim di bagian
ASUMSI dan bisa diubah; daftar lengkap ada di data/DATA_DICTIONARY.md.

Struktur tabel mengikuti ERD back-end (Menus, Orders, Order_detail, Payments) dan
dipakai langsung oleh `bun run db:seed` di apps/api.

Jalankan: python generate_data.py  -> menulis CSV ke folder data/
Setelah itu jalankan ulang notebook agar folder output/ ikut diperbarui.
"""

from pathlib import Path

import numpy as np
import pandas as pd

SEED = 2026
OUT_DIR = Path(__file__).parent / "data"

# Menu asli dari Instagram @taichankating (harga dalam rupiah).
MENU = [
    # menu_id, menu_name, category, price, bobot_popularitas (ASUMSI)
    ("M01", "Taichan Original", "sate", 20000, 0.30),
    ("M02", "Taichan Kulit", "sate", 20000, 0.14),
    ("M03", "Taichan Mix", "sate", 20000, 0.16),
    ("M04", "Taichan Crispy", "sate", 23000, 0.26),
    ("M05", "Taichan Telur Gulung", "sate", 23000, 0.14),
    ("M06", "Air Mineral", "minuman", 4000, 0.30),
    ("M07", "Teh Manis/Tawar", "minuman", 5000, 0.35),
    ("M08", "Cappucino", "minuman", 7000, 0.12),
    ("M09", "Jeruk", "minuman", 7000, 0.23),
    ("M10", "Nasi", "pelengkap", 4000, 0.55),
    ("M11", "Lontong", "pelengkap", 4000, 0.30),
    ("M12", "Mie", "pelengkap", 4000, 0.15),
    ("M13", "Extra Mozzarella", "add_on", 3000, 1.0),
]

# ---------------------------------------------------------------- ASUMSI
START_DATE = "2026-10-05"  # soft opening (Instagram)
END_DATE = "2026-11-30"
BASE_ORDERS_PER_DAY = 32
WEEKEND_FACTOR = 1.35  # Jumat-Minggu lebih ramai
SOFT_OPENING_FACTOR = 0.6  # minggu pertama masih sepi
WEEKLY_GROWTH = 0.03  # pelanggan bertambah ±3% per minggu setelah soft opening
VIRAL_DAYS = ("2026-10-24", "2026-10-26")  # contoh lonjakan saat konten viral
VIRAL_FACTOR = 1.8
VIRAL_MENU, VIRAL_MENU_BOOST = "M04", 2.2  # menu yang viral makin sering dipesan
HOUR_WEIGHTS = {
    18: 0.10,
    19: 0.24,
    20: 0.26,
    21: 0.20,
    22: 0.13,
    23: 0.07,
}  # buka 18.00-23.59
SATE_PER_ORDER = {1: 0.62, 2: 0.30, 3: 0.08}
CHANNEL = {  # (order_source, order_type): peluang, dari wawancara PIC
    ("kasir", "makan_di_tempat"): 0.55,
    ("kasir", "bungkus"): 0.15,
    ("whatsapp", "makan_di_tempat"): 0.10,
    ("whatsapp", "pickup_gojek"): 0.20,
}
PAYMENT = {"tunai": 0.6, "qris": 0.4}
CANCEL_RATE = 0.03
DRINK_RATE = 0.65  # per porsi sate, peluang menambah satu minuman
SIDE_RATE = 0.55  # per porsi sate, peluang menambah satu pelengkap
MOZZA_RATE = 0.15  # peluang menambah mozzarella kalau pesan sate Rp23.000

# Masalah kualitas data yang sengaja dimasukkan supaya tahap assessing dan
# cleaning di notebook punya bahan (meniru kesalahan input manual).
INJECT_ISSUES = True
DUPLICATE_RATE = 0.006  # pesanan tercatat dua kali
MISSING_NAME_RATE = 0.04  # nama pembeli kosong
MESSY_SOURCE_RATE = 0.05  # penulisan kanal tidak seragam (Kasir, WA)
# ------------------------------------------------------------------------


def pick(rng: np.random.Generator, options: dict):
    keys = list(options)
    weights = np.array(list(options.values()), dtype=float)
    return keys[rng.choice(len(keys), p=weights / weights.sum())]


def is_viral(day: pd.Timestamp) -> bool:
    return VIRAL_DAYS[0] <= day.strftime("%Y-%m-%d") <= VIRAL_DAYS[1]


def daily_order_count(rng: np.random.Generator, day: pd.Timestamp) -> int:
    start = pd.Timestamp(START_DATE)
    lam = BASE_ORDERS_PER_DAY * (1 + WEEKLY_GROWTH) ** ((day - start).days // 7)
    if day.day_of_week >= 4:
        lam *= WEEKEND_FACTOR
    if is_viral(day):
        lam *= VIRAL_FACTOR
    if day < start + pd.Timedelta(days=7):
        lam *= SOFT_OPENING_FACTOR
    return int(rng.poisson(lam))


def build_items(
    rng: np.random.Generator, menu: pd.DataFrame, viral: bool
) -> dict[str, int]:
    sate = menu[menu.category == "sate"]
    weights = sate.weight.to_numpy(dtype=float, copy=True)
    if viral:
        weights[sate.menu_id.to_list().index(VIRAL_MENU)] *= VIRAL_MENU_BOOST
    items: dict[str, int] = {}
    for _ in range(pick(rng, SATE_PER_ORDER)):
        mid = rng.choice(sate.menu_id, p=weights / weights.sum())
        items[mid] = items.get(mid, 0) + 1
    n_sate = sum(items.values())
    for category, rate in (("minuman", DRINK_RATE), ("pelengkap", SIDE_RATE)):
        sub = menu[menu.category == category]
        for _ in range(n_sate):
            if rng.random() < rate:
                mid = rng.choice(sub.menu_id, p=sub.weight / sub.weight.sum())
                items[mid] = items.get(mid, 0) + 1
    if any(m in items for m in ("M04", "M05")) and rng.random() < MOZZA_RATE:
        items["M13"] = 1
    return items


def generate() -> None:
    rng = np.random.default_rng(SEED)
    menu = pd.DataFrame(
        MENU, columns=["menu_id", "menu_name", "category", "price", "weight"]
    )
    price = dict(zip(menu.menu_id, menu.price))

    orders, details, payments = [], [], []
    order_no = detail_no = 0
    for day in pd.date_range(START_DATE, END_DATE, freq="D"):
        viral = is_viral(day)
        for _ in range(daily_order_count(rng, day)):
            order_no += 1
            oid = f"ORD-{order_no:05d}"
            ts = day + pd.Timedelta(
                hours=pick(rng, HOUR_WEIGHTS),
                minutes=int(rng.integers(0, 60)),
                seconds=int(rng.integers(0, 60)),
            )
            source, otype = pick(rng, CHANNEL)
            cancelled = rng.random() < CANCEL_RATE
            total = 0
            for mid, qty in build_items(rng, menu, viral).items():
                detail_no += 1
                subtotal = qty * price[mid]
                total += subtotal
                details.append(
                    (f"DTL-{detail_no:06d}", oid, mid, qty, price[mid], subtotal)
                )
            orders.append(
                (
                    oid,
                    f"Pelanggan {int(rng.integers(1, 900)):03d}",
                    source,
                    otype,
                    ts,
                    total,
                    "dibatalkan" if cancelled else "selesai",
                )
            )
            if not cancelled:
                # Dibayar saat pesanan dibuat atau beberapa menit setelahnya (tetap di hari yang sama).
                paid = min(
                    ts + pd.Timedelta(minutes=int(rng.integers(0, 20))),
                    day + pd.Timedelta(hours=23, minutes=59, seconds=59),
                )
                payments.append(
                    (
                        f"PAY-{order_no:05d}",
                        oid,
                        pick(rng, PAYMENT),
                        total,
                        "lunas",
                        paid,
                    )
                )

    orders = pd.DataFrame(
        orders,
        columns=[
            "order_id",
            "customer_name",
            "order_source",
            "order_type",
            "order_date",
            "total_price",
            "status",
        ],
    )
    details = pd.DataFrame(
        details,
        columns=["detail_id", "order_id", "menu_id", "quantity", "price", "subtotal"],
    )
    payments = pd.DataFrame(
        payments,
        columns=["payment_id", "order_id", "method", "total", "status", "paid_at"],
    )

    if INJECT_ISSUES:
        n = len(orders)
        orders.loc[rng.random(n) < MISSING_NAME_RATE, "customer_name"] = np.nan
        messy = rng.random(n) < MESSY_SOURCE_RATE
        orders.loc[messy, "order_source"] = orders.loc[messy, "order_source"].map(
            {"kasir": "Kasir", "whatsapp": "WA"}
        )
        dup = orders.sample(frac=DUPLICATE_RATE, random_state=SEED)
        orders = (
            pd.concat([orders, dup])
            .sort_values("order_date", kind="stable")
            .reset_index(drop=True)
        )

    OUT_DIR.mkdir(exist_ok=True)
    csv = {"index": False, "lineterminator": "\n"}  # LF juga di Windows
    menu.assign(is_active=True).drop(columns="weight").to_csv(
        OUT_DIR / "menus.csv", **csv
    )
    orders.to_csv(OUT_DIR / "orders.csv", **csv)
    details.to_csv(OUT_DIR / "order_details.csv", **csv)
    payments.to_csv(OUT_DIR / "payments.csv", **csv)
    print(
        f"orders={len(orders)} order_details={len(details)} payments={len(payments)} -> {OUT_DIR}"
    )


if __name__ == "__main__":
    generate()
