# Frontend — Taichan Kating Web App (`frontend/`)

Aplikasi web front-end untuk sistem digitalisasi pesanan dan antrean UMKM **Taichan Kating** (Capstone Project Dicoding Asah 2026).

## Tech Stack
* **Framework**: React 19
* **Build Tool**: Vite
* **Styling**: Tailwind CSS v4
* **Icons**: Lucide React
* **Hosting Target**: Vercel / Netlify

## Cara Menjalankan Secara Lokal

1. Masuk ke direktori `frontend`:
   ```bash
   cd frontend
   ```

2. Pasang dependencies:
   ```bash
   npm install
   ```

3. Jalankan server pengembangan (dev server):
   ```bash
   npm run dev
   ```
   Aplikasi akan berjalan di `http://localhost:5173`.

4. Untuk build produksi:
   ```bash
   npm run build
   ```

## Struktur Halaman (Berdasarkan Dokumen Capstone)
1. **Halaman Kasir (Minggu 1)**: Form input pesanan (pilihan menu, jumlah, jenis pesanan) dan kalkulasi total harga.
2. **Halaman Antrean Karyawan (Minggu 2)**: Mengatur status pesanan (`antre` → `diproses` → `siap` → `selesai`).
3. **Halaman Cek Antrean Pembeli (Minggu 2)**: Tampilan posisi antrean pelanggan via link/QR.
4. **Checklist Pelengkap (Fitur Tambahan)**: Checklist bumbu untuk pesanan bungkus/pick-up.
