# Taichan Kating — Capstone Dicoding Asah A26-CS110

Aplikasi pencatatan pesanan, antrean, dan rekap penjualan untuk UMKM **Taichan Kating** (Dramaga, Bogor). Menggantikan catatan manual: kasir mencatat pesanan, dapur melihat antrean FIFO, pembeli memantau nomor antrean dari HP, owner melihat rekap harian dan dasbor omzet.

| Halaman               | Untuk     | Isi                                                                           |
| --------------------- | --------- | ----------------------------------------------------------------------------- |
| `/kasir`              | Kasir     | Pilih menu, level pedas, jenis pesanan, bayar QRIS/tunai, dapat nomor antrean |
| `/dapur`              | Dapur     | Antrean FIFO, ubah status, catat bayar, checklist bumbu bungkus               |
| `/antrean?order=<id>` | Pembeli   | Nomor antrean, posisi, status real-time                                       |
| `/layar`              | TV warung | Nomor yang sedang dibuat dan siap diambil                                     |
| `/rekap`              | Owner     | Rekap harian: omzet, pesanan, rata-rata transaksi, per menu, per jam (T36)    |
| `/dasbor`             | Owner     | Tren omzet, pertumbuhan, menu terlaris, jam & hari ramai, kanal (T37)         |

## Diagram

