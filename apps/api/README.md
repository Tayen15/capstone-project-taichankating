# API (`apps/api`)

Elysia + Drizzle + PostgreSQL untuk kasir, antrean, QR meja, pembayaran (Ngonlenin), dan laporan Taichan Kating.

- **Docs interaktif:** `http://localhost:3000/docs` (Scalar) · spesifikasi `GET /docs/json`
- **Referensi lengkap (dibuat dari kode):** [`docs/api-reference.md`](../../docs/api-reference.md) · [`docs/openapi.json`](../../docs/openapi.json)
- **Aturan lintas tim** (auth, error, alur status, webhook, definisi angka): [`docs/api-contract.md`](../../docs/api-contract.md)

## Arsitektur

```text
src/
├── app.ts              createApp(): error handler, security headers, CORS, OpenAPI, modul /v1
├── index.ts            server: env, migrasi opsional, job rekonsiliasi pembayaran, graceful shutdown
├── env.ts              konfigurasi + validasi (menolak setelan tidak aman di production)
├── context.ts          dependensi bersama (db, auth, gateway, config)
├── db/
│   ├── schema.ts       cermin tabel SQL untuk query bertipe (Drizzle)
│   ├── sql.ts          pembungkus fungsi transaksi SQL (create_order, apply_payment_event, …)
│   ├── client.ts       koneksi postgres-js, migrasi + baseline DB yang sudah berisi skema
│   ├── migrate.ts      bun run db:migrate
│   └── seed.ts         bun run db:seed (seed/*.sql)
├── lib/
│   ├── auth.ts         token HS256, bcrypt, macro `auth: [roles]`
│   ├── security.ts     rate limiter, perbandingan waktu-konstan, security headers, IP klien
│   ├── payment-gateway.ts  klien Ngonlenin + verifikasi webhook + provider mock
│   ├── errors.ts       AppError, pemetaan error Postgres → HTTP, format error + requestId
│   └── schema.ts       helper TypeBox (tEnum, Uuid, IsoDate, Rupiah, Paginated, …)
└── modules/            auth · menus · orders (+queue) · qr · payments (+webhook) · tables · stocks · reports · wa · health
drizzle/                migrasi SQL (0000 = skema taichan_kating_full.sql: tabel, trigger, fungsi, view)
seed/                   01_master.sql (menu, meja, akun uji) · 02_dummy.sql (2.600 pesanan dummy)
test/                   bun test + PGlite (Postgres in-process, tanpa Docker)
scripts/export-openapi.ts   docs/openapi.json + docs/api-reference.md
```

Prinsip:

1. **Aturan bisnis di database.** Pesanan, tahapan, pembayaran, stok, dan nomor antrean hanya diubah lewat fungsi SQL (`src/db/sql.ts`). Fungsi itu atomik, mengunci baris dengan urutan tetap (orders → payments), idempoten, dan menolak urutan yang salah dengan pesan Bahasa Indonesia yang diteruskan ke klien.
2. **Status diturunkan**, tidak disimpan: `deriveOrderStatus()` / `derivePaymentStatus()` di `@taichan/shared`.
3. **Klien tidak pernah dipercaya** untuk harga, total, nomor antrean, atau status pembayaran.
4. **Setiap route terdokumentasi**: `operationId`, `summary`, `tags`, skema request/response, keamanan. `test/openapi.test.ts` gagal kalau ada yang terlewat.

## Menjalankan

```bash
cp .env.example .env            # di root repo; isi AUTH_SECRET (openssl rand -hex 32)
bun install
bun run db:up                   # Postgres lokal (Docker)
bun run db:migrate              # skema + fungsi + view
bun run db:seed                 # master data + 2.600 pesanan dummy
bun run dev                     # http://localhost:3000/docs
```

Login uji (seed, **hanya dev**): `owner` / `kasir1` / `kasir2`, password `kating123`.

| Perintah (dari root)                            | Fungsi                                                                                                |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `bun run dev`                                   | Server dengan watch, baca `.env` root                                                                 |
| `bun run --filter @taichan/api test`            | 56+ test (PGlite, tanpa Docker)                                                                       |
| `bun run db:migrate`                            | Migrasi. DB yang sudah berisi skema (mis. dimuat dari `taichan_kating_full.sql`) otomatis di-baseline |
| `bun run db:seed`                               | Master + dummy. Dummy dilewati kalau `orders` sudah berisi data. `-- --master-only` untuk production  |
| `bun run db:generate -- --custom --name <nama>` | Migrasi SQL baru (tulis SQL sendiri, lalu sesuaikan `schema.ts`)                                      |
| `bun run openapi:export`                        | Tulis `docs/openapi.json` & `docs/api-reference.md` (wajib setelah ubah endpoint)                     |

Variabel lingkungan lengkap ada di [`.env.example`](../../.env.example). Yang wajib di production: `DATABASE_URL`, `AUTH_SECRET` (≥32 karakter), `PAYMENT_PROVIDER=ngonlenin` + `NGONLENIN_MERCHANT_ID`, `NGONLENIN_API_KEY`, `NGONLENIN_WEBHOOK_SECRET`, `CORS_ORIGINS`, `TRUST_PROXY=true` kalau di belakang proxy.

## Keamanan (ringkas)

| Ancaman                     | Penanganan                                                                                                             |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Webhook palsu / replay      | HMAC waktu-konstan, status selalu dikonfirmasi ke API Ngonlenin, dedupe event, cek nominal, payload ≤64 KB, rate limit |
| Pembayaran ganda / balapan  | Fungsi SQL mengunci `orders → payments`, maks 1 lunas per pesanan, sisanya `refund_required`                           |
| Brute force login           | 5 gagal / akun / 5 menit, 20 / IP / menit, pesan error seragam, hash dummy anti user-enumeration                       |
| Token bocor / akun keluar   | Token pendek (12 jam), dicek ulang ke DB setiap request; nonaktif / ganti password langsung mencabut                   |
| Akses tanpa hak             | Macro `auth` per route (owner / kasir / bot), dicek sebelum validasi body                                              |
| Spam QR meja                | Token acak + rotate, batas pesanan belum dibayar per meja, auto-batal, rate limit per IP & meja                        |
| Kebocoran data pribadi      | Layar & posisi antrean publik tanpa nomor WA; token QR hanya untuk owner                                               |
| Setelan salah di production | `env.ts` menolak start: secret lemah, auth mati, provider mock, CORS `*`                                               |

Cara menambah endpoint: [`.claude/skills/add-api-endpoint/SKILL.md`](../../.claude/skills/add-api-endpoint/SKILL.md).
