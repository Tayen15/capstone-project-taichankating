# Kontrak API — Full-Stack, Gen AI, DS (T15)

Status: **disepakati bersama** Irfan (Full-Stack), Firtiansyah (Gen AI), Rafa (DS). Bagian _Definisi angka_, _Data dari DS_, dan _Layanan AI_ sudah final.

Sumber kebenaran adalah kode. Spesifikasi mesin ada di [`openapi.json`](./openapi.json) (dibuat dari kode, dicek CI). Dokumen ini menjelaskan aturan yang tidak terlihat dari skema saja.

| Lingkungan | Base URL                | Dokumentasi interaktif          |
| ---------- | ----------------------- | ------------------------------- |
| Lokal      | `http://localhost:3000` | `http://localhost:3000/openapi` |
| Deploy     | isi setelah T38         | `<base>/openapi`                |

Semua endpoint bisnis di bawah prefix `/v1`. Perubahan yang merusak klien (hapus field, ganti arti) = prefix baru `/v2`, bukan ubah `/v1`.

## Aturan umum

- JSON, `camelCase`. Uang = **integer rupiah** (`25000`, bukan `"Rp 25.000"`).
- Tanggal bisnis = tanggal **WIB** (`Asia/Jakarta`), format `YYYY-MM-DD`. Waktu = ISO 8601 UTC (`2026-12-04T13:14:00.000Z`).
- Autentikasi opsional lewat env `AUTH_REQUIRED` (default `false` agar klien web MVP tetap berjalan tanpa login). Saat `AUTH_REQUIRED=true`, staf memakai `Authorization: Bearer <token>` (dari `POST /v1/auth/login`) dan bot memakai header `x-api-key` (`SERVICE_API_KEY`, role `service`). Jangan taruh data pribadi di query string.
- Error selalu berbentuk:

  ```json
  { "error": { "code": "ORDER_UNPAID", "message": "Pesanan belum lunas. Catat pembayaran dulu." } }
  ```

  `details` opsional, hanya ada kalau ada info tambahan (mis. field yang salah).

| HTTP | `code`                                 | Kapan                                                            |
| ---- | -------------------------------------- | ---------------------------------------------------------------- |
| 400  | `BAD_REQUEST`                          | Body bukan JSON / payload webhook tidak valid                    |
| 401  | `UNAUTHORIZED` / `INVALID_CREDENTIALS` | Belum login / username atau password salah                       |
| 403  | `FORBIDDEN`                            | Role tidak punya akses ke endpoint                               |
| 404  | `NOT_FOUND`                            | Data/route tidak ada / token QR meja tidak aktif                 |
| 409  | `MENU_EXISTS`                          | ID menu sudah dipakai                                            |
| 409  | `USERNAME_EXISTS` / `TABLE_EXISTS`     | Username atau kode meja sudah dipakai                            |
| 409  | `LAST_OWNER`                           | Mencoba menonaktifkan / menurunkan role owner terakhir           |
| 409  | `OUT_OF_STOCK` / `STOCK_BELOW_USED`    | Stok harian tidak cukup / stok baru di bawah jumlah terjual      |
| 409  | `TABLE_PENDING_LIMIT`                  | Meja melebihi batas checkout menunggu bayar                      |
| 409  | `CHECKOUT_NOT_PENDING`                 | Checkout QR sudah dibayar, kedaluwarsa, atau dibatalkan          |
| 409  | `CLIENT_REQUEST_CONFLICT`              | `clientRequestId` sudah dipakai di meja lain                     |
| 409  | `NOT_REFUNDABLE`                       | Pembayaran gateway tidak butuh refund / sudah di-refund          |
| 409  | `INVALID_STATUS_TRANSITION`            | Lompat status yang tidak boleh                                   |
| 409  | `ORDER_UNPAID`                         | Ubah ke `selesai` padahal belum lunas                            |
| 409  | `ORDER_CANCELLED` / `ALREADY_PAID`     | Catat bayar untuk pesanan batal / sudah lunas                    |
| 409  | `NOT_TAKEAWAY`                         | Checklist bumbu untuk pesanan makan di tempat                    |
| 422  | `VALIDATION`                           | Body/query tidak sesuai skema. `details` = `[{ path, message }]` |
| 422  | `MENU_UNAVAILABLE`                     | Menu tidak ada / tidak aktif. `details.menuIds`                  |
| 422  | `INTENT_INBOUND_ONLY`                  | Pesan WhatsApp `outbound` tidak boleh mengirim `intent`          |
| 422  | `INVALID_RANGE` / `RANGE_TOO_LONG`     | Rentang laporan salah / lebih dari 366 hari                      |
| 500  | `INTERNAL`                             | Bug server                                                       |

