# Taichan Kating Analytics API (`ds/api`)

Layanan backend analytics untuk **dasbor penjual**. Layanan ini membaca database Postgres `taichan_kating` (skema dan data dummy dari `taichan_kating_full.sql`) dan **tidak pernah menulis**: setiap koneksi di-set read-only. Layanan ini terpisah dari `apps/api`; yang sama hanya sumber databasenya.

- Python 3.11+, FastAPI, psycopg 3.
- 20 endpoint `GET` di `/v1/analytics` + `/health`.
- **Butuh login owner**: token dari `POST /v1/auth/login` API utama (`Authorization: Bearer <token>`). `/health` dan `/docs` publik.
- Docs interaktif: `http://localhost:8001/docs` (Swagger) dan `/redoc`. Spesifikasi mesin: [`openapi.json`](./openapi.json).
- Angka sama persis dengan view SQL `v_daily_sales` dan `v_menu_sales_daily` (dicek test integrasi) dan dengan notebook [`../analisis_penjualan_taichan_kating.ipynb`](../analisis_penjualan_taichan_kating.ipynb).

## Daftar isi

- [Menjalankan](#menjalankan)
- [Aturan umum](#aturan-umum)
- [Definisi angka](#definisi-angka)
- [Endpoint](#endpoint)
- [Rancangan dasbor](#rancangan-dasbor)
- [Test](#test)
- [Struktur kode](#struktur-kode)
- [Deploy](#deploy)

## Menjalankan

Database `taichan_kating` harus sudah berisi `taichan_kating_full.sql`:

```bash
createdb taichan_kating
psql -d taichan_kating -v ON_ERROR_STOP=1 -f taichan_kating_full.sql
```

Koneksi diambil dari **`ds/.env`**, file yang sama dengan notebook (contoh: [`../.env.example`](../.env.example)). Lalu dari folder `ds/api`:

```bash
python -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/uvicorn app.main:app --env-file ../.env --reload --port 8001
```

Buka `http://localhost:8001/docs`. Di Windows, ganti `.venv/bin/` dengan `.venv\Scripts\`.

| Variabel                 | Wajib | Isi                                                                         |
| ------------------------ | ----- | --------------------------------------------------------------------------- |
| `DATABASE_URL`           | ya    | `postgresql://user:pass@host:5432/taichan_kating`                           |
| `AUTH_SECRET`            | ya    | **Sama dengan `AUTH_SECRET` API utama** (untuk memverifikasi token login)   |
| `AUTH_REQUIRED`          | tidak | `false` hanya untuk dev lokal; ditolak kalau `APP_ENV=production`           |
| `ANALYTICS_ROLES`        | tidak | Role yang boleh akses, default `owner` (mis. `owner,cashier`)               |
| `ANALYTICS_DATABASE_URL` | tidak | Kalau diisi, didahulukan daripada `DATABASE_URL`                            |
| `CORS_ORIGINS`           | tidak | Origin web yang boleh memanggil, dipisah koma. Default `:4321` dan `:5173`  |
| `DB_PREPARE`             | tidak | `false` untuk pooler Neon/Supabase mode transaction (port 6543)             |
| `DB_POOL_MAX`            | tidak | Maksimal koneksi pool, default 5                                            |

Cukup pakai user Postgres yang hanya punya hak `SELECT`.

## Aturan umum

- Semua endpoint memakai `GET`. Respons berupa JSON `camelCase`.
- **Uang** = integer rupiah (`1805000`). **Persen** = 0–100 dengan satu desimal (`35.2` artinya 35,2%). **Menit** = satu desimal.
- Kalau pembaginya 0 (misalnya periode sebelumnya kosong), persen bernilai `null`, bukan 0. Tampilkan sebagai "–".
- Setiap kode disertai label Bahasa Indonesia, misalnya `"code": "qr_table", "label": "QR Meja"`. Frontend tidak perlu menyimpan kamus label sendiri.
- Tanggal = tanggal bisnis WIB `YYYY-MM-DD`. Waktu = ISO 8601 dengan zona.

### Filter umum

Berlaku untuk hampir semua endpoint (kecuali `/meta`, `/today`, `/payments/issues`):

| Parameter | Contoh                                | Keterangan                                                            |
| --------- | ------------------------------------- | --------------------------------------------------------------------- |
| `from`    | `2026-10-25`                          | Tanggal awal. Kosong = 30 hari sebelum `to`                           |
| `to`      | `2026-11-23`                          | Tanggal akhir. Kosong = tanggal terakhir yang punya transaksi         |
| `source`  | `?source=whatsapp&source=qr_table`    | Kanal: `cashier`, `whatsapp`, `qr_table`. Boleh diulang               |
| `type`    | `?type=takeaway`                      | Jenis: `dine_in`, `takeaway`, `gojek_pickup`. Boleh diulang           |

Rentang maksimal 366 hari. Setiap laporan mengembalikan `range` dan `filters` yang benar-benar dipakai:

```json
{
  "range": { "from": "2026-11-17", "to": "2026-11-23", "days": 7 },
  "filters": { "sources": null, "types": null }
}
```

**Periode sebelumnya** (untuk persen naik/turun) = periode dengan panjang sama tepat sebelum `from`. Contoh: 17–23 Nov dibanding 10–16 Nov.

### Autentikasi

Semua `/v1/analytics/*` memakai token login **API utama**, tidak ada login terpisah:

```bash
TOKEN=$(curl -s -X POST https://<api>/v1/auth/login -H 'content-type: application/json' \
  -d '{"username":"owner","password":"…"}' | jq -r .token)
curl -H "Authorization: Bearer $TOKEN" https://<analytics>/v1/analytics/overview
```

- Token divalidasi dengan `AUTH_SECRET` yang sama, lalu akun dicek ulang di tabel `users`: nonaktif, ganti password, atau bukan owner → ditolak (401 / 403).
- Unduhan CSV (`/export/*.csv`) juga butuh header ini: di front-end ambil dengan `fetch` + header lalu simpan sebagai blob (jangan taruh token di URL).

### Error

Bentuknya sama dengan API utama:

```json
{ "error": { "code": "INVALID_RANGE", "message": "Tanggal `from` harus sebelum atau sama dengan tanggal `to`" } }
```

| HTTP | `code`            | Kapan                                                             |
| ---- | ----------------- | ----------------------------------------------------------------- |
| 401  | `UNAUTHORIZED`    | Belum login, token salah/kedaluwarsa, akun nonaktif               |
| 403  | `FORBIDDEN`       | Bukan owner (atur `ANALYTICS_ROLES`)                              |
| 404  | `NOT_FOUND`       | Endpoint tidak ada                                                |
| 404  | `MENU_NOT_FOUND`  | `menuId` tidak ada                                                |
| 422  | `VALIDATION`      | Parameter salah format. `details` = `[{ path, message }]`         |
| 422  | `INVALID_RANGE`   | `from` > `to`                                                     |
| 422  | `RANGE_TOO_LONG`  | Rentang > 366 hari                                                |
| 503  | `DB_UNAVAILABLE`  | Database tidak bisa dihubungi                                     |

## Definisi angka

| Angka               | Definisi                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Transaksi           | Pesanan dengan `cancelled_at` kosong **dan** pembayaran yang `paid_at` terisi dan `refund_required_at` kosong              |
| Omzet               | Σ `payments.amount` dari transaksi (= `orders.total_amount`)                                                              |
| Rata-rata transaksi | Omzet ÷ transaksi, dibulatkan                                                                                             |
| Porsi               | Σ `order_items.quantity` dari transaksi                                                                                   |
| Tanggal / jam       | `orders.business_date` / jam WIB dari `orders.created_at`                                                                 |
| Hari buka           | Hari yang punya minimal 1 transaksi. Dipakai untuk "rata-rata per hari"                                                   |
| Pesanan batal       | Semua pesanan yang dibuat di rentang (termasuk yang belum dibayar) dengan `cancelled_at` terisi                            |
| Waktu tunggu        | Menit dari `queued_at` (masuk antrean) sampai `ready_at` (siap)                                                           |
| Status pesanan      | Tidak disimpan di DB; diturunkan dari kolom `*_at`: batal → selesai → siap → diproses → antre → menunggu bayar            |

Percobaan pembayaran gateway yang kedaluwarsa atau gagal **bukan** transaksi. Ini sama dengan view `v_daily_sales`.

## Endpoint

Prefix semua endpoint: `/v1/analytics`. Contoh respons diambil dari data dummy dan dipotong.

### Ringkasan

#### `GET /meta`

Dipanggil sekali saat dasbor dibuka. Isinya rentang data, rentang default, daftar menu, kategori, meja, kanal, jenis, metode bayar, nama hari, jam buka, dan glosarium definisi angka untuk tooltip.

```json
{
  "dataRange": { "from": "2026-09-01", "to": "2026-11-23" },
  "defaultRange": { "from": "2026-10-25", "to": "2026-11-23", "days": 30 },
  "sources": [{ "code": "cashier", "label": "Kasir" }, { "code": "whatsapp", "label": "WhatsApp" }, { "code": "qr_table", "label": "QR Meja" }],
  "categories": [{ "name": "Taichan", "sortOrder": 1, "menuCount": 5 }],
  "menus": [{ "menuId": "01a036dd-…", "name": "Taichan Original", "category": "Taichan", "price": 20000, "active": true }],
  "openHours": [18, 19, 20, 21, 22, 23],
  "definitions": [{ "term": "Transaksi", "meaning": "Pesanan yang tidak dibatalkan dan punya pembayaran lunas…" }]
}
```

#### `GET /today?date=`

Layar "hari ini" untuk saat warung buka. Sebaiknya di-refresh tiap 30–60 detik. `date` default hari ini (WIB); data dummy berakhir 23 Nov 2026, jadi pakai `?date=2026-11-21` untuk mencoba. Isinya total hari itu dibanding hari yang sama minggu lalu, transaksi per jam, status antrean, 5 menu teratas, dan waktu pesanan terakhir.

```json
{
  "date": "2026-11-21", "weekdayLabel": "Sabtu", "isToday": false, "compareDate": "2026-11-14",
  "totals": { "revenue": 1805000, "transactions": 43, "avgTransaction": 41977, "itemsSold": 150, "cancelledOrders": 0, "avgLeadMinutes": 17.1 },
  "lastWeek": { "revenue": 2028000, "transactions": 42, "…": "…" },
  "revenueChange": -11.0, "transactionsChange": 2.4,
  "hourly": [{ "hour": 19, "label": "19.00–19.59", "transactions": 14, "revenue": 511000, "lastWeekTransactions": 14 }],
  "queue": { "waitingPayment": 0, "waiting": 0, "processing": 0, "ready": 0, "completed": 43, "cancelled": 0 },
  "topMenus": [{ "menuName": "Nasi", "quantity": 22, "revenue": 88000 }],
  "lastOrderAt": "2026-11-21T23:46:55+07:00"
}
```

#### `GET /overview`

Delapan kartu KPI dengan bentuk yang sama, jadi frontend cukup membuat satu komponen kartu: `revenue`, `transactions`, `avgTransaction`, `itemsSold`, `avgDailyRevenue`, `activeDays`, `cancelRate`, `avgLeadTime`.

```json
{
  "previousRange": { "from": "2026-11-10", "to": "2026-11-16", "days": 7 },
  "kpis": [
    {
      "key": "revenue", "label": "Omzet", "value": 9911000, "previous": 9799000, "change": 1.1,
      "unit": "rupiah", "better": "up", "status": "good",
      "sparkline": [1382000, 1056000, 1174000, 1917000, 1805000, 1501000, 1076000]
    }
  ]
}
```

- `unit`: `rupiah` | `count` | `percent` | `minutes` | `days`. Dipakai untuk format angka.
- `better`: arah yang baik. Untuk `cancelRate` dan `avgLeadTime` nilainya `down`, karena turun berarti bagus.
- `status`: `good` (hijau), `bad` (merah), atau `neutral` (abu, perubahan < 1% atau tidak bisa dibandingkan).

#### `GET /insights`

Kalimat siap tampil untuk penjual, urut dari peringatan, kabar baik, lalu info. Dibuat dari aturan sederhana yang bisa dijelaskan (bukan model AI):

| `id`                                 | Kapan muncul                                                                  |
| ------------------------------------ | ----------------------------------------------------------------------------- |
| `revenue_up` / `revenue_down` / `revenue_stable` | Perubahan omzet vs periode sebelumnya (batas ±5%)                  |
| `top_menu`                           | Menu dengan omzet terbesar                                                    |
| `menu_rising` / `menu_falling`       | Omzet menu (≥ 10 porsi) naik/turun ≥ 15%                                       |
| `menu_evaluate`                      | Ada menu di kelompok *Evaluasi* pada matriks menu                             |
| `menu_pair`                          | Pasangan menu dengan lift > 1 dan confidence ≥ 30%                            |
| `attach_low`                         | Kategori pendamping yang ditambahkan di < 60% transaksi                       |
| `busiest_weekday` / `peak_hour`      | Hari dengan omzet rata-rata tertinggi, jam dengan transaksi terbanyak         |
| `slow_hour` / `fast_service`         | Jam dengan waktu tunggu > 15 menit, atau persen pesanan tepat waktu           |
| `cancel_high`                        | Tingkat batal ≥ 5%                                                            |
| `channel_whatsapp` / `channel_qr_table` | Porsi kanal bergeser ≥ 3 poin                                              |
| `payment_issues`                     | Ada masalah pembayaran terbuka                                                |
| `no_data`                            | Rentang tanpa transaksi                                                       |

```json
{
  "items": [
    {
      "id": "slow_hour", "type": "warning", "category": "operasional",
      "title": "Antrean lambat jam 20.00–20.59",
      "message": "Rata-rata pesanan siap 20,3 menit setelah antre (target 15 menit). Tambah tenaga atau siapkan bahan sebelum jam ramai.",
      "value": 20.3, "unit": "minutes"
    }
  ]
}
```

### Tren

#### `GET /trend?granularity=day|week|month`

Hari tanpa transaksi tetap muncul dengan nilai 0, jadi grafik tidak bolong. `partial: true` menandai periode yang terpotong filter (misalnya minggu yang hanya 3 harinya masuk rentang). Untuk `day`, ada `movingAvgRevenue` (rata-rata 7 hari) mulai hari ke-7.

```json
{ "period": "2026-11-16", "label": "Mgg 16 Nov", "partial": true, "transactions": 207, "revenue": 8835000,
  "avgTransaction": 42681, "itemsSold": 729, "cancelledOrders": 6, "movingAvgRevenue": null }
```

#### `GET /forecast?days=7`

Perkiraan omzet `days` hari (1–30) setelah `to`. Caranya: rata-rata per hari dalam seminggu dari 8 minggu terakhir, dikali pertumbuhan mingguan dari garis tren (dibatasi ±10% per minggu). `revenueLow`–`revenueHigh` adalah rentang perkiraan sekitar 80%. Teks penjelasannya ada di field `method`, sehingga bisa ditampilkan sebagai tooltip.

```json
{ "basis": { "from": "2026-09-29", "to": "2026-11-23" }, "weeklyGrowth": -3.7,
  "points": [{ "date": "2026-11-24", "label": "24 Nov", "weekdayLabel": "Selasa", "revenue": 944998, "revenueLow": 684611, "revenueHigh": 1205385, "transactions": 20 }],
  "total": { "revenue": 2003392, "revenueLow": 1277906, "revenueHigh": 2728878, "transactions": 42 } }
```

### Menu

#### `GET /menus?sort=revenue|quantity|growth&category=`

Semua menu aktif, termasuk yang tidak terjual (porsi 0). `rank` selalu berdasarkan omzet; `sort` hanya mengubah urutan. `orderShare` = persen transaksi yang memuat menu itu. Respons juga berisi `totals` dan `byCategory`.

```json
{ "rank": 1, "menuName": "Taichan Original", "category": "Taichan", "price": 20000, "quantity": 105, "revenue": 2100000,
  "revenueShare": 21.2, "quantityShare": 12.8, "orderShare": 33.3, "avgPerDay": 15.0,
  "previousQuantity": 139, "previousRevenue": 2780000, "quantityChange": -24.5, "revenueChange": -24.5 }
```

#### `GET /menus/matrix`

Mengelompokkan menu **per kategori** berdasarkan popularitas dan omzet per porsi:

| `quadrant`  | Label     | Arti                                        |
| ----------- | --------- | ------------------------------------------- |
| `star`      | Andalan   | Laku dan omzet per porsinya tinggi          |
| `plowhorse` | Laris     | Laku tapi omzet per porsinya rendah         |
| `puzzle`    | Potensial | Omzet per porsinya tinggi tapi jarang       |
| `dog`       | Evaluasi  | Jarang dan omzet per porsinya rendah        |

Batasnya: menu dianggap populer kalau persen porsinya di kategori ≥ 70% × (1 / jumlah menu di kategori), dan dianggap bernilai kalau omzet per porsinya ≥ rata-rata kategori. Database belum punya data modal bahan, jadi harga jual dipakai sebagai pengganti margin. Setiap menu disertai `recommendation`.

#### `GET /menus/pairs?menuId=&minSupport=1&sort=lift|count&limit=20`

Pasangan menu yang sering dibeli bersama, untuk ide paket. `support` = persen semua transaksi yang memuat keduanya; `confidenceAToB` = persen transaksi A yang juga memuat B; `lift` > 1 artinya lebih sering bersama daripada kebetulan. Kalau `menuId` diisi, menu itu selalu ada di posisi `menuA`.

```json
{ "menuA": { "menuName": "Taichan Telur Gulung", "transactions": 43 }, "menuB": { "menuName": "Teh Tawar", "transactions": 21 },
  "transactions": 10, "support": 4.3, "confidenceAToB": 23.3, "confidenceBToA": 47.6, "lift": 2.56,
  "message": "48% pembeli Teh Tawar juga membeli Taichan Telur Gulung" }
```

#### `GET /menus/{menuId}`

Halaman detail satu menu. Isinya data menu seperti di `/menus`, tren harian, porsi per jam, porsi per hari, porsi per kanal, dan 5 menu yang paling sering dibeli bersamanya. Mengembalikan 404 `MENU_NOT_FOUND` kalau menu tidak ada.

#### `GET /basket`

Isi keranjang per transaksi:
- `avgItems` (porsi) dan `avgLines` (jenis menu berbeda).
- Rata-rata, median, dan persentil 90 nilai transaksi.
- `byCategory[].attachRate`: persen transaksi yang menambah minuman/karbo/tambahan.
- `singleCategoryShare`: persen transaksi yang hanya berisi satu kategori.
- Sebaran nilai transaksi (`< Rp25rb` … `>= Rp150rb`) dan sebaran jumlah porsi.

### Waktu

#### `GET /peak-hours`

`byHour` (transaksi, omzet, persen, rata-rata per hari buka), `byWeekday` (Senin–Minggu, dengan `activeDays` dan rata-rata per hari), `heatmap` (7 hari × jam buka, siap untuk grafik heatmap), `busiestHour`, dan `busiestWeekday` (berdasarkan omzet rata-rata per hari).

### Kanal & Pelanggan

#### `GET /channels`

`bySource` dan `byType` (transaksi, omzet, persen, rata-rata transaksi), `matrix` (kanal × jenis), dan `weekly` (porsi tiap kanal per minggu, untuk grafik tren).

#### `GET /customers?limit=10`

Pembeli dikenali dari nomor WhatsApp atau ID perangkat QR meja. Pesanan kasir tidak punya identitas, jadi `coverage` menunjukkan persen transaksi yang tercakup.

- `totals`: `customers`, `newCustomers` (transaksi pertamanya di rentang ini), `returningCustomers`, `repeatCustomers` (≥ 2 transaksi di rentang), `repeatRate`.
- `frequency`: sebaran 1 / 2 / 3 / ≥4 kali.
- `top`: pelanggan teratas dengan menu favoritnya.

**Nomor WA selalu disamarkan** (`62812****890`) dan nomor aslinya tidak pernah dikirim ke klien.

#### `GET /tables`

Pemakaian QR per meja: transaksi, omzet, persen, rata-rata per hari, dan lama kunjungan (pesan sampai diserahkan). Juga `qrShare`, yaitu persen transaksi lewat QR meja.

### Operasional

#### `GET /operations/lead-time?target=15`

- `stages`: rata-rata, median, dan p90 untuk tiap tahap (menunggu bayar QR, antre → dimasak, dimasak → siap, siap → diserahkan, total antre → siap).
- `withinTargetRate`: persen pesanan yang siap ≤ `target` menit.
- Rincian `byHour`, `bySource`, `byType`, dan `daily`.

#### `GET /operations/cancellations`

Tingkat batal, `lostRevenue` (nilai pesanan yang batal), `beforePayment` (QR tidak dibayar) vs `afterQueue`, alasan batal, serta rincian per kanal, jenis, jam, dan hari.

### Pembayaran

#### `GET /payments`

`byMethod` (tunai / QRIS manual / gateway dari transaksi), `attempts` (semua percobaan bayar termasuk yang kedaluwarsa, plus `successRate` dan `avgMinutesToPay`), dan `refunds`.

#### `GET /payments/issues?limit=50`

Masalah pembayaran yang belum selesai, diambil dari view `v_payment_issues`: perlu refund, nominal tidak cocok, signature tidak valid, atau pembayaran tidak dikenal. Endpoint ini **tidak** memakai filter tanggal.

### Ekspor

#### `GET /export/{report}.csv?delimiter=comma|semicolon`

`report`:
- `daily`: rekap harian.
- `menus`: penjualan per menu.
- `hourly`: transaksi per jam.
- `transactions`: daftar transaksi lengkap dengan item.

File berupa UTF-8 dengan BOM supaya Excel membaca huruf dengan benar, dan header kolomnya Bahasa Indonesia. Untuk Excel berbahasa Indonesia (pemisah desimal koma), pakai `delimiter=semicolon`. Contoh unduh dari front-end (token di header, bukan di URL):

```ts
const res = await fetch(`${ANALYTICS_URL}/v1/analytics/export/daily.csv?from=2026-11-01&to=2026-11-23`, {
  headers: { authorization: `Bearer ${token}` },
})
const url = URL.createObjectURL(await res.blob())
Object.assign(document.createElement('a'), { href: url, download: 'rekap-harian.csv' }).click()
```

## Rancangan dasbor

Usulan halaman dan endpoint yang dipanggil. Panggil endpoint-endpoint satu halaman secara paralel dengan filter yang sama.

| Halaman / bagian            | Komponen                                                                 | Endpoint                                     |
| --------------------------- | ------------------------------------------------------------------------ | -------------------------------------------- |
| Filter (atas)               | Rentang tanggal, preset 7/30/90 hari, kanal, jenis                       | `/meta`                                      |
| **Hari ini**                | Omzet & transaksi vs minggu lalu, status antrean, grafik per jam         | `/today`                                     |
| **Ringkasan**               | 8 kartu KPI + sparkline, daftar insight                                  | `/overview`, `/insights`                     |
|                             | Grafik omzet + rata-rata 7 hari, perkiraan 7 hari                        | `/trend`, `/forecast`                        |
| **Menu**                    | Tabel menu (urut omzet/porsi/naik-turun), donut per kategori             | `/menus`                                     |
|                             | Matriks 2×2 menu, kartu "ide paket"                                      | `/menus/matrix`, `/menus/pairs`              |
|                             | Persen transaksi + minuman/karbo/tambahan, sebaran nilai                 | `/basket`                                    |
| **Waktu**                   | Heatmap hari × jam, bar per jam, bar per hari                            | `/peak-hours`                                |
| **Kanal & pelanggan**       | Donut kanal, tren porsi WA/QR, tabel pelanggan, pemakaian meja           | `/channels`, `/customers`, `/tables`         |
| **Operasional**             | Waktu tunggu per tahap & per jam (garis target), pembatalan & alasan     | `/operations/lead-time`, `/operations/cancellations` |
| **Pembayaran**              | Porsi metode, keberhasilan gateway, daftar masalah                       | `/payments`, `/payments/issues`              |
| Tombol unduh                | CSV untuk Excel                                                          | `/export/{report}.csv`                       |

Tips frontend:
- Format angka cukup dari `unit`: `Rp1.805.000`, `35,2%`, `17,1 menit`.
- Warna kartu KPI dari `status`. Insight diberi ikon berdasarkan `type`.
- Nilai `null` ditampilkan sebagai "–", bukan 0.
- Generate tipe TypeScript dari `openapi.json`, misalnya: `npx openapi-typescript ds/api/openapi.json -o src/analytics.d.ts`.

## Test

```bash
cd ds/api
.venv/bin/ruff check . && .venv/bin/ruff format --check .
.venv/bin/pytest -q                                   # tanpa DB: test helper & OpenAPI saja
TEST_DATABASE_URL=postgresql://localhost:5432/postgres \
IT_DATABASE_URL=postgresql://localhost:5432/taichan_kating \
.venv/bin/pytest -q                                   # semua test
```

| Jenis               | Env                 | Isi                                                                                                                                                 |
| ------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Helper & OpenAPI    | –                   | Perhitungan persen, kuantil, label, dan `openapi.json` sinkron dengan kode                                                                          |
| Unit (fixture)      | `TEST_DATABASE_URL` | Membuat DB sementara dari [`sql/schema.sql`](./sql/schema.sql) + [`tests/fixture.sql`](./tests/fixture.sql) (7 pesanan, angka dihitung manual), lalu menghapusnya |
| Integrasi           | `IT_DATABASE_URL`   | Data dummy lengkap: angka harus sama dengan `v_daily_sales` & `v_menu_sales_daily`, semua endpoint 200                                              |

Setelah mengubah endpoint atau skema respons, jalankan `python scripts/export_openapi.py` lalu commit `openapi.json`. Kalau tidak, test `test_openapi_json_is_up_to_date` gagal.

`sql/schema.sql` adalah salinan DDL (tabel, trigger, view) dari `taichan_kating_full.sql`, tanpa data. Kalau skema tim back-end berubah, salin ulang bagian `01_schema` dan `03_views`.

## Struktur kode

```text
ds/api/
├── app/
│   ├── main.py          create_app(), CORS, docs OpenAPI
│   ├── routes.py        semua endpoint + dokumentasi (tanpa logika)
│   ├── filters.py       filter from/to/source/type, periode sebelumnya
│   ├── sql.py           CTE `trx` & `items` = definisi transaksi (satu tempat)
│   ├── schemas.py       model respons Pydantic (camelCase)
│   ├── labels.py        kode domain + label Indonesia, format rupiah/persen
│   ├── db.py            pool psycopg read-only
│   ├── errors.py        format error seragam
│   ├── stats.py         persen, perubahan, kuantil
│   └── services/        summary, trend, menus, basket, channels, operations, payments, insights, export
├── sql/schema.sql       DDL untuk test
├── tests/               fixture.sql, test_api.py, test_integration.py, test_helpers.py
├── scripts/export_openapi.py
└── openapi.json
```

Menambah endpoint:
1. Buat fungsi di `services/` yang menerima `(db, filters, …)` dan mengembalikan model dari `schemas.py`.
2. Daftarkan di `routes.py` dengan `operation_id`, `summary`, `tags`, dan `response_model`.
3. Tambahkan test di `tests/test_api.py`.
4. Export ulang `openapi.json`.

Definisi transaksi hanya ditulis sekali, di `sql.py` (`TRX_CTE`); jangan menulis ulang syarat `paid_at`/`cancelled_at` di tempat lain.

## Deploy

```bash
docker build -t taichan-analytics ds/api
docker run -p 8001:8001 --env-file ds/.env taichan-analytics
```

Bisa dijalankan di Render, Railway, Fly.io, atau Hugging Face Spaces (Docker) seperti layanan `ai/`. Untuk Neon/Supabase, pakai URL pooler dan `DB_PREPARE=false`. Healthcheck: `GET /health`.
