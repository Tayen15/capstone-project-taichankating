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
- Tanpa autentikasi untuk MVP (dipakai di jaringan warung). Jangan taruh data pribadi di query string.
- Error selalu berbentuk:

  ```json
  { "error": { "code": "ORDER_UNPAID", "message": "Pesanan belum lunas. Catat pembayaran dulu." } }
  ```

  `details` opsional, hanya ada kalau ada info tambahan (mis. field yang salah).

| HTTP | `code`                             | Kapan                                                            |
| ---- | ---------------------------------- | ---------------------------------------------------------------- |
| 400  | `BAD_REQUEST`                      | Body bukan JSON                                                  |
| 404  | `NOT_FOUND`                        | Data/route tidak ada                                             |
| 409  | `MENU_EXISTS`                      | ID menu sudah dipakai                                            |
| 409  | `INVALID_STATUS_TRANSITION`        | Lompat status yang tidak boleh                                   |
| 409  | `ORDER_UNPAID`                     | Ubah ke `selesai` padahal belum lunas                            |
| 409  | `ORDER_CANCELLED` / `ALREADY_PAID` | Catat bayar untuk pesanan batal / sudah lunas                    |
| 409  | `NOT_TAKEAWAY`                     | Checklist bumbu untuk pesanan makan di tempat                    |
| 422  | `VALIDATION`                       | Body/query tidak sesuai skema. `details` = `[{ path, message }]` |
| 422  | `MENU_UNAVAILABLE`                 | Menu tidak ada / tidak aktif. `details.menuIds`                  |
| 422  | `INVALID_RANGE` / `RANGE_TOO_LONG` | Rentang laporan salah / lebih dari 366 hari                      |
| 500  | `INTERNAL`                         | Bug server                                                       |

Klien cukup menampilkan `message` (sudah Bahasa Indonesia) dan bercabang dengan `code`, bukan dengan teks.

## Endpoint

| Method | Path                        | operationId             | Dipakai oleh                                                         |
| ------ | --------------------------- | ----------------------- | -------------------------------------------------------------------- |
| GET    | `/health`                   | getHealth               | Deploy healthcheck. 503 kalau DB mati                                |
| GET    | `/v1/menus`                 | listMenus               | Kasir, bot, DS. `?category=sate`, `?includeInactive=true`            |
| POST   | `/v1/menus`                 | createMenu              | Owner                                                                |
| PATCH  | `/v1/menus/{id}`            | updateMenu              | Owner: harga, nama, aktif/nonaktif                                   |
| GET    | `/v1/orders`                | listOrders              | Dapur. `?date=2026-12-04&status=antre&status=diproses`, urut FIFO    |
| POST   | `/v1/orders`                | createOrder             | Kasir, bot Telegram/WA                                               |
| GET    | `/v1/orders/{id}`           | getOrder                | Semua                                                                |
| PATCH  | `/v1/orders/{id}/status`    | updateOrderStatus       | Dapur                                                                |
| POST   | `/v1/orders/{id}/payments`  | recordPayment           | Kasir/dapur                                                          |
| PATCH  | `/v1/orders/{id}/checklist` | updateTakeawayChecklist | Dapur (bungkus/pickup)                                               |
| GET    | `/v1/queue/board`           | getQueueBoard           | Layar TV                                                             |
| GET    | `/v1/queue/{id}`            | getQueueTicket          | Pembeli, bot (`ordersAhead`)                                         |
| GET    | `/v1/reports/daily`         | getDailyReport          | Rekap harian (T36). `?date=` default hari ini                        |
| GET    | `/v1/reports/summary`       | getSalesSummary         | Dasbor (T37). `?from=&to=` default 30 hari terakhir yang ada datanya |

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
- `source` default `kasir`. Bot wajib mengisi `telegram` atau `whatsapp`.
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

## Definisi angka

Dipakai sama persis oleh notebook DS (`ds/`), endpoint laporan, halaman Rekap, dan Dasbor. Test API memastikan hasil endpoint sama dengan `ds/output/*.csv` untuk setiap hari data.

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

