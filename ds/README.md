# Data Science (`ds/`)

Analisis penjualan Taichan Kating untuk capstone A26-CS110: data pesanan, pertanyaan bisnis, notebook analisis, dan file rekap untuk halaman rekap (T36) dan dasbor (T37).

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/Tayen15/capstone-project-taichankating/blob/dev/ds/analisis_penjualan_taichan_kating.ipynb)

## Isi folder

```text
ds/
├── analisis_penjualan_taichan_kating.ipynb  # notebook utama
├── prepare_data.py                          # menyusun data dari dataset sumber
├── requirements.txt
├── data/
│   ├── DATA_DICTIONARY.md
│   ├── raw/mendeley/                        # dataset sumber asli + SOURCE.md
│   ├── menus.csv
│   ├── orders.csv
│   ├── order_details.csv
│   └── payments.csv
└── output/                                  # dipakai tim Full-Stack
    ├── rekap_harian.csv
    ├── penjualan_per_menu.csv
    └── pesanan_per_jam.csv
```

## Menjalankan

**Colab:** klik badge di atas, lalu *Runtime → Run all*. Data diunduh otomatis dari folder `ds/data` di branch `dev`.

**Lokal:**

```bash
cd ds
pip install -r requirements.txt
python prepare_data.py   # opsional, CSV sudah ada di data/
jupyter notebook analisis_penjualan_taichan_kating.ipynb
```

## Akses data untuk tim lain

Repo ini public, jadi semua CSV bisa langsung dibaca lewat URL di bawah tanpa clone dan tanpa login. URL mengarah ke branch `dev`. Untuk angka yang selalu terbaru dari aplikasi, pakai endpoint laporan API (`GET /v1/reports/daily`, `GET /v1/reports/summary`, lihat `docs/api-contract.md`).

| File | Isi | URL |
|---|---|---|
| `menus.csv` | 13 menu dan harga asli | https://raw.githubusercontent.com/Tayen15/capstone-project-taichankating/dev/ds/data/menus.csv |
| `orders.csv` | Pesanan, 5 Okt–30 Nov 2026 (disusun dari data UMKM asli) | https://raw.githubusercontent.com/Tayen15/capstone-project-taichankating/dev/ds/data/orders.csv |
| `order_details.csv` | Item per pesanan | https://raw.githubusercontent.com/Tayen15/capstone-project-taichankating/dev/ds/data/order_details.csv |
| `payments.csv` | Pembayaran | https://raw.githubusercontent.com/Tayen15/capstone-project-taichankating/dev/ds/data/payments.csv |
| `rekap_harian.csv` | Pesanan, penjualan, rata-rata transaksi per hari | https://raw.githubusercontent.com/Tayen15/capstone-project-taichankating/dev/ds/output/rekap_harian.csv |
| `penjualan_per_menu.csv` | Porsi dan penjualan per menu | https://raw.githubusercontent.com/Tayen15/capstone-project-taichankating/dev/ds/output/penjualan_per_menu.csv |
| `pesanan_per_jam.csv` | Rata-rata pesanan per jam | https://raw.githubusercontent.com/Tayen15/capstone-project-taichankating/dev/ds/output/pesanan_per_jam.csv |

Catatan: `orders.csv` sengaja masih berisi simulasi masalah data (pesanan dobel, nama kosong, penulisan kanal tidak seragam) untuk latihan cleaning di notebook. Untuk seed database atau uji aplikasi, bersihkan dulu seperti di bagian Cleaning notebook, atau pakai file di `output/`.

**Python (AI / DS):**

```python
import pandas as pd
BASE = "https://raw.githubusercontent.com/Tayen15/capstone-project-taichankating/dev/ds"
menus = pd.read_csv(f"{BASE}/data/menus.csv")
rekap = pd.read_csv(f"{BASE}/output/rekap_harian.csv")
```

**JavaScript (FE / BE):**

```js
const BASE = "https://raw.githubusercontent.com/Tayen15/capstone-project-taichankating/dev/ds";
const csv = await fetch(`${BASE}/output/rekap_harian.csv`).then((r) => r.text());
```

## Pertanyaan bisnis

1. Jam dan hari apa pesanan paling ramai?
2. Menu apa yang paling laku, dan seberapa sering pembeli menambah minuman atau pelengkap?
3. Berapa rata-rata nilai transaksi, dan apakah berbeda antar kanal?
4. Seberapa besar porsi pesanan lewat WhatsApp dibanding di tempat, dan bagaimana trennya?