Klien cukup menampilkan `message` (sudah Bahasa Indonesia) dan bercabang dengan `code`, bukan dengan teks.

## Endpoint

| Method | Path                               | operationId                | Dipakai oleh                                                                      |
| ------ | ---------------------------------- | -------------------------- | --------------------------------------------------------------------------------- |
| GET    | `/health`                          | getHealth                  | Deploy healthcheck. 503 kalau DB mati                                             |
| GET    | `/v1/menus`                        | listMenus                  | Kasir, bot, DS. `?category=sate`, `?includeInactive=true`                         |
| POST   | `/v1/menus`                        | createMenu                 | Owner                                                                             |
| PATCH  | `/v1/menus/{id}`                   | updateMenu                 | Owner: harga, nama, aktif/nonaktif                                                |
| GET    | `/v1/orders`                       | listOrders                 | Dapur. `?date=2026-12-04&status=antre&status=diproses`, urut FIFO                 |
| POST   | `/v1/orders`                       | createOrder                | Kasir, bot Telegram/WA                                                            |
| GET    | `/v1/orders/{id}`                  | getOrder                   | Semua                                                                             |
| PATCH  | `/v1/orders/{id}/status`           | updateOrderStatus          | Dapur                                                                             |
| POST   | `/v1/orders/{id}/payments`         | recordPayment              | Kasir/dapur                                                                       |
| PATCH  | `/v1/orders/{id}/checklist`        | updateTakeawayChecklist    | Dapur (bungkus/pickup)                                                            |
| GET    | `/v1/queue/board`                  | getQueueBoard              | Layar TV                                                                          |
| GET    | `/v1/queue/{id}`                   | getQueueTicket             | Pembeli, bot (`ordersAhead`)                                                      |
| GET    | `/v1/reports/daily`                | getDailyReport             | Owner: Rekap harian (T36). `?date=` default hari ini                              |
| GET    | `/v1/reports/summary`              | getSalesSummary            | Owner: Dasbor (T37). `?from=&to=` default 30 hari terakhir yang ada datanya       |
| POST   | `/v1/auth/login`                   | login                      | Publik: login kasir / owner, kembalikan bearer token                              |
| POST   | `/v1/auth/logout`                  | logout                     | Hapus sesi bearer token saat ini                                                  |
| GET    | `/v1/auth/me`                      | getMe                      | Staf login: profil dari bearer token (401 jika tanpa token)                       |
| GET    | `/v1/users`                        | listUsers                  | Owner: daftar akun internal                                                       |
| POST   | `/v1/users`                        | createUser                 | Owner: tambah akun kasir/owner                                                    |
| PATCH  | `/v1/users/{id}`                   | updateUser                 | Owner: ubah profil/role/password/aktif                                            |
| GET    | `/v1/stocks`                       | listStocks                 | Kasir/Owner: daftar stok harian (`?date=`)                                        |
| PUT    | `/v1/stocks/{menuId}`              | upsertStock                | Kasir/Owner: atur/ubah stok harian menu                                           |
| DELETE | `/v1/stocks/{menuId}`              | deleteStock                | Kasir/Owner: hapus batas stok harian menu                                         |
| GET    | `/v1/tables/by-token/{qrToken}`    | getTableByToken            | Publik: validasi QR meja untuk self-order                                         |
| GET    | `/v1/tables`                       | listTables                 | Owner: daftar meja & token QR                                                     |
| POST   | `/v1/tables`                       | createTable                | Owner: tambah meja                                                                |
| PATCH  | `/v1/tables/{id}`                  | updateTable                | Owner: ubah kapasitas / status aktif meja                                         |
| POST   | `/v1/tables/{id}/rotate-qr`        | rotateTableQr              | Owner: ganti token QR meja                                                        |
| POST   | `/v1/checkouts`                    | createCheckout             | Publik: buat checkout QR meja (idempoten by `clientRequestId`)                    |
| GET    | `/v1/checkouts`                    | listGuestCheckouts         | Publik: daftar checkout perangkat hari ini (`?guestToken=`)                       |
| GET    | `/v1/checkouts/{id}`               | getCheckout                | Publik: detail checkout QR meja                                                   |
| POST   | `/v1/checkouts/{id}/pay`           | payCheckoutAtCashier       | Kasir/Owner: bayar checkout QR di kasir (`tunai` / `qris`)                        |
| POST   | `/v1/payments/webhook/{provider}`  | handlePaymentWebhook       | Publik: webhook gateway (verifikasi HMAC `x-ngonlenin-signature` / `x-signature`) |
| POST   | `/v1/payments/gateway/{id}/sync`   | syncGatewayPayment         | Publik: cek & sinkronkan status pembayaran ke gateway Ngonlenin                   |
| POST   | `/v1/payments/mock/{ref}/simulate` | simulateMockPayment        | Publik (khusus `PAYMENT_PROVIDER=mock`): simulasi status gateway                  |
| GET    | `/v1/payments/issues`              | listPaymentIssues          | Owner: daftar masalah pembayaran / refund tertunda                                |
| PATCH  | `/v1/payments/gateway/{id}/refund` | markGatewayPaymentRefunded | Owner: tandai pembayaran sudah di-refund                                          |
| POST   | `/v1/wa/messages`                  | logWaMessage               | Bot/Kasir/Owner: catat log pesan WhatsApp + intent (idempoten)                    |
| GET    | `/v1/wa/messages`                  | listWaMessages             | Owner: riwayat pesan WhatsApp (`?phone=&orderId=&limit=`)                         |

