# AGENTS.md

Panduan untuk AI coding agent (Claude Code, Codex, Cursor, dll.) dan anggota tim baru. Baca ini sebelum mengubah kode.

## Proyek

Capstone Dicoding Asah A26-CS110 untuk UMKM **Taichan Kating** (warung sate taichan, Dramaga, Bogor, buka 18.00–23.59 WIB). Repo ini berisi backend: API kasir/antrean/QR meja/pembayaran/laporan (`apps/api`), layanan analytics dasbor (`ds/api`), dan layanan Gen AI untuk bot chat (`ai/`). Front-end dibangun terpisah dari kontrak OpenAPI.

Bahasa UI, pesan error API, dan dokumentasi: **Bahasa Indonesia**. Kode, nama variabel, dan commit: Inggris.

## Struktur

```text
apps/api          Elysia + Drizzle + Postgres (skema & fungsi SQL taichan_kating). Sumber OpenAPI.
packages/shared   Enum domain (sesuai CHECK SQL), label Indonesia, format rupiah/tanggal.
ai/               FastAPI (Python) untuk intent & ekstraksi pesanan. Terpisah dari bun.
ds/               Notebook analisis + layanan analytics ds/api (FastAPI). Baca DB SQL. Python.
docs/             api-contract.md (kontrak lintas tim), openapi.json + api-reference.md (dibuat dari kode).
```

## Perintah

Runtime JS: **bun** (bukan npm/pnpm/yarn). Jalankan dari root.

| Perintah                                | Fungsi                                                                  |
| --------------------------------------- | ----------------------------------------------------------------------- |
| `bun install`                           | Install semua workspace                                                 |
| `bun run db:up`                         | Postgres 17 lewat docker compose                                        |
| `bun run db:migrate && bun run db:seed` | Skema + fungsi SQL, lalu master + 2.600 pesanan dummy (`apps/api/seed`) |
| `bun run dev`                           | API (:3000), docs di `/docs`                                            |
| `bun run check`                         | fmt:check + lint + typecheck + test. **Wajib lolos sebelum commit.**    |
| `bun run fmt` / `bun run lint:fix`      | Rapikan format (oxfmt) / perbaiki lint (oxlint)                         |
| `bun run db:generate -- --custom`       | Migrasi SQL baru (lihat skill db-migration)                             |
| `bun run openapi:export`                | Tulis ulang `docs/openapi.json` + `docs/api-reference.md`               |

Test API memakai PGlite (Postgres in-process, skema & seed SQL asli), jadi tidak butuh Docker. Python: `cd ai && pytest`, `cd ds/api && pytest`, `ruff check .`.

## Aturan kode

- TypeScript strict, ESM, `import type` untuk tipe. Impor relatif memakai ekstensi `.ts`.
- Format oleh oxfmt (tanpa titik koma, kutip tunggal, lebar 100). Jangan format manual melawan alat.
- Enum dan label domain hanya di `packages/shared`. Jangan menulis ulang string `'queued'`, `'cash'`, dst. di app; impor konstantanya.
- Uang selalu integer rupiah. Format tampilan lewat `formatRupiah` dari shared.
- Tanggal bisnis = tanggal WIB (`toBusinessDate`). Jangan pakai `new Date().toISOString().slice(0, 10)` (itu UTC).

### API (`apps/api`)

- Satu modul per domain di `src/modules/<nama>/`: `model.ts` (skema `t.*` + `.model({...})` bernama), `service.ts` (fungsi murni `(db, input) => hasil`, tanpa Elysia), `index.ts` (route).
- Setiap route punya `detail.operationId`, `summary`, `tags`, `response` per status (model bernama, error `'ApiError'`), dan untuk route terlindungi `auth: [roles]` + `detail.security`. `test/openapi.test.ts` memeriksanya.
- **Penulisan bisnis (pesanan, tahapan, pembayaran, stok, antrean) hanya lewat fungsi SQL** di `src/db/sql.ts`. Status pesanan/pembayaran diturunkan dari kolom `*_at`, tidak disimpan.
- Lempar `new AppError(status, 'KODE_ERROR', 'Pesan Indonesia')`. Jangan `throw new Error` untuk error bisnis; jangan isi properti `code` (bentrok dengan Elysia).
- Harga dan total dihitung database. Jangan percaya angka atau status pembayaran dari klien maupun isi webhook (konfirmasi ke API gateway).
- Endpoint publik yang bisa disalahgunakan memakai `RateLimiter`; rahasia dibandingkan dengan `safeEqual`.
- Ubah skema DB: migrasi SQL kustom (`bun run db:generate -- --custom`), lalu sesuaikan `schema.ts`. Jangan edit migrasi yang sudah di-merge.
- Definisi angka laporan = view `v_daily_sales` = `ds/api`. `test/reports.test.ts` membandingkan dengan view di data dummy.

### AI / DS (Python)

- AI: skema Pydantic di `ai/app/schemas.py` harus sesuai `docs/api-contract.md`. JSON camelCase.
- Playbook Asah: model utama dilatih tim dari data DS; **jangan** pakai model siap pakai atau API ChatGPT/LLM pihak ketiga sebagai model utama.
- DS: notebook dan layanan analytics `ds/api` (FastAPI, read-only) membaca database SQL `taichan_kating` (`taichan_kating_full.sql`), bukan CSV. `cd ds/api && pytest`, `ruff check .`; setelah ubah endpoint jalankan `python scripts/export_openapi.py`.
- Seed `apps/api/seed/*.sql` berasal dari `taichan_kating_full.sql`; jangan edit manual.

## Kontrak

Perubahan endpoint, field, atau definisi angka = perubahan kontrak. Dalam PR yang sama:

1. ubah kode + test,
2. `bun run openapi:export` (openapi.json + api-reference.md),
3. perbarui `docs/api-contract.md` kalau aturannya berubah,
4. sebut di deskripsi PR, karena tim Gen AI/DS ikut terdampak.

Field baru boleh ditambah. Menghapus/mengganti arti field = `/v2`.

## Git

- Branch dari `dev`: `feat/<scope>-<nama>`, `fix/...`, `docs/...`. PR ke `dev`, minimal 1 reviewer. Jangan push langsung ke `main`/`dev`.
- Conventional Commits: `feat(api): ...`, `fix(ai): ...`, `docs(ds): ...`. Scope: `api`, `shared`, `ai`, `ds`, `docs`, `ci`, `repo`.
- Jangan commit `.env`, kredensial, artefak model besar, atau `node_modules`.

## Deploy

| Bagian | Target gratis                         | Catatan                                                                                           |
| ------ | ------------------------------------- | ------------------------------------------------------------------------------------------------- |
| API    | Render / Railway / Fly.io (Docker)    | `apps/api/Dockerfile`, env lihat `.env.example` (`NODE_ENV=production`, `AUTH_SECRET`, Ngonlenin) |
| DB     | Supabase / Neon                       | Skema `taichan_kating_full.sql` (`db:migrate` mem-baseline DB yang sudah berisi skema)            |
| AI     | Render / Hugging Face Spaces (Docker) | `ai/Dockerfile`                                                                                   |

Detail di `README.md` bagian Deploy.
