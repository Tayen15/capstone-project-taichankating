"""Menyusun data pesanan Taichan Kating (A26-CS110) dari data transaksi UMKM asli.

Sumber utama: "Anonymous Transactional Dataset" (Mendeley Data, v2,
DOI 10.17632/kcgf45y24m.2, lisensi CC BY 4.0), data kasir (POS) asli dari
UMKM F&B multi-outlet di Indonesia, Januari-September 2025. File aslinya
disimpan tanpa diubah di data/raw/mendeley/.

Sumbernya kedai kopi, jadi isi keranjangnya tidak bisa dipakai apa adanya.
Yang diambil dari data asli: waktu pesanan, jumlah pesanan per hari, jumlah
item utama per pesanan, pilihan menu murah vs mahal, metode bayar, pesanan
batal (nominal Rp0), dan pesanan online (GoFood). Setiap item yang dibeli di
sumber menjadi satu porsi sate; menu dan harga memakai menu Taichan Kating
(Instagram @taichankating). Minuman, pelengkap, dan kanal pesanan masih
asumsi (ditandai ASUMSI). Sumber lengkap ada di README.md.

Struktur tabel mengikuti ERD back-end (Menus, Orders, Order_detail, Payments).

Jalankan: python prepare_data.py  -> menulis CSV ke folder data/
"""

from pathlib import Path

import numpy as np
import pandas as pd

SEED = 2026
ROOT = Path(__file__).parent
RAW_DIR = ROOT / "data" / "raw" / "mendeley"
OUT_DIR = ROOT / "data"

# Menu asli dari Instagram @taichankating (harga dalam rupiah).
MENU = [
    ("M01", "Taichan Original", "sate", 20000),
    ("M02", "Taichan Kulit", "sate", 20000),
    ("M03", "Taichan Mix", "sate", 20000),
    ("M04", "Taichan Crispy", "sate", 23000),
    ("M05", "Taichan Telur Gulung", "sate", 23000),
    ("M06", "Air Mineral", "minuman", 4000),
    ("M07", "Teh Manis/Tawar", "minuman", 5000),
    ("M08", "Cappucino", "minuman", 7000),
    ("M09", "Jeruk", "minuman", 7000),
    ("M10", "Nasi", "pelengkap", 4000),
    ("M11", "Lontong", "pelengkap", 4000),
    ("M12", "Mie", "pelengkap", 4000),
    ("M13", "Extra Mozzarella", "add_on", 3000),
]

# Potongan data asli yang dipakai: satu outlet, 57 hari, jam sore-malam.
# 2 Jun 2025 dan 5 Okt 2026 sama-sama hari Senin, jadi pola hari tetap.
OUTLET = "SHOP001"                       # outlet dengan transaksi terbanyak
SRC_START, SRC_END = "2025-06-02", "2025-07-28"
TARGET_START = "2026-10-05"              # soft opening Taichan Kating
SRC_HOURS = ("17:00:00", "22:59:59")     # digeser +1 jam -> 18.00-23.59
HOUR_SHIFT = pd.Timedelta(hours=1)

# Item sumber -> porsi sate. Harga >= Rp23.000 ke sate Rp23.000, sisanya ke
# sate Rp20.000 (pilihan menu murah vs mahal tetap mengikuti data asli).
# Di dalam tiap kelompok, item sumber diurutkan dari yang paling sering dibeli
# lalu dibagi bergiliran ke menu tujuan. Item "Add on" -> Extra Mozzarella.
SATE_MURAH = ["M01", "M03", "M02"]
SATE_MAHAL = ["M04", "M05"]

# ASUMSI: data sumber tidak punya padanan minuman dan pelengkap warung sate.
# Untuk tiap porsi sate, peluang pembeli menambah satu minuman / pelengkap.
DRINK_RATE, SIDE_RATE = 0.65, 0.55
DRINK_W = {"M06": 0.30, "M07": 0.35, "M08": 0.12, "M09": 0.23}
SIDE_W = {"M10": 0.55, "M11": 0.30, "M12": 0.15}

# ASUMSI: kanal pesanan tidak ada di data sumber. Proporsi dari wawancara PIC.
CHANNEL = {
    ("kasir", "makan_di_tempat"): 0.55,
    ("kasir", "bungkus"): 0.15,
    ("whatsapp", "makan_di_tempat"): 0.10,
    ("whatsapp", "pickup_gojek"): 0.20,
}
PAYMENT_MAP = {"Cash": "tunai", "BCA": "qris", "GoFood": "qris"}

# Simulasi salah input manual, supaya tahap assessing dan cleaning punya bahan.
# Data sumber sendiri bersih. Set False untuk menonaktifkan.
INJECT_ISSUES = True
DUPLICATE_RATE, MISSING_NAME_RATE, MESSY_SOURCE_RATE = 0.006, 0.04, 0.05