### Matriks role (`AUTH_REQUIRED=true`)

| Role                    | Akses                                                                                                                                                                                    |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Publik (tanpa login)    | `GET /health`, `GET /v1/menus`, `/v1/queue/*`, `GET /v1/orders/{id}`, `GET /v1/tables/by-token/*`, `/v1/checkouts` (`POST`/`GET`), webhook & mock simulate, `/v1/auth/login` & `/logout` |
| `service` (`x-api-key`) | `POST /v1/orders`, `POST /v1/wa/messages`                                                                                                                                                |
| `kasir`                 | Semua akses `service` + `GET /v1/orders`, status/pembayaran/checklist pesanan, `/v1/stocks/*`, `POST /v1/checkouts/{id}/pay`                                                             |
| `owner`                 | Semua endpoint (termasuk menu, laporan, `/v1/users/*`, `/v1/tables/*`, `/v1/payments/issues`, refund, `GET /v1/wa/messages`)                                                             |

Bentuk field lengkap: lihat `components.schemas` di `openapi.json` (`Order`, `OrderCreate`, `QueueTicket`, `DailyReport`, `SalesSummary`, dst.).

## Pesanan

### Membuat pesanan

```http
POST /v1/orders
Content-Type: application/json

{
  "customerName": "Raka / Meja 04",
  "source": "kasir",
  "type": "makan_di_tempat",
  "items": [
    { "menuId": "M04", "quantity": 2, "spiceLevel": "pedas", "sambalDipisah": true },
    { "menuId": "M07", "quantity": 2 }
  ],
  "payment": { "method": "qris" }
}
```

- Harga diambil dari database, **bukan** dari klien. Klien tidak mengirim harga atau total.
- `source` default `kasir`. Bot wajib mengisi `telegram` atau `whatsapp`. Pesanan dari checkout QR meja otomatis tercatat dengan `source = qr_meja` (penambahan nilai enum, kompatibel dengan klien lama).
- `spiceLevel` hanya untuk menu kategori `sate`; default `sedang`.
- `payment` diisi kalau langsung bayar; kosong = `belum_bayar`.
- Respons `201` berisi `Order` lengkap, termasuk `queueNumber` (mulai dari 1 tiap tanggal bisnis) dan `code` (`TK-20261204-007`).
- Nomor antrean aman dari tabrakan walau dua kasir/bot membuat pesanan bersamaan.

### Alur status

```text
antre ──► diproses ──► siap ──► selesai
  │           │
  └───────────┴──► dibatalkan
```

- Hanya maju satu langkah, kecuali batal (dari `antre` atau `diproses`).
- `selesai` butuh `paymentStatus = lunas`.
- `ordersAhead` di tiket = pesanan `antre`/`diproses` hari yang sama dengan nomor lebih kecil.

## Stok harian (opsional)

- Menu tanpa baris di `daily_stocks` untuk tanggal bisnis dianggap stok tak terbatas.
- Jika stok diatur (`PUT /v1/stocks/{menuId}`), setiap pesanan baru atau checkout QR mengurangi `remainingStock` secara atomik; jika kurang, API menolak dengan `409 OUT_OF_STOCK` dan nomor antrean tidak terloncat.
- Pembatalan pesanan atau kedaluwarsa checkout hanya mengembalikan stok untuk item yang saat pemesanan memang memesan stok (`stockReserved`).

## QR meja & checkout