Semua diagram ditulis dengan Mermaid, jadi GitHub menampilkannya langsung dan bisa diedit seperti teks. Untuk laporan atau slide, salin bloknya ke [mermaid.live](https://mermaid.live) lalu ekspor PNG/SVG.

### Arsitektur sistem

```mermaid
flowchart LR
  subgraph Pengguna
    KS["Kasir, dapur, owner<br/>(browser)"]
    PB["Pembeli<br/>(HP)"]
    TG["Pembeli via Telegram"]
  end
  WEB["Web<br/>Astro + React"]
  API["API<br/>Elysia + Drizzle"]
  DB[("PostgreSQL")]
  BOT["Bot Telegram"]
  AI["Layanan AI<br/>FastAPI"]
  DS["DS<br/>notebook + data"]

  KS --> WEB
  PB --> WEB
  WEB -->|Eden, HTTP| API
  API --> DB
  TG -.-> BOT
  BOT -.->|intent, ekstraksi| AI
  BOT -.->|POST /v1/orders| API
  DS -->|seed + angka acuan| DB
```

Garis putus-putus belum jalan: bot Telegram (T26, T35) dan model AI (T25–T31) masih dikerjakan tim Gen AI.

### Peran Data Science ke semua role

DS menjadi satu sumber data dan definisi angka, supaya kasir, dasbor, AI, dan notebook menghitung omzet dengan cara yang sama.

```mermaid
flowchart TB
  SRC["Sumber nyata<br/>menu, harga, jam buka, kanal"]
  APP["Data aplikasi<br/>transaksi nyata (setelah dipakai warung)"]
  DS["Data Science<br/>notebook, analytics API, definisi angka"]
  FS["Full-Stack<br/>seed database, test laporan"]
  AI["Gen AI<br/>menu, FAQ, dataset intent"]
  OW["Owner UMKM<br/>rekap, dasbor, rekomendasi"]

  SRC --> DS
  APP -.-> DS
  DS --> FS
  DS --> AI
  DS --> OW
```

| Role       | Dari DS                                                             | Di repo                                                                   |
| ---------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Full-Stack | Data awal database, angka acuan untuk test laporan                  | `apps/api/seed/*.csv` (`bun run db:seed`), `apps/api/test/fixtures/*.csv` |
| Gen AI     | Menu untuk latih/uji model, FAQ, dataset chat berlabel intent (T24) | `GET /v1/menus`, `apps/api/seed/menus.csv`; FAQ dan T24 menyusul          |
| Owner UMKM | Jawaban pertanyaan bisnis dan rekomendasi                           | Kesimpulan notebook, analytics API `ds/api`, `/rekap` dan `/dasbor`       |
| Semua role | Definisi omzet, pesanan, rata-rata transaksi                        | [`docs/api-contract.md`](docs/api-contract.md#definisi-angka)             |

### User flow satu pesanan

```mermaid
flowchart LR
  A["Pembeli pesan<br/>di warung atau WhatsApp"] --> B["Kasir catat<br/>/kasir, dapat nomor antrean"]
  B --> C["Dapur memasak<br/>/dapur: antre → diproses → siap"]
  C --> D["Pembeli ambil<br/>pantau /antrean dan /layar"]
  D --> E["Bayar, selesai<br/>tunai atau QRIS"]
  E --> F["Owner cek rekap<br/>/rekap dan /dasbor"]

  classDef pembeli fill:#E1F5EE,stroke:#0F6E56,color:#085041
  classDef staf fill:#EEEDFE,stroke:#534AB7,color:#3C3489
  class A,D pembeli
  class B,C,E,F staf
```

Pembayaran bisa dicatat di kasir saat memesan atau belakangan di dapur.

### Sequence diagram

```mermaid
sequenceDiagram
  actor P as Pembeli
  participant K as Kasir (/kasir)
  participant D as Dapur (/dapur)
  participant A as API
  participant DB as Postgres
  actor O as Owner
  participant DS as DS (notebook)

  P->>K: Pesan menu
  K->>A: POST /v1/orders
  A->>DB: Simpan, hitung harga, beri nomor antrean
  A-->>K: Pesanan + nomor antrean
  K-->>P: Nomor + link /antrean?order=id
  loop Tiap 5 detik
    D->>A: GET /v1/orders?date=hari ini
    P->>A: GET /v1/queue/{id}
  end
  D->>A: PATCH /v1/orders/{id}/status (diproses, siap)
  A-->>P: Posisi dan status berubah
  D->>A: POST /v1/orders/{id}/payments (tunai/QRIS)
  D->>A: PATCH /v1/orders/{id}/status (selesai)
  O->>A: GET /v1/reports/daily, /v1/reports/summary
  A->>DB: Hitung omzet (definisi sama dengan DS)
  A-->>O: Rekap dan dasbor
  DS->>DB: Ambil transaksi nyata (nanti)
  DS-->>O: Insight dan rekomendasi
```

- Semua halaman hanya bicara ke API; harga dan total dihitung server dari database.
- Polling 5 detik = `LIVE_INTERVAL` di `apps/web/src/lib/query/options.ts`. Belum memakai websocket.
- DS membaca database SQL `taichan_kating` (data dummy dari `taichan_kating_full.sql`) lewat notebook dan layanan analytics `ds/api`.

### Status pesanan

```mermaid
stateDiagram-v2
  [*] --> antre: pesanan dibuat
  antre --> diproses
  antre --> dibatalkan
  diproses --> siap
  diproses --> dibatalkan
  siap --> selesai: harus sudah lunas
  selesai --> [*]
  dibatalkan --> [*]
```

Aturan ini ada di `ORDER_STATUS_TRANSITIONS` (`packages/shared/src/domain.ts`) dan dicek API. Status bayar (`belum_bayar` → `lunas`) terpisah dari status pesanan.

### Skema database

```mermaid
erDiagram
  MENUS ||--o{ ORDER_ITEMS : "dipesan di"
  ORDERS ||--|{ ORDER_ITEMS : berisi
  ORDERS ||--o| PAYMENTS : "dibayar lewat"

  MENUS {
    text id PK "M01-M13"
    text name
    enum category "sate, minuman, pelengkap, add_on"
    int price "rupiah"
    bool is_active
  }
  ORDERS {
    uuid id PK
    text code UK "TK-20261204-007"
    date business_date "tanggal WIB"
    int queue_number "unik per tanggal"
    text customer_name
    enum order_source "kasir, whatsapp, telegram"
    enum order_type "makan_di_tempat, bungkus, pickup_gojek"
    enum status
    enum payment_status "belum_bayar, lunas"
    int total_price "dihitung server"
    jsonb takeaway_checklist
  }
  ORDER_ITEMS {
    serial id PK
    uuid order_id FK
    text menu_id FK
    text menu_name "snapshot"
    int quantity
    int price "snapshot"
    int subtotal
    enum spice_level
    bool sambal_dipisah
    text note
  }
  PAYMENTS {
    uuid id PK
    uuid order_id FK, UK
    enum method "tunai, qris"
    int amount
    text reference "sandbox T18"
    timestamptz paid_at
  }
```

Sumber: `apps/api/src/db/schema.ts`. Nama kolom sama dengan `apps/api/seed/DATA_DICTIONARY.md`, kecuali `order_details` di data DS menjadi `order_items` di database.

## Tim

| Nama                   | Peran                  | GitHub                                           |
| ---------------------- | ---------------------- | ------------------------------------------------ |
| Rafa Al Razzak (ketua) | Data Science           | [@rafaalrazzak](https://github.com/rafaalrazzak) |
| Alfath                 | Data Science           |                                                  |
| Irfan                  | Full-Stack (back-end)  |                                                  |
| Aurakha                | Full-Stack (front-end) | [@Aurakha](https://github.com/Aurakha)           |
| Firtiansyah Okta       | Gen AI                 | [@Tayen15](https://github.com/Tayen15)           |
| Anaqi                  | Gen AI                 |                                                  |

<!-- Lengkapi username GitHub yang masih kosong, juga di .github/CODEOWNERS -->

## Stack

| Bagian               | Teknologi                                                                                                |
| -------------------- | -------------------------------------------------------------------------------------------------------- |
| Monorepo             | Bun workspaces, TypeScript 6 strict, oxlint, oxfmt                                                       |
| API (`apps/api`)     | Elysia, Drizzle ORM, PostgreSQL 17, OpenAPI (`/openapi`)                                                 |
| Web (`apps/web`)     | Astro (static) + React islands, Tailwind CSS v4, komponen shadcn/radix, TanStack Query + Table, Recharts |
| FE ↔ BE              | Eden Treaty: tipe request/response diambil langsung dari kode API, tanpa generate                        |
| Gen AI (`ai/`)       | FastAPI, Pydantic                                                                                        |
| Data Science (`ds/`) | Python, pandas, Jupyter, FastAPI (analytics API)                                                         |

```text
apps/api          REST API + skema DB + migrasi
apps/web          Front-end
packages/shared   Enum domain, label, format rupiah/tanggal (dipakai api & web)
ai/               Layanan intent & ekstraksi pesanan untuk bot
ds/               Notebook analisis + analytics API (baca DB SQL)
docs/             Kontrak API lintas tim + openapi.json
```

## Menjalankan lokal

Butuh [Bun](https://bun.sh) ≥ 1.4 dan Docker (untuk Postgres).

```bash
bun install
cp .env.example .env
bun run db:up          # Postgres di localhost:5432
bun run db:migrate     # buat tabel
bun run db:seed        # 13 menu + 57 hari data sintetis dari apps/api/seed
bun run dev            # API http://localhost:3000  ·  Web http://localhost:4321
```

- Dokumentasi API interaktif: http://localhost:3000/openapi
- Semua dalam Docker (mirip produksi): `docker compose --profile full up --build`
- Hanya menu tanpa data penjualan: `bun run --filter @taichan/api db:seed -- --menus-only`

## Perintah

| Perintah                           | Fungsi                                                |
| ---------------------------------- | ----------------------------------------------------- |
| `bun run check`                    | Format, lint, typecheck, test. Jalankan sebelum push. |
| `bun run fmt` · `bun run lint:fix` | Rapikan format / perbaiki lint                        |
| `bun run test`                     | Test API (PGlite, tanpa Docker), shared, web          |
| `bun run build`                    | Build API dan web                                     |
| `bun run db:generate`              | Buat migrasi setelah ubah `apps/api/src/db/schema.ts` |
| `bun run openapi:export`           | Perbarui `docs/openapi.json`                          |

AI dan DS memakai Python; lihat [`ai/README.md`](ai/README.md) dan [`ds/README.md`](ds/README.md).

## Dokumentasi

| Dokumen                                                                | Isi                                               |
| ---------------------------------------------------------------------- | ------------------------------------------------- |
| [`docs/api-contract.md`](docs/api-contract.md)                         | Kontrak lintas tim (Full-Stack, Gen AI, DS)       |
| [`docs/demo-umkm.md`](docs/demo-umkm.md)                               | Skenario demo ke UMKM dan lembar feedback         |
| [`ds/README.md`](ds/README.md)                                         | Notebook analisis, sumber data SQL                |
| [`ds/api/README.md`](ds/api/README.md)                                 | Analytics API untuk dasbor penjual                |
| [`apps/api/seed/DATA_DICTIONARY.md`](apps/api/seed/DATA_DICTIONARY.md) | Kolom CSV seed apps/api (data sintetis)           |
| [`ai/README.md`](ai/README.md)                                         | Layanan intent dan ekstraksi pesanan              |
| [`AGENTS.md`](AGENTS.md)                                               | Aturan kode untuk anggota tim dan AI coding agent |

## Kontrak API

[`docs/api-contract.md`](docs/api-contract.md): endpoint, format error, alur status pesanan, definisi omzet/pesanan/rata-rata, kontrak bot Telegram dan layanan AI. Spesifikasi mesin: [`docs/openapi.json`](docs/openapi.json), dibuat dari kode dan dicek CI.

Angka rekap dan dasbor memakai definisi yang sama dengan DS. Test API membandingkan hasil endpoint dengan `apps/api/test/fixtures/*.csv` untuk setiap hari data.

## Deploy

Semua bisa di free tier. Urutan: database → API → web → AI.

1. **Postgres**: buat database di Neon atau Supabase, ambil connection string. Kalau memakai pooler mode transaction, set `DB_PREPARE=false`.
2. **API** (Render / Railway / Fly.io, dari `apps/api/Dockerfile`, build context root repo):

   | Env              | Isi                                               |
   | ---------------- | ------------------------------------------------- |
   | `DATABASE_URL`   | Connection string Postgres                        |
   | `CORS_ORIGINS`   | URL web, mis. `https://taichan-kating.vercel.app` |
   | `RUN_MIGRATIONS` | `true` (migrasi otomatis saat start)              |
   | `PORT`           | Biasanya diisi platform                           |

   Healthcheck: `GET /health`. Isi data awal sekali dari lokal: `DATABASE_URL=<url produksi> bun run db:seed -- --menus-only`.

3. **Web** (Vercel / Cloudflare Pages / Netlify): root repo, install `bun install`, build `bun run --filter @taichan/web build`, output `apps/web/dist`, env build `PUBLIC_API_URL=<url API>`. Atau Docker: `apps/web/Dockerfile` (nginx, port 4321).
4. **AI** (Render / Hugging Face Spaces): `ai/Dockerfile`, build context `ai/`.

## Kontribusi

- Branch dari `dev`: `feat/<scope>-<nama>`, `fix/<scope>-<nama>`, `docs/<nama>`. Scope: `api`, `web`, `shared`, `ai`, `ds`, `docs`, `ci`.
- Commit: [Conventional Commits](https://www.conventionalcommits.org/id/v1.0.0/), mis. `feat(web): add queue board`.
- PR ke `dev`, isi template, minimal 1 reviewer, CI harus hijau. Dilarang push langsung ke `main` dan `dev`.
- `main` hanya menerima PR dari `dev` untuk rilis.
- Panduan untuk AI coding agent dan aturan kode lengkap: [`AGENTS.md`](AGENTS.md).

### Setup repository (admin)

- [ ] Branch protection `main` dan `dev`: wajib PR, 1 approval, status check `CI` lolos.
- [ ] Lengkapi username di tabel Tim dan `.github/CODEOWNERS`.

## Sumber data

Analisis DS (`ds/`) membaca database SQL `taichan_kating` berisi data dummy dari `taichan_kating_full.sql` (1 Sep – 23 Nov 2026). Seed `apps/api` memakai data sintetis lama di `apps/api/seed` (5 Okt – 30 Nov 2026). Menu dan harga dari Instagram Taichan Kating; pola transaksinya data dummy. Rincian: [`ds/README.md`](ds/README.md).
