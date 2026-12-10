# Data Science (`ds/`)

Analisis penjualan Taichan Kating untuk capstone A26-CS110. Semua analisis membaca **database Postgres** aplikasi (`taichan_kating`), tidak lagi dari CSV.

Isinya dua bagian:
- **Notebook** analisis untuk menjawab pertanyaan bisnis.
- **Layanan analytics** (`ds/api`) yang menyajikan hasil analisis yang sama sebagai API untuk dasbor penjual.

## Isi folder

```text
ds/
├── analisis_penjualan_taichan_kating.ipynb  # notebook utama (baca Postgres)
├── requirements.txt                         # dependensi notebook
├── api/                                     # layanan analytics (FastAPI, read-only)
│   └── README.md                            # docs API lengkap
└── .env.example                             # koneksi database (salin ke ds/.env)
```

Tidak ada lagi CSV di `ds/`. Semua data dibaca langsung dari database.

## Sumber data

| Data | Sumber |
| --- | --- |
| Skema database (13 tabel, 5 view, trigger) dan data dummy | `taichan_kating_full.sql` dari tim back-end. Isinya 2.600 pesanan, 1 Sep – 23 Nov 2026 |
| Menu dan harga (14 menu, 4 kategori) | Instagram [@taichankating](https://www.instagram.com/taichankating/), sudah ada di file SQL |
| Kanal penjualan (kasir, WhatsApp, QR meja) | Wawancara PIC UMKM dan rancangan aplikasi |

Pola transaksi (volume, jam ramai, kanal, waktu tunggu) masih **data dummy**. Notebook dan API ditulis supaya tetap jalan tanpa perubahan begitu data transaksi nyata masuk ke database yang sama.

Tabel yang dipakai analisis:

| Tabel / view | Kolom penting |
| --- | --- |
| `orders` | `business_date`, `created_at`, `order_source` (`cashier`/`whatsapp`/`qr_table`), `order_type` (`dine_in`/`takeaway`/`gojek_pickup`), `total_amount`, tahapan `queued_at` → `processing_at` → `ready_at` → `completed_at`, `cancelled_at`, `cancel_reason` |
| `payments` | `method` (`cash`/`qris_manual`/`gateway`), `amount`, `paid_at`, `expired_at`, `refund_required_at` |
| `order_items` | `menu_id`, `quantity`, `unit_price`, `subtotal` |
| `menus`, `menu_categories` | nama, harga, kategori (Taichan, Minuman, Karbo, Tambahan) |
| `dining_tables` | kode meja QR |
| `v_daily_sales`, `v_menu_sales_daily` | Rekap resmi; dipakai untuk validasi angka |

Status pesanan tidak disimpan sebagai kolom, melainkan diturunkan dari kolom `*_at` yang terisi.

## Definisi angka

Notebook, layanan analytics, dan view SQL memakai definisi yang sama:

- **Transaksi** = pesanan yang tidak dibatalkan (`cancelled_at` kosong) **dan** punya pembayaran lunas sah (`paid_at` terisi, `refund_required_at` kosong).
- **Omzet** = jumlah `payments.amount` dari transaksi. **Rata-rata transaksi** = omzet ÷ transaksi.
- **Tanggal** = `business_date` (WIB); **jam** = jam WIB dari `created_at`.

Bagian 9 notebook dan test integrasi `ds/api` memastikan angkanya sama persis dengan `v_daily_sales` dan `v_menu_sales_daily`.

## Menyiapkan database

Koneksi disimpan di **`ds/.env`** dan dipakai bersama oleh notebook dan `ds/api`:

```bash
cp ds/.env.example ds/.env   # isi DATABASE_URL
```

Database harus berisi `taichan_kating_full.sql` (skema + data dummy). Untuk database lokal:

```bash
createdb taichan_kating
psql -d taichan_kating -v ON_ERROR_STOP=1 -f taichan_kating_full.sql
```

File SQL itu harus dijalankan di database **kosong**. Skemanya berbeda dengan skema Drizzle `apps/api`, jadi jangan dimuat ke database yang sudah berisi tabel `apps/api`.

## Menjalankan notebook

```bash
cd ds
pip install -r requirements.txt
jupyter notebook analisis_penjualan_taichan_kating.ipynb   # koneksi dari ds/.env
```

Untuk menjalankan ulang semua sel dari terminal:

```bash
jupyter nbconvert --to notebook --execute --inplace analisis_penjualan_taichan_kating.ipynb
```

Google Colab tidak bisa mengakses database di laptop. Untuk Colab, pakai database online (Supabase/Neon) lalu set `DATABASE_URL` di sel Setup.

### Pertanyaan bisnis di notebook

1. Jam dan hari apa transaksi paling ramai?
2. Menu apa yang paling laku, menu mana yang perlu dievaluasi (matriks menu), dan menu apa yang sering dibeli bersama?
3. Berapa rata-rata nilai transaksi, dan apakah berbeda antar kanal?
4. Seberapa besar porsi WhatsApp dan QR meja dibanding kasir, dan bagaimana trennya?
5. Berapa lama pembeli menunggu, dan di jam berapa antrean paling lambat?
6. Seberapa sering pesanan batal dan pembayaran gagal, dan apa penyebabnya?

Urutan notebook: masalah dan peran data → gathering → assessing → persiapan data → EDA → enam pertanyaan → pelanggan → validasi (vs view SQL dan API) → ringkasan → pemetaan ke endpoint dasbor → kesimpulan dan rekomendasi.

## Layanan analytics (`ds/api`)

Backend khusus dasbor penjual: 20 endpoint `GET` (ringkasan KPI, kondisi hari ini, insight otomatis, tren dan perkiraan, menu, matriks menu, pasangan menu, keranjang, jam ramai, kanal, pelanggan, meja QR, waktu tunggu, pembatalan, pembayaran, ekspor CSV). Layanan ini hanya membaca database.

```bash
cd ds/api
python -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/uvicorn app.main:app --env-file ../.env --reload --port 8001
```

Docs interaktif ada di `http://localhost:8001/docs`. Penjelasan lengkap tiap endpoint, contoh respons, rancangan halaman dasbor, dan cara test ada di [`api/README.md`](./api/README.md).

## Keterbatasan

- Pola transaksi masih data dummy, jadi kesimpulan di notebook menunjukkan **cara membaca** data, bukan fakta tentang warung. Angkanya harus dibaca ulang setelah ada data nyata.
- Data dummy dimulai 1 Sep 2026, sebelum soft opening (5 Okt 2026).
- Pelanggan hanya bisa dikenali dari nomor WhatsApp atau perangkat QR (±46% transaksi). Pesanan kasir tidak punya identitas pembeli.
- Belum ada data modal bahan, jadi matriks menu memakai harga jual sebagai pengganti margin.
