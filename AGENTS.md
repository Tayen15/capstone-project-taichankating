# AGENTS.md

Panduan untuk AI coding agent (Claude Code, Codex, Cursor, dll.) dan anggota tim baru. Baca ini sebelum mengubah kode.

## Proyek

Capstone Dicoding Asah A26-CS110 untuk UMKM **Taichan Kating** (warung sate taichan, Dramaga, Bogor, buka 18.00–23.59 WIB). Aplikasi: kasir, antrean dapur, tiket antrean pembeli, layar antrean, rekap harian (T36), dasbor penjualan (T37), plus layanan Gen AI untuk bot chat.

Bahasa UI, pesan error API, dan dokumentasi: **Bahasa Indonesia**. Kode, nama variabel, dan commit: Inggris.

## Struktur

```text
apps/api          Elysia + Drizzle + Postgres. Sumber tipe untuk web (Eden) dan OpenAPI.
apps/web          Astro (static) + React islands + Tailwind v4 + komponen shadcn.
packages/shared   Enum domain, label Indonesia, format rupiah/tanggal. Dipakai api & web.
ai/               FastAPI (Python) untuk intent & ekstraksi pesanan. Terpisah dari bun.
ds/               Notebook analisis + layanan analytics ds/api (FastAPI). Baca DB SQL. Python.
docs/             api-contract.md (kontrak lintas tim), openapi.json (dibuat dari kode).
```

## Perintah

Runtime JS: **bun** (bukan npm/pnpm/yarn). Jalankan dari root.

| Perintah                                | Fungsi                                                               |
| --------------------------------------- | -------------------------------------------------------------------- |
| `bun install`                           | Install semua workspace                                              |
| `bun run db:up`                         | Postgres 17 lewat docker compose                                     |
| `bun run db:migrate && bun run db:seed` | Buat tabel, isi menu + data sintetis dari `apps/api/seed`            |
| `bun run dev`                           | API (:3000) + web (:4321)                                            |
| `bun run check`                         | fmt:check + lint + typecheck + test. **Wajib lolos sebelum commit.** |
| `bun run fmt` / `bun run lint:fix`      | Rapikan format (oxfmt) / perbaiki lint (oxlint)                      |
| `bun run db:generate`                   | Buat migrasi SQL setelah ubah `apps/api/src/db/schema.ts`            |
| `bun run openapi:export`                | Tulis ulang `docs/openapi.json` setelah ubah endpoint                |

Test API memakai PGlite (Postgres in-process), jadi tidak butuh Docker. Python: `cd ai && pytest`, `ruff check .`.

## Aturan kode

- TypeScript strict, ESM, `import type` untuk tipe. Impor relatif di api memakai ekstensi `.ts`; di web pakai alias `@/`.
- Format oleh oxfmt (tanpa titik koma, kutip tunggal, lebar 100). Jangan format manual melawan alat.
- Enum dan label domain hanya di `packages/shared`. Jangan menulis ulang string `'antre'`, `'qris'`, dst. di app; impor konstantanya.
- Uang selalu integer rupiah. Format tampilan lewat `formatRupiah` dari shared.
- Tanggal bisnis = tanggal WIB (`toBusinessDate`). Jangan pakai `new Date().toISOString().slice(0, 10)` (itu UTC).

### API (`apps/api`)

- Satu modul per domain di `src/modules/<nama>/`: `model.ts` (skema `t.*` + `.model({...})` bernama), `service.ts` (fungsi murni `(db, input) => hasil`, tanpa Elysia), `index.ts` (route).
- Setiap route punya `detail.operationId`, `summary`, `tags`, dan `response` per status (pakai model bernama, error pakai `'ApiError'`). Ini yang membuat OpenAPI rapi dan Eden bertipe.
- Lempar `new AppError(status, 'KODE_ERROR', 'Pesan Indonesia')`. Jangan `throw new Error` untuk error bisnis; jangan isi properti `code` (bentrok dengan Elysia).
- Harga dan total dihitung server dari database. Jangan percaya angka dari klien.
- Ubah skema DB: edit `schema.ts` → `bun run db:generate` → commit file di `drizzle/`. Jangan edit migrasi yang sudah di-merge.
- Definisi angka laporan harus tetap sama dengan DS. `test/reports.test.ts` membandingkan dengan `test/fixtures/*.csv`.

