"""Generator data pesanan dummy Taichan Kating (A26-CS110).

Semua transaksi di sini DUMMY. Menu, harga, jam buka, dan tanggal soft opening
diambil dari Instagram @taichankating; kanal penjualan dari wawancara PIC UMKM.
Pola lain adalah asumsi tim (bagian ASUMSI) dan bisa diganti setelah ada data
primer. Daftar sumber lengkap ada di README.md.

Struktur tabel mengikuti ERD back-end (Menus, Orders, Order_detail, Payments).

Jalankan: python generate_dummy_data.py  -> menulis CSV ke folder data/
"""

from pathlib import Path

import numpy as np
import pandas as pd

SEED = 2026
OUT_DIR = Path(__file__).parent / "data"

# Menu asli dari Instagram @taichankating (harga dalam rupiah).
MENU = [
    # menu_id, menu_name, category, price, bobot_popularitas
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

# ASUMSI (ganti kalau sudah ada data primer dari UMKM)
START_DATE = "2026-10-05"   # soft opening
END_DATE = "2026-11-30"
OPEN_HOUR, CLOSE_HOUR = 18, 24  # buka 18.00-23.59
BASE_ORDERS_PER_DAY = 32
WEEKEND_FACTOR = 1.35           # Jumat-Minggu lebih ramai
VIRAL_DAYS = ("2026-10-24", "2026-10-26")  # contoh lonjakan saat konten viral
VIRAL_FACTOR = 1.8
HOUR_WEIGHTS = {18: 0.10, 19: 0.24, 20: 0.26, 21: 0.20, 22: 0.13, 23: 0.07}
CHANNEL = {  # order_source, order_type, peluang
    ("kasir", "makan_di_tempat"): 0.55,
    ("kasir", "bungkus"): 0.15,
    ("whatsapp", "makan_di_tempat"): 0.10,
    ("whatsapp", "pickup_gojek"): 0.20,
}
PAYMENT = {"tunai": 0.6, "qris": 0.4}
CANCEL_RATE = 0.03
DRINK_RATE, SIDE_RATE, MOZZA_RATE = 0.65, 0.55, 0.15

# Masalah kualitas data yang sengaja dimasukkan supaya tahap assessing dan
# cleaning di notebook punya bahan (meniru kesalahan input manual).
DUPLICATE_RATE = 0.006       # pesanan tercatat dua kali
MISSING_NAME_RATE = 0.04     # nama pembeli kosong
MESSY_SOURCE_RATE = 0.05     # penulisan kanal tidak seragam


def pick(rng, options: dict):
    keys = list(options)
    idx = rng.choice(len(keys), p=np.array(list(options.values())) / sum(options.values()))
    return keys[idx]


def daily_order_count(rng, day: pd.Timestamp) -> int:
    lam = BASE_ORDERS_PER_DAY
    if day.dayofweek >= 4:
        lam *= WEEKEND_FACTOR
    if VIRAL_DAYS[0] <= day.strftime("%Y-%m-%d") <= VIRAL_DAYS[1]:
        lam *= VIRAL_FACTOR
    # minggu pertama masih soft opening, lebih sepi
    if day < pd.Timestamp(START_DATE) + pd.Timedelta(days=7):
        lam *= 0.6
    return int(rng.poisson(lam))


def build_items(rng, menu: pd.DataFrame, viral: bool):
    sate = menu[menu.category == "sate"]
    weights = sate.weight.to_numpy().copy()
    if viral:
        weights[sate.menu_id.to_list().index("M04")] *= 2.2
    items = {}
    for _ in range(rng.choice([1, 2, 3], p=[0.62, 0.30, 0.08])):
        mid = rng.choice(sate.menu_id, p=weights / weights.sum())
        items[mid] = items.get(mid, 0) + 1
    n_sate = sum(items.values())
    for cat, rate in (("minuman", DRINK_RATE), ("pelengkap", SIDE_RATE)):
        sub = menu[menu.category == cat]
        for _ in range(n_sate):
            if rng.random() < rate:
                mid = rng.choice(sub.menu_id, p=sub.weight / sub.weight.sum())
                items[mid] = items.get(mid, 0) + 1
    if any(m in items for m in ("M04", "M05")) and rng.random() < MOZZA_RATE:
        items["M13"] = 1
    return items


def generate():
    rng = np.random.default_rng(SEED)
    menu = pd.DataFrame(MENU, columns=["menu_id", "menu_name", "category", "price", "weight"])
    price = dict(zip(menu.menu_id, menu.price))

    orders, details, payments = [], [], []
    order_no = detail_no = 0
    for day in pd.date_range(START_DATE, END_DATE, freq="D"):
        viral = VIRAL_DAYS[0] <= day.strftime("%Y-%m-%d") <= VIRAL_DAYS[1]
        for _ in range(daily_order_count(rng, day)):
            order_no += 1
            oid = f"ORD-{order_no:05d}"
            hour = pick(rng, HOUR_WEIGHTS)
            ts = day + pd.Timedelta(hours=hour, minutes=int(rng.integers(0, 60)),
                                    seconds=int(rng.integers(0, 60)))
            source, otype = pick(rng, CHANNEL)
            cancelled = rng.random() < CANCEL_RATE
            total = 0
            for mid, qty in build_items(rng, menu, viral).items():
                detail_no += 1
                sub = qty * price[mid]
                total += sub
                details.append((f"DTL-{detail_no:06d}", oid, mid, qty, price[mid], sub))
            orders.append((oid, f"Pelanggan {int(rng.integers(1, 900)):03d}", source, otype,
                           ts, total, "dibatalkan" if cancelled else "selesai"))
            if not cancelled:
                method = pick(rng, PAYMENT)
                paid = ts + pd.Timedelta(minutes=int(rng.integers(1, 25)))
                payments.append((f"PAY-{order_no:05d}", oid, method, total, "lunas", paid))

    orders = pd.DataFrame(orders, columns=["order_id", "customer_name", "order_source",
                                           "order_type", "order_date", "total_price", "status"])
    details = pd.DataFrame(details, columns=["detail_id", "order_id", "menu_id",
                                             "quantity", "price", "subtotal"])
    payments = pd.DataFrame(payments, columns=["payment_id", "order_id", "method",
                                               "total", "status", "paid_at"])

    # masalah kualitas data
    n = len(orders)
    orders.loc[rng.random(n) < MISSING_NAME_RATE, "customer_name"] = np.nan
    messy = rng.random(n) < MESSY_SOURCE_RATE
    orders.loc[messy, "order_source"] = orders.loc[messy, "order_source"].map(
        {"kasir": "Kasir", "whatsapp": "WA"})
    dup = orders.sample(frac=DUPLICATE_RATE, random_state=SEED)
    orders = pd.concat([orders, dup]).sort_values("order_date").reset_index(drop=True)

    OUT_DIR.mkdir(exist_ok=True)
    menu.assign(is_active=True).drop(columns="weight").to_csv(OUT_DIR / "menus.csv", index=False)
    orders.to_csv(OUT_DIR / "orders.csv", index=False)
    details.to_csv(OUT_DIR / "order_details.csv", index=False)
    payments.to_csv(OUT_DIR / "payments.csv", index=False)
    print(f"orders={len(orders)} order_details={len(details)} payments={len(payments)} -> {OUT_DIR}")


if __name__ == "__main__":
    generate()