Notebook berisi: masalah dan peran data → gathering → assessing → cleaning → EDA → jawaban tiap pertanyaan → validasi angka → cek terhadap data sumber → ekspor untuk tim Full-Stack → kesimpulan dan rekomendasi.

## Sumber data

Taichan Kating belum punya catatan transaksi digital, jadi data pesanan disusun dari data transaksi asli UMKM lain lalu disesuaikan ke menu Taichan Kating. Rincian per kolom ada di `data/DATA_DICTIONARY.md`.

| Data | Sumber | Dipakai untuk |
|---|---|---|
| Waktu pesanan, volume harian, jumlah porsi per pesanan, pilihan menu murah vs mahal, metode bayar, pesanan batal | *Anonymous Transactional Dataset*, Mendeley Data v2 (Budiharto dkk., 2026), DOI [10.17632/kcgf45y24m.2](https://doi.org/10.17632/kcgf45y24m.2), lisensi [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Data kasir asli UMKM F&B multi-outlet di Indonesia, Jan–Sep 2025. Salinan asli dan sitasi lengkap: `data/raw/mendeley/` | Dasar `orders.csv`, `order_details.csv`, `payments.csv` |
| Daftar menu dan harga (13 item) | Post "Menu Lengkap" Instagram [@taichankating](https://www.instagram.com/taichankating/), 3 Okt 2026 (dicek 1 Des 2026) | `menus.csv`, harga di `order_details.csv` |
| Jam buka 18.00–23.59, setiap hari | Caption post yang sama. Bio Instagram menulis 18.00–00.00; dipakai yang 23.59. | Rentang `order_date` |
| Tanggal mulai 5 Okt 2026 | Post "Soft Opening 5 Oktober 2026" di Instagram yang sama | Awal periode data |
| Kanal penjualan: di tempat, WhatsApp (makan di tempat dan pickup Gojek) | Dokumen Interview & Use Case UMKM (wawancara PIC, 27 Okt 2026) | `order_source`, `order_type` |
| Struktur tabel dan nama kolom | ERD back-end (`ERD_taichankating.png`, Drive folder 03 - Data & AI, 23 Nov 2026) | Skema keempat CSV |
| Jenis pesanan (makan di tempat / bungkus / pickup) | Project Plan A26-CS110 dan brief task T22 | Kolom `order_type` (belum ada di ERD) |
| Porsi kanal, peluang menambah minuman dan pelengkap | **Asumsi tim**, belum dari pengamatan | Parameter di `prepare_data.py` |

Advisor (sesi mentoring) menyarankan data sintetis untuk MVP, jadi data ini dipakai sampai ada catatan transaksi nyata dari aplikasi. Begitu aplikasi kasir dipakai, data nyata bisa diambil dari API (`GET /v1/reports/daily`, `GET /v1/reports/summary`) atau langsung dari database.

## Sinkron dengan aplikasi

Angka di `output/` dan angka di halaman Rekap (T36) dan Dasbor (T37) dihitung dengan definisi yang sama:

- pesanan dihitung = status bukan `dibatalkan` dan sudah `lunas`
- penjualan (omzet) = jumlah `total_price` pesanan yang dihitung
- rata-rata transaksi = penjualan ÷ pesanan

Test API (`apps/api/test/reports.test.ts`) mengisi database dari CSV di `data/`, lalu memastikan hasil endpoint laporan sama persis dengan `output/rekap_harian.csv`, `penjualan_per_menu.csv`, dan `pesanan_per_jam.csv`. Kalau `prepare_data.py` atau notebook diubah, jalankan ulang keduanya lalu `bun run test` dari root repo. Definisi lengkap: [`docs/api-contract.md`](../docs/api-contract.md#definisi-angka).

Mengulang data dari awal:

```bash
cd ds
python prepare_data.py
jupyter nbconvert --to notebook --execute --inplace analisis_penjualan_taichan_kating.ipynb
```

## Keterbatasan

- Data sumber berasal dari kedai kopi, bukan warung sate. Pola waktu dan volume nyata untuk UMKM F&B di Indonesia, tetapi belum tentu sama dengan Taichan Kating.
- Porsi minuman, pelengkap, dan kanal WhatsApp masih asumsi, jadi kesimpulan untuk bagian itu belum boleh dipakai sebagai temuan.
- Nama pelanggan berupa nama samaran (`Pelanggan 001` dst.); tidak ada data pribadi.