### Web (`apps/web`)

- Halaman `.astro` hanya layout; interaksi di React island (`client:load`) di `src/features/<halaman>/`.
- Data lewat `src/lib/query/` (TanStack Query + Eden `api`). Jangan `fetch` manual, jangan `useEffect` untuk fetching, jangan menulis tipe respons manual (ambil dari Eden).
  - `keys.ts`: query key hierarkis (`queryKeys.orders.list(params)`). Jangan menulis array key manual.
  - `options.ts`: `queryOptions` per domain. Komponen memanggil `useQuery(orderQueries.list({ date }))`; key, fetcher, `staleTime`, polling, dan tipe ada di satu tempat.
  - `mutations.ts`: hook mutasi. Aksi yang terasa instan (status, bayar, checklist) memakai optimistic update + rollback, lalu invalidasi `orders`, `queue`, `reports`.
  - `client.ts`: default `staleTime` 30 dtk, error 4xx tidak di-retry, toast error mutasi global (isi `meta.errorTitle`, jangan `onError` + toast di komponen).
- Tabel data pakai `DataTable` (`src/components/app/data-table.tsx`, TanStack Table v8): definisi `ColumnDef` di luar komponen, `meta: { numeric: true }` untuk angka, `pageSize` untuk pagination, `footer` untuk total.
- Komponen dasar di `src/components/ui` (gaya shadcn, radix-ui). Tambah komponen baru dengan pola yang sama; warna lewat token di `src/styles/global.css` (`bg-primary`, `text-status-antre-fg`), bukan hex.
- Komponen dalam `.astro` memakai `className` untuk ikon lucide-react, `class` untuk elemen HTML.
- Setiap state: loading (`Skeleton`), kosong (`EmptyState`), error (`ErrorState` + coba lagi).

### AI / DS (Python)

- AI: skema Pydantic di `ai/app/schemas.py` harus sesuai `docs/api-contract.md`. JSON camelCase.
- Playbook Asah: model utama dilatih tim dari data DS; **jangan** pakai model siap pakai atau API ChatGPT/LLM pihak ketiga sebagai model utama.
- DS: notebook dan layanan analytics `ds/api` (FastAPI, read-only) membaca database SQL `taichan_kating` (`taichan_kating_full.sql`), bukan CSV. `cd ds/api && pytest`, `ruff check .`; setelah ubah endpoint jalankan `python scripts/export_openapi.py`.
- Seed `apps/api/seed/*.csv` dan `apps/api/test/fixtures/*.csv` adalah data sintetis lama yang dibekukan; jangan edit manual.

## Kontrak

Perubahan endpoint, field, atau definisi angka = perubahan kontrak. Dalam PR yang sama:

1. ubah kode + test,
2. `bun run openapi:export`,
3. perbarui `docs/api-contract.md` kalau aturannya berubah,
4. sebut di deskripsi PR, karena tim Gen AI/DS ikut terdampak.

Field baru boleh ditambah. Menghapus/mengganti arti field = `/v2`.

## Git

- Branch dari `dev`: `feat/<scope>-<nama>`, `fix/...`, `docs/...`. PR ke `dev`, minimal 1 reviewer. Jangan push langsung ke `main`/`dev`.
- Conventional Commits: `feat(api): ...`, `fix(web): ...`, `docs(ds): ...`. Scope: `api`, `web`, `shared`, `ai`, `ds`, `docs`, `ci`, `repo`.
- Jangan commit `.env`, kredensial, artefak model besar, atau `node_modules`.

## Deploy

| Bagian | Target gratis                         | Catatan                                                                                              |
| ------ | ------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Web    | Vercel / Cloudflare Pages / Netlify   | Build `bun run --filter @taichan/web build`, output `apps/web/dist`, env `PUBLIC_API_URL` saat build |
| API    | Render / Railway / Fly.io (Docker)    | `apps/api/Dockerfile`, env `DATABASE_URL`, `CORS_ORIGINS`, `RUN_MIGRATIONS=true`                     |
| DB     | Neon / Supabase                       | Pakai URL pooler; kalau mode transaction set `DB_PREPARE=false`                                      |
| AI     | Render / Hugging Face Spaces (Docker) | `ai/Dockerfile`                                                                                      |

Detail di `README.md` bagian Deploy.
