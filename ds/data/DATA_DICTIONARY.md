# Data Dictionary: Data Pesanan Taichan Kating

**Status: data sintetis berbasis transaksi asli.** Taichan Kating belum punya catatan transaksi digital, dan advisor menyarankan memakai data sintetis untuk MVP. Data disusun oleh `../prepare_data.py` (seed 2026) dari struk kasir asli UMKM F&B lain (Mendeley, CC BY 4.0, lihat `raw/mendeley/SOURCE.md`), lalu menu dan harganya diganti menu Taichan Kating. Daftar sumber lengkap ada di `../README.md`.

Struktur tabel mengikuti ERD back-end (`ERD_taichankating.png`, Drive folder 03 - Data & AI). Dua perbedaan dengan ERD: kolom `order_type` ditambahkan, dan `costumer_name` di ERD ditulis `customer_name`. Skema database aplikasi (`apps/api/src/db/schema.ts`) memakai nama yang sama; seed database membaca file ini langsung (`bun run db:seed`).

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
| order_date | datetime | Waktu pesanan masuk, 18.00–23.59 WIB, tanpa zona waktu |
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

## Asal tiap bagian data

| Hal | Asal | Hasil di data |
|---|---|---|
| Periode | Soft opening 5 Okt 2026 (Instagram); struk sumber 2 Jun–28 Jul 2025 digeser ke 5 Okt–30 Nov 2026 (sama-sama mulai hari Senin) | 57 hari |
| Waktu dan volume pesanan | Data sumber, outlet `SHOP001`, jam 17.00–22.59 digeser +1 jam | 3.678 pesanan unik, ±62 pesanan selesai/hari |
| Jumlah porsi sate dan pilihan menu murah vs mahal | Data sumber (item ≥ Rp23.000 → sate Rp23.000) | `order_details.csv` |
| Metode bayar | Data sumber (Cash → tunai, BCA/GoFood → qris) | QRIS ±82%, tunai ±18% |
| Pesanan batal | Data sumber (struk Rp0) | ±3,4% |
| Pickup Gojek | Data sumber (pembayaran GoFood) | bagian dari kanal WhatsApp |
| Minuman dan pelengkap | **Asumsi**: tiap porsi sate 65% tambah minuman, 55% tambah pelengkap | `order_details.csv` |
| Kanal pesanan | **Asumsi** dari wawancara PIC | kasir makan di tempat ±56%, kasir bungkus ±15%, WA makan di tempat ±10%, WA pickup Gojek ±19% |
| Masalah data (untuk latihan cleaning) | Disimulasikan | 22 baris dobel, 162 nama kosong, ±5% kanal ditulis tidak seragam |

Angka di kolom *Hasil* dihitung dari CSV saat ini (setelah buang baris dobel).

## Keterbatasan

- Data sumber berasal dari kedai kopi, bukan warung sate. Pola waktu dan volume nyata untuk UMKM F&B di Indonesia, tetapi belum tentu sama dengan Taichan Kating.
- Porsi minuman, pelengkap, dan kanal masih asumsi, jadi kesimpulan untuk bagian itu belum boleh dipakai sebagai temuan.
- Nama pelanggan samaran, tidak ada data pribadi.