```text
scan QR (/v1/tables/by-token/{qrToken})
  └─► POST /v1/checkouts (status: menunggu_bayar, belum masuk antrean)
        ├─► webhook / simulasi PAID ─► checkout lunas ─► order (source=qr_meja, antre)
        ├─► POST /v1/checkouts/{id}/pay (bayar di kasir) ─► order (source=qr_meja, antre)
        └─► lewat batas waktu (TTL) ─► status: kedaluwarsa, stok dikembalikan
```

- Idempoten berdasarkan `clientRequestId` (submit ulang untuk meja yang sama mengembalikan `200` dengan checkout yang sama).
- Maksimal checkout `menunggu_bayar` per meja dibatasi `CHECKOUT_MAX_PENDING_PER_TABLE` (default 3).

## Webhook payment gateway

- Endpoint `POST /v1/payments/webhook/{provider}` membaca body mentah dan memverifikasi HMAC-SHA256 di header `x-ngonlenin-signature` (atau `x-signature`, mendukung prefix `sha256=` dan rotasi `x-ngonlenin-signature-next`) memakai `PAYMENT_WEBHOOK_SECRET`.
- Untuk `PAYMENT_PROVIDER=ngonlenin`, `POST /v1/checkouts` memanggil `POST /merchants/{merchantId}/external/payments/` (`method: qris`), dan `POST /v1/payments/gateway/{id}/sync` mengecek status lewat `GET /merchants/{merchantId}/external/payments/{orderReference}`.
- Event dicatat append-only di `payment_events` dengan deduplikasi `(provider, dedupeKey)` dan selalu membalas `200 { result }` untuk event yang terbaca (`applied`, `applied_late`, `duplicate_event`, `invalid_signature`, `unknown_payment`, `amount_mismatch`, `refund_required`, `no_change`, `ignored_stale`, `ignored_final`).
- Pembayaran `PAID` yang masuk setelah checkout batal/kedaluwarsa atau sudah lunas ditandai `refund_required` (muncul di `GET /v1/payments/issues`) tanpa membuat pesanan ganda.

## Log pesan WhatsApp

- `POST /v1/wa/messages` mencatat pesan `inbound` / `outbound` secara idempoten berdasarkan `waMessageId` (`201` baru, `200` duplikat).
- `intent` dan `intentConfidence` hanya boleh dikirim untuk pesan `inbound` (`422 INTENT_INBOUND_ONLY` untuk `outbound`).

## Definisi angka

Dipakai sama persis oleh endpoint laporan, halaman Rekap, Dasbor, dan DS (`ds/`). Test API memastikan hasil endpoint sama dengan `apps/api/test/fixtures/*.csv` untuk setiap hari data.

| Angka               | Definisi                                                                                                         |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Pesanan dihitung    | `status ≠ dibatalkan` **dan** `paymentStatus = lunas`                                                            |
| Omzet               | Σ `totalPrice` pesanan dihitung                                                                                  |
| Rata-rata transaksi | Omzet ÷ pesanan dihitung (dibulatkan)                                                                            |
| Porsi menu          | Σ `quantity` item dari pesanan dihitung                                                                          |
| Jam                 | Jam WIB dari `createdAt`                                                                                         |
| Tanggal             | `businessDate` (tanggal WIB saat pesanan dibuat)                                                                 |
| Pertumbuhan omzet   | (omzet periode − omzet periode sebelumnya yang sama panjang) ÷ omzet sebelumnya × 100; `null` kalau sebelumnya 0 |

Belum bayar dan batal ditampilkan terpisah (`unpaidOrders`, `cancelledOrders`), tidak masuk omzet.

## Data dari DS

DS (`ds/`) sekarang membaca database SQL `taichan_kating` (`taichan_kating_full.sql`) lewat notebook dan layanan analytics read-only [`ds/api`](../ds/api/README.md). CSV sintetis lama dipindah ke `apps/api` dan hanya dipakai di sana; isinya tidak berubah.

| File                                            | Dipakai oleh                                 | Isi                                                                            |
| ----------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------ |
| `apps/api/seed/menus.csv`                       | Seed API, katalog awal Gen AI                | `menu_id`, `menu_name`, `category`, `price`, `is_active`                       |
| `apps/api/seed/orders.csv`                      | Seed API                                     | Pesanan; sengaja berisi masalah data untuk latihan cleaning (lihat dictionary) |
| `apps/api/seed/order_details.csv`               | Seed API                                     | Item per pesanan                                                               |
| `apps/api/seed/payments.csv`                    | Seed API                                     | Pembayaran lunas                                                               |
| `apps/api/test/fixtures/rekap_harian.csv`       | Test API, acuan Rekap (T36) dan Dasbor (T37) | `tanggal`, `pesanan`, `penjualan`, `rata_rata_transaksi`                       |
| `apps/api/test/fixtures/penjualan_per_menu.csv` | Test API                                     | Porsi dan penjualan per menu                                                   |
| `apps/api/test/fixtures/pesanan_per_jam.csv`    | Test API                                     | Rata-rata pesanan per jam                                                      |

