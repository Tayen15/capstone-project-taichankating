# Data Dictionary: Data Pesanan Dummy Taichan Kating

**Status: DUMMY.** Yang diambil dari sumber nyata hanya menu, harga, jam buka, tanggal soft opening, dan jenis kanal penjualan. Daftar sumber lengkapnya ada di `../README.md`. Sisanya dibuat oleh `generate_dummy_data.py` (seed 2026) dengan asumsi yang ditulis di bawah. Ganti asumsinya kalau data primer dari UMKM sudah ada (T56).

Struktur tabel mengikuti ERD back-end (`ERD_taichankating.png`, Drive folder 03 - Data & AI), jadi hasil analisis bisa langsung dipakai tim Full-Stack. Dua perbedaan dengan ERD: kolom `order_type` ditambahkan (belum ada di ERD), dan `costumer_name` di ERD ditulis `customer_name`.

## menus.csv

| Kolom | Tipe | Isi |
|---|---|---|
| menu_id | string | ID menu, `M01`–`M13` |
| menu_name | string | Nama menu sesuai Instagram |
| category | string | `sate`, `minuman`, `pelengkap`, `add_on` |
| price | int | Harga satuan (Rp) |
| is_active | bool | Menu masih dijual |

## orders.csv

| Kolom | Tipe | Isi |
|---|---|---|
| order_id | string | `ORD-00001` dst. |
| customer_name | string | Nama samaran `Pelanggan 001`–`899`. Ada yang kosong (disengaja). |
| order_source | string | `kasir` atau `whatsapp`. Ada penulisan tidak seragam (`Kasir`, `WA`) yang disengaja. |
| order_type | string | `makan_di_tempat`, `bungkus`, `pickup_gojek` (tambahan, belum ada di ERD) |
| order_date | datetime | Waktu pesanan masuk, 18.00–23.59 WIB |
| total_price | int | Total pesanan (Rp) = jumlah `subtotal` di order_details |
| status | string | `selesai` atau `dibatalkan` |

## order_details.csv

| Kolom | Tipe | Isi |
|---|---|---|
| detail_id | string | `DTL-000001` dst. |
| order_id | string | Relasi ke orders |
| menu_id | string | Relasi ke menus |
| quantity | int | Jumlah porsi |
| price | int | Harga satuan saat dipesan (Rp) |
| subtotal | int | `quantity × price` |

## payments.csv

| Kolom | Tipe | Isi |
|---|---|---|
| payment_id | string | `PAY-00001` dst. |
| order_id | string | Relasi ke orders (pesanan batal tidak punya pembayaran) |
| method | string | `tunai` atau `qris` |
| total | int | Nominal dibayar (Rp) |
| status | string | `lunas` |
| paid_at | datetime | Waktu bayar |

## Asumsi pembuatan data

| Hal | Asumsi |
|---|---|
| Periode | 5 Okt (soft opening) – 30 Nov 2026 |
| Volume | Rata-rata ±32 pesanan/hari, Jumat–Minggu ×1,35, minggu pertama ×0,6 |
| Lonjakan viral | 24–26 Okt ×1,8, porsi Taichan Crispy naik (contoh, tanggal asli tidak diketahui) |
| Jam ramai | Puncak 19.00–21.00 |
| Kanal | Kasir 70% (makan di tempat 55%, bungkus 15%), WhatsApp 30% (makan di tempat 10%, pickup Gojek 20%) |
| Pembayaran | Tunai 60%, QRIS 40% |
| Batal | 3% |
| Masalah data | ±0,6% pesanan dobel, ±4% nama kosong, ±5% kanal ditulis tidak seragam |

## Keterbatasan

- Pola jam, volume, dan proporsi kanal adalah asumsi, bukan hasil pengamatan. Temuan analisis menggambarkan asumsi ini, bukan kondisi nyata Taichan Kating.
- Nama pelanggan samaran, tidak ada data pribadi.
- Pembanding publik di notebook (*Restaurant Sales report*, Kaggle, Apache 2.0) berasal dari warung makan di India, jadi hanya dipakai sebagai pembanding pola, bukan sumber data.
