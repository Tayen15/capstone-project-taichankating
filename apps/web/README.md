# Taichan Kating — Web

Front-end standalone untuk warung sate taichan **Taichan Kating** (Dramaga, Bogor).
Astro + React + Tailwind/shadcn, tipe API digenerate langsung dari OpenAPI v2.

Repo ini berdiri sendiri: tidak ada dependensi `workspace:*`, tidak butuh monorepo Capstone.

## Menjalankan

```bash
bun install
cp .env.example .env      # isi URL API bila perlu
bun run dev               # http://localhost:4321
```

Build produksi (adapter node standalone):

```bash
bun run build
bun run start             # node dist/server/entry.mjs
```

## Environment

| Variabel                | Fungsi                                              |
| ----------------------- | --------------------------------------------------- |
| `PUBLIC_API_URL`        | Base URL API utama (auth, pesanan, laporan)         |
| `PUBLIC_ANALYTICS_URL`  | Base URL layanan analytics (dasbor owner)           |
| `PUBLIC_SITE_URL`       | URL publik web ini — dipakai membuat link & QR meja |

Staging:

```env
PUBLIC_API_URL=https://taichan-api-staging.asqara.tech
PUBLIC_ANALYTICS_URL=https://taichan-analytics-staging.asqara.tech
PUBLIC_SITE_URL=http://localhost:4321
```

API staging sudah mengizinkan CORS untuk `http://localhost:4321`
(`authorization`, `idempotency-key`, `x-guest-token`).

## Skrip

| Perintah            | Fungsi                                                  |
| ------------------- | ------------------------------------------------------- |
| `bun run dev`       | Dev server Astro                                        |
| `bun run build`     | Build produksi                                          |
| `bun run start`     | Jalankan hasil build                                    |
| `bun run typecheck` | `astro check` (Astro + React)                           |
| `bun run test`      | Unit test (`bun test`)                                  |
| `bun run check`     | typecheck + test + build — wajib lolos sebelum commit   |
| `bun run types`     | Regenerate tipe dari `specs/*.json`                     |

## Tipe API

`src/lib/api/schema.d.ts` dan `src/lib/api/analytics.d.ts` **digenerate**, jangan diedit manual.

```bash
bun run types
```

Sumber: `specs/api.json` (`/docs/json` API utama) dan `specs/analytics.json`
(`/openapi.json` analytics) yang disimpan di repo agar generate bisa offline.
Perbarui spec lalu jalankan `bun run types` bila kontrak berubah.

## Halaman

| Route             | Akses             | Isi                                                                 |
| ----------------- | ----------------- | ------------------------------------------------------------------- |
| `/login`          | publik            | Login staf (Bearer token di localStorage), ilustrasi `logo-login.svg` |
| `/kasir`          | owner & kasir     | Katalog menu + stok, keranjang, buat pesanan, QR & link antrean      |
| `/dapur`          | owner & kasir     | Pesanan FIFO, majukan tahap, catat pembayaran, centang pelengkap     |
| `/rekap`          | owner & kasir     | `GET /v1/reports/daily`: KPI, rincian, tabel transaksi, ekspor CSV   |
| `/dasbor`         | owner             | Analytics: KPI, tren, menu, jam ramai, kanal, operasional, CSV       |
| `/stok`           | owner             | Stok harian per tanggal (`GET/PUT/DELETE /v1/stocks/{date}`)         |
| `/meja`           | owner             | CRUD meja, aktif/nonaktif, putar token, cetak QR meja                |
| `/kelola`         | owner             | Pengguna, pelengkap bungkus, masalah pembayaran, ganti password      |
| `/antrean`        | publik            | Lacak pesanan (`GET /v1/queue/orders/{id}`), progres 4 tahap         |
| `/layar`          | publik            | Papan antrean TV (`GET /v1/queue/board`), autorefresh                 |
| `/qr/[qrToken]`   | publik            | Pesan mandiri dari meja: katalog, keranjang, QRIS, "Pesanan Saya"    |

Aturan yang dipegang UI:

- Uang selalu integer rupiah, ditampilkan lewat `rupiah()` (`id-ID`, tanpa desimal).
- Tanggal bisnis = tanggal WIB (`todayWib()`, `addDays()`), bukan UTC.
- 401 → diarahkan ke `/login`; 429 → pesan "tunggu sebentar".
- `409 STALE_STATE` di `/dapur` → data di-refresh otomatis.
- Error API `{ error: { code, message } }` ditampilkan apa adanya (Bahasa Indonesia).

## Struktur

```text
specs/                   OpenAPI JSON (sumber generate tipe)
src/lib/api/             client fetch bertipe (openapi-fetch) + schema hasil generate
src/lib/                 session, format rupiah/tanggal, keranjang, CSV, link, guest token
src/components/app/      providers, auth gate, nav, QR, state loading/empty/error
src/components/ui/       komponen shadcn/ui
src/features/<domain>/   satu folder per halaman (logika UI)
src/pages/               route Astro (island React `client:only`)
```

Provider React dipasang per island halaman (`ProtectedPage` / `Providers` di
`src/features/pages.tsx`) karena Astro menghidrasi tiap island terpisah dan tetap
merender slot `client:only` saat prerender.

## Akun uji (staging/dev)

`owner` / `kating123`, `kasir1` / `kating123`, `kasir2` / `kating123`.
Kredensial demo — ganti sebelum dipakai sungguhan.