- Kolom lengkap: [`apps/api/seed/DATA_DICTIONARY.md`](../apps/api/seed/DATA_DICTIONARY.md). Mengubah nama kolom = perubahan kontrak.
- Tim Gen AI mengambil daftar menu dari `GET /v1/menus` saat runtime. `menus.csv` hanya untuk melatih atau menguji model tanpa API.
- Usulan: dataset chat berlabel intent (T24) dan FAQ disimpan di `ai/data/`, dengan label intent sesuai daftar di bagian _Layanan AI_. Tim Gen AI yang memutuskan.

## Bot Telegram / WhatsApp (T35)

Bot adalah klien biasa dari API ini. Bot **tidak** menulis ke database langsung.

```text
chat pembeli ─► bot ─► layanan AI (/v1/intent, /v1/extract-order)
                  │
                  └──► API: GET /v1/menus, POST /v1/orders (source=telegram), GET /v1/queue/{id}
```

1. Ambil menu aktif dari `GET /v1/menus` (cache ±5 menit), kirim ke layanan AI sebagai katalog.
2. Kalau intent `pesan`, ekstrak item → tampilkan ringkasan ke pembeli → setelah pembeli konfirmasi, `POST /v1/orders`.
3. Balas dengan nomor antrean dan link `https://<web>/antrean?order=<id>`.
4. Kalau API membalas `422 MENU_UNAVAILABLE`, tawarkan menu lain dari `details.menuIds`.

## Layanan AI (`ai/`, T30–T31)

FastAPI terpisah, port `8000`. Spesifikasi otomatis di `/docs` (Swagger) dan `/openapi.json`. Skema Pydantic ada di `ai/app/schemas.py`.

| Method | Path                | Isi                                                     |
| ------ | ------------------- | ------------------------------------------------------- |
| GET    | `/health`           | `{ status, modelLoaded }`. 503 kalau model belum dimuat |
| POST   | `/v1/intent`        | Klasifikasi pesan chat                                  |
| POST   | `/v1/extract-order` | Ubah chat jadi draf `OrderCreate`                       |

```jsonc
// POST /v1/intent
{ "text": "kak taichan crispy 2 pedes ya, bungkus" }
// 200
{ "intent": "pesan", "confidence": 0.93, "outOfScope": false }
```

Intent awal: `pesan`, `tanya_menu`, `tanya_harga`, `tanya_jam_buka`, `cek_antrean`, `sapaan`, `di_luar_konteks`. Label final mengikuti dataset T24. Kalau `outOfScope = true`, bot menolak dengan sopan (syarat checklist: minimal 10 pertanyaan uji di luar konteks).

```jsonc
// POST /v1/extract-order
{
  "text": "kak taichan crispy 2 pedes ya, bungkus",
  "menus": [{ "id": "M04", "name": "Taichan Crispy", "category": "sate" }]
}
// 200 — bentuknya sengaja sama dengan body POST /v1/orders
{
  "order": {
    "type": "bungkus",
    "items": [{ "menuId": "M04", "quantity": 2, "spiceLevel": "pedas" }]
  },
  "unmatched": [],
  "confidence": 0.88
}
```

Aturan:

- Layanan AI tidak memanggil API pesanan; bot yang memanggil setelah pembeli konfirmasi.
- Error memakai bentuk yang sama: `{ "error": { "code", "message", "details"? } }`.
- Sesuai Playbook: model utama dilatih tim sendiri dari data DS, bukan model siap pakai atau API ChatGPT/LLM pihak ketiga.

## Klien yang dibuat dari kontrak

| Bahasa               | Cara                                                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| TypeScript (web)     | Eden Treaty: `treaty<App>(url)` di `apps/web/src/lib/api.ts`. Tipe ikut berubah saat kode API berubah, tanpa generate. |
| Python (bot, AI, DS) | `pipx run openapi-python-client generate --path docs/openapi.json` atau cukup `httpx` + skema di atas                  |
| Lainnya              | Import `docs/openapi.json` ke Postman / Bruno / Insomnia                                                               |

Setiap perubahan endpoint: ubah kode → `bun run openapi:export` → commit `docs/openapi.json` di PR yang sama. CI gagal kalau file ini tidak sinkron.
