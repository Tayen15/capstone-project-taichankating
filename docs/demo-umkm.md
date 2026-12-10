# Demo prototype ke UMKM Taichan Kating

Panduan demo aplikasi ke owner dan karyawan Taichan Kating, beserta lembar untuk mencatat feedback. Hasil demo dipakai untuk memperbaiki aplikasi sebelum laporan akhir.

## Tujuan

1. Mengecek apakah alur kasir → dapur → pembeli cocok dengan cara kerja warung saat ramai.
2. Mengecek apakah rekap harian (T36) dan dasbor (T37) menjawab kebutuhan owner.
3. Mencatat apa yang membingungkan, kurang, atau tidak dipakai.

## Persiapan (H-1)

- [ ] Aplikasi bisa dibuka dari HP. Pilihannya:
  - versi deploy (T38), atau
  - laptop di jaringan yang sama: `bun run dev` (API + docs di `http://<ip-laptop>:3000/docs`), front-end dijalankan dari repo front-end.
- [ ] Database di-reset dan diisi menu saja: `bun run --filter @taichan/api db:seed -- --menus-only`, supaya antrean demo mulai dari nomor 1.
- [ ] Siapkan database kedua (atau reset ulang) berisi data sintetis lengkap untuk menunjukkan Rekap dan Dasbor.
- [ ] Siapkan 2 HP dan 1 laptop: HP kasir, laptop dapur/layar, HP pembeli.
- [ ] Bawa lembar feedback di bawah (cetak atau buka di HP).
- [ ] Minta izin owner sebelum memotret atau merekam.

## Skenario (±30 menit)

Jelaskan dulu bahwa angka di Rekap dan Dasbor adalah **data contoh**, bukan penjualan warung.

| #   | Peran                | Langkah                                                                                                           | Yang diamati                                                                |
| --- | -------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| 1   | Kasir (`/kasir`)     | Owner atau karyawan mencatat 3 pesanan: makan di tempat, bungkus dengan checklist bumbu, pickup Gojek belum bayar | Waktu mencatat satu pesanan; menu, level pedas, dan sambal mudah ditemukan? |
| 2   | Dapur (`/dapur`)     | Ubah status antre → diproses → siap, catat pembayaran pesanan yang belum bayar                                    | Urutan FIFO sesuai kebiasaan? Tombol cukup besar saat tangan sibuk?         |
| 3   | Pembeli (`/antrean`) | Buka link pembeli dari HP lain, lihat posisi antrean berubah                                                      | Pembeli paham nomor dan posisinya?                                          |
| 4   | Layar (`/layar`)     | Tampilkan di laptop sebagai layar TV                                                                              | Terbaca dari jarak 2–3 meter?                                               |
| 5   | Owner (`/rekap`)     | Lihat rekap hari ini, ganti tanggal, unduh CSV                                                                    | Angka apa yang biasa owner hitung manual? Sudah ada di sini?                |
| 6   | Owner (`/dasbor`)    | Lihat tren omzet, menu terlaris, jam ramai                                                                        | Informasi mana yang akan dipakai untuk stok, tenaga, promosi?               |

## Pertanyaan untuk owner

1. Saat ini bagaimana pesanan WhatsApp dicatat, dan di mana paling sering terjadi salah?
2. Berapa pesanan di malam paling ramai? Jam berapa?
3. Menu apa yang paling laku menurut owner? (Bandingkan dengan dugaan tim; data kita masih sintetis.)
4. Apakah pembayaran QRIS dicek manual? Bagaimana caranya?
5. Angka apa yang owner ingin lihat setiap tutup warung?
6. Siapa yang akan memakai aplikasi di warung, dan memakai HP apa?
7. Apakah owner bersedia mencoba aplikasi selama beberapa malam setelah ini? Data nyatanya bisa menggantikan data sintetis di notebook DS.

## Lembar feedback

Tanggal demo: \_\_\_\_\_\_ · Yang hadir (UMKM): \_\_\_\_\_\_ · Tim: \_\_\_\_\_\_

| Halaman | Yang berjalan baik | Yang membingungkan / kurang | Usulan owner | Prioritas (tinggi/sedang/rendah) |
| ------- | ------------------ | --------------------------- | ------------ | -------------------------------- |
| Kasir   |                    |                             |              |                                  |
| Dapur   |                    |                             |              |                                  |
| Pembeli |                    |                             |              |                                  |
| Layar   |                    |                             |              |                                  |
| Rekap   |                    |                             |              |                                  |
| Dasbor  |                    |                             |              |                                  |

Jawaban pertanyaan owner:

1.
2.
3.
4.
5.
6.
7.

## Setelah demo

- [ ] Salin feedback ke issue GitHub, satu issue per masalah, label sesuai scope (`web`, `api`, `ds`, `ai`).
- [ ] Kalau owner memberi angka nyata (jam ramai, jumlah pesanan, menu terlaris, porsi WhatsApp), bandingkan dengan notebook `ds/` dan endpoint `ds/api`.
- [ ] Tulis ringkasan demo untuk laporan akhir.
