# Data Science (`ds/`)

Analisis penjualan Taichan Kating untuk capstone A26-CS110: data pesanan, pertanyaan bisnis, notebook analisis, dan file rekap untuk halaman rekap (T36) dan dasbor (T37).

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/Tayen15/capstone-project-taichankating/blob/dev/ds/analisis_penjualan_taichan_kating.ipynb)

## Isi folder

```text
ds/
├── analisis_penjualan_taichan_kating.ipynb  # notebook utama
├── generate_dummy_data.py                   # pembuat data dummy (seed tetap)
├── requirements.txt
├── data/
│   ├── DATA_DICTIONARY.md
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
python generate_dummy_data.py   # opsional, CSV sudah ada di data/
jupyter notebook analisis_penjualan_taichan_kating.ipynb
```

## Pertanyaan bisnis

1. Jam dan hari apa pesanan paling ramai?
2. Menu apa yang paling laku, dan seberapa sering pembeli menambah minuman atau pelengkap?
3. Berapa rata-rata nilai transaksi, dan apakah berbeda antar kanal?
4. Seberapa besar porsi pesanan lewat WhatsApp dibanding di tempat, dan bagaimana trennya?

Notebook berisi: masalah dan peran data → gathering → assessing → cleaning → EDA → jawaban tiap pertanyaan → validasi angka → pembanding publik (opsional) → ekspor untuk tim Full-Stack → kesimpulan dan rekomendasi.

## Sumber data

**Transaksi di folder `data/` adalah data dummy.** Bagian yang diambil dari sumber nyata hanya yang tercantum di tabel ini.

| Data | Sumber | Dipakai untuk |
|---|---|---|
| Daftar menu dan harga (13 item) | Post "Menu Lengkap" Instagram [@taichankating](https://www.instagram.com/taichankating/), 3 Okt 2026 (dicek 1 Des 2026) | `menus.csv`, harga di `order_details.csv` |
| Jam buka 18.00–23.59, setiap hari | Caption post yang sama. Bio Instagram menulis 18.00–00.00; dipakai yang 23.59. | Rentang `order_date` |
| Tanggal mulai 5 Okt 2026 | Post "Soft Opening 5 Oktober 2026" di Instagram yang sama | Awal periode data |
| Kanal penjualan: di tempat, WhatsApp (makan di tempat dan pickup Gojek) | Dokumen Interview & Use Case UMKM (wawancara PIC, 27 Okt 2026) | `order_source`, `order_type` |
| Taichan Crispy pernah viral dan pesanan melonjak | Project Plan A26-CS110 (ringkasan eksekutif) | Lonjakan contoh 24–26 Okt (tanggal asli tidak diketahui) |
| Struktur tabel dan nama kolom | ERD back-end (`ERD_taichankating.png`, Drive folder 03 - Data & AI, 23 Nov 2026) | Skema keempat CSV |
| Jenis pesanan (makan di tempat / bungkus / pickup) | Project Plan A26-CS110 dan brief task T22 | Kolom `order_type` (belum ada di ERD) |
| Volume harian, jam ramai, porsi kanal, metode bayar, persentase batal | **Asumsi tim**, belum dari pengamatan | Parameter di `generate_dummy_data.py` |
| Pembanding pola (opsional) | [Restaurant Sales report](https://www.kaggle.com/datasets/rajatsurana979/fast-food-sales-report) oleh rajatsurana979, Kaggle, lisensi Apache 2.0 | Hanya dibandingkan di notebook, tidak digabung ke data |

Semua asumsi dan nilainya ada di `data/DATA_DICTIONARY.md`. Kalau data primer dari UMKM sudah didapat (task T56), ganti CSV di `data/`, lalu jalankan ulang notebook.

## Keterbatasan

- Kesimpulan di notebook menggambarkan asumsi data dummy, bukan kondisi nyata Taichan Kating. Notebook ini menguji alur analisis.
- Nama pelanggan berupa nama samaran (`Pelanggan 001` dst.); tidak ada data pribadi.
- Dataset Kaggle berasal dari warung makan di India, jadi hanya dipakai sebagai pembanding pola.