Bagian ini sudah final dari sisi DS. Selama aplikasi belum dipakai di warung, data penjualan adalah data sintetis dari `ds/generate_data.py`. Begitu ada transaksi nyata, sumber kebenaran pindah ke database lewat endpoint laporan; nama kolom dan definisi angka tetap sama.

| File                               | Dipakai oleh                                 | Isi                                                                            |
| ---------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------ |
| `ds/data/menus.csv`                | Seed API, katalog awal Gen AI                | `menu_id`, `menu_name`, `category`, `price`, `is_active`                       |
| `ds/data/orders.csv`               | Seed API                                     | Pesanan; sengaja berisi masalah data untuk latihan cleaning (lihat dictionary) |
| `ds/data/order_details.csv`        | Seed API                                     | Item per pesanan                                                               |
| `ds/data/payments.csv`             | Seed API                                     | Pembayaran lunas                                                               |
| `ds/output/rekap_harian.csv`       | Test API, acuan Rekap (T36) dan Dasbor (T37) | `tanggal`, `pesanan`, `penjualan`, `rata_rata_transaksi`                       |
| `ds/output/penjualan_per_menu.csv` | Test API                                     | Porsi dan penjualan per menu                                                   |
| `ds/output/pesanan_per_jam.csv`    | Test API                                     | Rata-rata pesanan per jam                                                      |

- Kolom lengkap: [`ds/data/DATA_DICTIONARY.md`](../ds/data/DATA_DICTIONARY.md). Mengubah nama kolom = perubahan kontrak.
- Tim Gen AI mengambil daftar menu dari `GET /v1/menus` saat runtime. `menus.csv` hanya untuk melatih atau menguji model tanpa API.
- Usulan: dataset chat berlabel intent (T24) dan FAQ disimpan di `ai/data/`, dengan label intent sesuai daftar di bagian _Layanan AI_. Tim Gen AI yang memutuskan.

## Bot Telegram / WhatsApp (T35)

Bot adalah klien biasa dari API ini. Bot **tidak** menulis ke database langsung. Kode: [`bot/`](../bot/README.md).

```text
chat pembeli ─► bot ─► layanan AI (/v1/intent, /v1/extract-order)
                  │
                  └──► API: GET /v1/menus, POST /v1/orders (source=whatsapp|telegram), GET /v1/queue/{id}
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

Field tambahan T31 (aditif): `outOfScope` (boolean, default `false`; `true` = bot menolak dengan sopan, `order` selalu `null`) dan `engine` (`gemini` atau `rules`). Kalau Gemini gagal/kuota habis, layanan memakai ekstraktor aturan, jadi respons tetap `200`.

Aturan:

- Layanan AI tidak memanggil API pesanan; bot yang memanggil setelah pembeli konfirmasi.
- Error memakai bentuk yang sama: `{ "error": { "code", "message", "details"? } }`.
- Sesuai Playbook: model utama (intent) dilatih tim sendiri dari data DS, bukan model siap pakai atau API ChatGPT/LLM pihak ketiga. Gemini hanya dipakai sebagai fitur tambahan generatif untuk ekstraksi pesanan (T31), dengan cadangan aturan.

## Klien yang dibuat dari kontrak

| Bahasa               | Cara                                                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| TypeScript (web)     | Eden Treaty: `treaty<App>(url)` di `apps/web/src/lib/api.ts`. Tipe ikut berubah saat kode API berubah, tanpa generate. |
| Python (bot, AI, DS) | `pipx run openapi-python-client generate --path docs/openapi.json` atau cukup `httpx` + skema di atas                  |
| Lainnya              | Import `docs/openapi.json` ke Postman / Bruno / Insomnia                                                               |

Setiap perubahan endpoint: ubah kode → `bun run openapi:export` → commit `docs/openapi.json` di PR yang sama. CI gagal kalau file ini tidak sinkron.
