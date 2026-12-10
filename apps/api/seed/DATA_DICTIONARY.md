# Data Dictionary: Data Pesanan Taichan Kating

**Status: data sintetis.** Taichan Kating belum punya catatan transaksi digital, dan advisor menyarankan memakai data sintetis untuk MVP. Semua transaksi dibuat oleh `ds/generate_data.py` (seed 2026, sudah dihapus; lihat riwayat git) dengan menu dan harga Taichan Kating; tidak ada data pihak lain.

> File di folder ini dipindah dari `ds/data` karena `ds/` sekarang membaca database SQL (`taichan_kating_full.sql`). Di sini hanya dipakai `apps/api`: `bun run db:seed` dan test (`test/fixtures/*.csv` adalah angka acuan dari notebook versi CSV). Jangan edit manual.

Struktur tabel mengikuti ERD back-end (`ERD_taichankating.png`, Drive folder 03 - Data & AI). Dua perbedaan dengan ERD: kolom `order_type` ditambahkan, dan `costumer_name` di ERD ditulis `customer_name`. Skema database aplikasi (`apps/api/src/db/schema.ts`) memakai nama yang sama; seed database membaca file ini langsung (`bun run db:seed`).

## menus.csv

| Kolom     | Tipe   | Isi                                      |
| --------- | ------ | ---------------------------------------- |
| menu_id   | string | ID menu, `M01`–`M13`                     |
| menu_name | string | Nama menu sesuai Instagram               |
| category  | string | `sate`, `minuman`, `pelengkap`, `add_on` |
| price     | int    | Harga satuan (Rp)                        |
| is_active | bool   | Menu masih dijual                        |

## orders.csv

| Kolom         | Tipe     | Isi                                                                                  |
| ------------- | -------- | ------------------------------------------------------------------------------------ |
| order_id      | string   | `ORD-00001` dst.                                                                     |
| customer_name | string   | Nama samaran `Pelanggan 001`–`899`. Ada yang kosong (disengaja).                     |
| order_source  | string   | `kasir` atau `whatsapp`. Ada penulisan tidak seragam (`Kasir`, `WA`) yang disengaja. |
| order_type    | string   | `makan_di_tempat`, `bungkus`, `pickup_gojek` (tambahan, belum ada di ERD)            |
| order_date    | datetime | Waktu pesanan masuk, 18.00–23.59 WIB, tanpa zona waktu                               |
| total_price   | int      | Total pesanan (Rp) = jumlah `subtotal` di order_details                              |
| status        | string   | `selesai` atau `dibatalkan`                                                          |

## order_details.csv

| Kolom     | Tipe   | Isi                            |
| --------- | ------ | ------------------------------ |
| detail_id | string | `DTL-000001` dst.              |
| order_id  | string | Relasi ke orders               |
| menu_id   | string | Relasi ke menus                |
| quantity  | int    | Jumlah porsi                   |
| price     | int    | Harga satuan saat dipesan (Rp) |
| subtotal  | int    | `quantity × price`             |

## payments.csv

| Kolom      | Tipe     | Isi                                                     |
| ---------- | -------- | ------------------------------------------------------- |
| payment_id | string   | `PAY-00001` dst.                                        |
| order_id   | string   | Relasi ke orders (pesanan batal tidak punya pembayaran) |
| method     | string   | `tunai` atau `qris`                                     |
| total      | int      | Nominal dibayar (Rp)                                    |
| status     | string   | `lunas`                                                 |
| paid_at    | datetime | Waktu bayar                                             |

## Asal tiap bagian data

| Hal                                   | Asal                                                                                                               | Hasil di data                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Periode                               | Soft opening 5 Okt 2026 (Instagram) sampai 30 Nov 2026                                                             | 57 hari                                                                                      |
| Jam pesanan                           | Jam buka 18.00–23.59 (Instagram); bobot per jam **asumsi**, puncak 19.00–21.59                                     | ±9–10 pesanan/jam di 19.00–20.59                                                             |
| Volume harian                         | **Asumsi**: dasar 32 pesanan/hari, Jumat–Minggu ×1,35, minggu pertama ×0,6, tumbuh 3%/minggu, viral 24–26 Okt ×1,8 | 2.288 pesanan unik, ±39 pesanan selesai/hari                                                 |
| Pilihan sate                          | **Asumsi** bobot popularitas per menu; saat viral Taichan Crispy ×2,2                                              | Crispy 25%, Original 22% dari pendapatan                                                     |
| Jumlah porsi sate                     | **Asumsi**: 1 porsi 62%, 2 porsi 30%, 3 porsi 8%                                                                   | rata-rata 1,47 porsi/pesanan                                                                 |
| Minuman dan pelengkap                 | **Asumsi**: tiap porsi sate 65% tambah minuman, 55% tambah pelengkap; mozzarella 15% untuk sate Rp23.000           | 76% pesanan ada minuman, 66% ada pelengkap                                                   |
| Kanal pesanan                         | Jenis kanal dari wawancara PIC; porsinya **asumsi**                                                                | kasir makan di tempat ±56%, kasir bungkus ±14%, WA makan di tempat ±9%, WA pickup Gojek ±20% |
| Metode bayar                          | **Asumsi**                                                                                                         | tunai ±60%, QRIS ±40%                                                                        |
| Pesanan batal                         | **Asumsi** 3%                                                                                                      | ±3,5%                                                                                        |
| Masalah data (untuk latihan cleaning) | Disimulasikan                                                                                                      | 14 baris dobel, 79 nama kosong, ±5% kanal ditulis tidak seragam                              |

Angka di kolom _Hasil_ dihitung dari CSV saat ini (setelah buang baris dobel).

## Keterbatasan

- Semua pola transaksi adalah asumsi tim, jadi kesimpulan dari data ini belum boleh dipakai sebagai temuan tentang warung.
- Data ini dibekukan. Skrip pembuatnya (`ds/generate_data.py`) sudah dihapus dan bisa dilihat di riwayat git; analisis DS sekarang memakai database SQL.
- Nama pelanggan samaran, tidak ada data pribadi.