def load_source():
    tx = pd.read_csv(RAW_DIR / "Transactions.csv")
    products = pd.read_csv(RAW_DIR / "Products.csv")
    tx = tx[(tx.Outlet == OUTLET) & tx.Date.between(SRC_START, SRC_END)
            & tx.Time.between(*SRC_HOURS)].copy()
    tx["ts"] = pd.to_datetime(tx.Date + " " + tx.Time)
    tx["ts"] += (pd.Timestamp(TARGET_START) - pd.Timestamp(SRC_START)) + HOUR_SHIFT
    return tx.sort_values("ts").reset_index(drop=True), products


def build_product_map(tx, products):
    """Peta nama item di struk sumber -> menu_id Taichan Kating."""
    products = products.assign(
        item=np.where(products.Variant == "-", products.ProductName,
                      products.ProductName + " (" + products.Variant + ")"))
    freq = tx.Items.str.split(r", (?![^()]*\))").explode().value_counts()
    products["freq"] = products.item.map(freq).fillna(0)

    def target(row):
        if row.Category == "Add on":
            return "add_on"
        return "sate_mahal" if row.Price >= 23000 else "sate_murah"

    products["group"] = products.apply(target, axis=1)
    pools = {"sate_murah": SATE_MURAH, "sate_mahal": SATE_MAHAL,
             "add_on": ["M13"]}
    mapping = {}
    for group, part in products.sort_values("freq", ascending=False).groupby("group", sort=False):
        pool = pools[group]
        for i, item in enumerate(part.item):
            mapping[item] = pool[i % len(pool)]
    return mapping, products


def generate():
    rng = np.random.default_rng(SEED)
    tx, products = load_source()
    mapping, _ = build_product_map(tx, products)
    menu = pd.DataFrame(MENU, columns=["menu_id", "menu_name", "category", "price"])
    price = dict(zip(menu.menu_id, menu.price))
    channel_keys = list(CHANNEL)
    channel_p = np.array(list(CHANNEL.values()))

    orders, details, payments = [], [], []
    detail_no = 0
    for n, row in enumerate(tx.itertuples(), start=1):
        oid = f"ORD-{n:05d}"
        cancelled = row.TotalAmount == 0
        if row.PaymentMethod == "GoFood":
            source, otype = "whatsapp", "pickup_gojek"
        else:
            source, otype = channel_keys[rng.choice(len(channel_keys), p=channel_p)]
        items = [mapping[i] for i in pd.Series(row.Items).str.split(r", (?![^()]*\))").iloc[0]]
        if all(m == "M13" for m in items):  # struk berisi add-on saja -> dihitung sate
            items = [SATE_MURAH[0]] * len(items)
        n_sate = sum(m != "M13" for m in items)
        for weights, rate in ((DRINK_W, DRINK_RATE), (SIDE_W, SIDE_RATE)):
            for _ in range(n_sate):
                if rng.random() < rate:
                    items.append(rng.choice(list(weights), p=list(weights.values())))
        counts = pd.Series(items).value_counts()
        total = 0
        for mid, qty in counts.items():
            detail_no += 1
            sub = int(qty) * price[mid]
            total += sub
            details.append((f"DTL-{detail_no:06d}", oid, mid, int(qty), price[mid], sub))
        orders.append((oid, f"Pelanggan {int(rng.integers(1, 900)):03d}", source, otype,
                       row.ts, total, "dibatalkan" if cancelled else "selesai"))
        if not cancelled:
            payments.append((f"PAY-{n:05d}", oid, PAYMENT_MAP[row.PaymentMethod],
                             total, "lunas", row.ts))

    orders = pd.DataFrame(orders, columns=["order_id", "customer_name", "order_source",
                                           "order_type", "order_date", "total_price", "status"])
    details = pd.DataFrame(details, columns=["detail_id", "order_id", "menu_id",
                                             "quantity", "price", "subtotal"])
    payments = pd.DataFrame(payments, columns=["payment_id", "order_id", "method",
                                               "total", "status", "paid_at"])

    if INJECT_ISSUES:
        n = len(orders)
        orders.loc[rng.random(n) < MISSING_NAME_RATE, "customer_name"] = np.nan
        messy = rng.random(n) < MESSY_SOURCE_RATE
        orders.loc[messy, "order_source"] = orders.loc[messy, "order_source"].map(
            {"kasir": "Kasir", "whatsapp": "WA"})
        dup = orders.sample(frac=DUPLICATE_RATE, random_state=SEED)
        orders = pd.concat([orders, dup]).sort_values("order_date", kind="stable").reset_index(drop=True)

    menu.assign(is_active=True).to_csv(OUT_DIR / "menus.csv", index=False)
    orders.to_csv(OUT_DIR / "orders.csv", index=False)
    details.to_csv(OUT_DIR / "order_details.csv", index=False)
    payments.to_csv(OUT_DIR / "payments.csv", index=False)
    print(f"orders={len(orders)} order_details={len(details)} payments={len(payments)} -> {OUT_DIR}")


if __name__ == "__main__":
    generate()
