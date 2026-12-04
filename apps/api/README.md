# API (`apps/api`)

Elysia + Drizzle + PostgreSQL. Menyediakan endpoint pesanan, antrean, menu, dan laporan, plus spesifikasi OpenAPI di `/openapi`. Tipe `App` diekspor untuk Eden Treaty di web.

```text
src/
├── app.ts              # createApp(): plugin, OpenAPI, modul /v1
├── index.ts            # entry server (env, migrasi opsional, graceful shutdown)
├── env.ts
├── db/                 # schema.ts, client.ts, migrate.ts, seed.ts
├── lib/                # errors.ts (AppError, format error), schema.ts (tEnum, IsoDate, Rupiah)
└── modules/<domain>/   # model.ts · service.ts · index.ts
drizzle/                # migrasi SQL (dibuat drizzle-kit, jangan edit manual)
test/                   # bun test + PGlite
scripts/export-openapi.ts
```

| Perintah (dari root)                             | Fungsi                                |
| ------------------------------------------------ | ------------------------------------- |
| `bun run dev:api`                                | Server dengan watch, baca `.env` root |
| `bun run --filter @taichan/api test`             | Test (PGlite, tanpa Docker)           |
| `bun run db:generate` / `db:migrate` / `db:seed` | Migrasi dan data awal                 |
| `bun run --filter @taichan/api db:studio`        | Drizzle Studio                        |
| `bun run openapi:export`                         | Tulis `docs/openapi.json`             |

| Env                 | Wajib | Isi                                                      |
| ------------------- | ----- | -------------------------------------------------------- |
| `DATABASE_URL`      | ya    | Connection string Postgres                               |
| `API_PORT` / `PORT` |       | Default 3000                                             |
| `CORS_ORIGINS`      |       | Origin web, pisah koma. Default `http://localhost:4321`  |
| `RUN_MIGRATIONS`    |       | `true` = migrasi saat start (dipakai di Docker/produksi) |
| `DB_POOL_MAX`       |       | Ukuran pool koneksi                                      |
| `DB_PREPARE`        |       | `false` untuk pooler mode transaction (Supabase/Neon)    |

Cara menambah endpoint: `.claude/skills/add-api-endpoint/SKILL.md`. Kontrak: `docs/api-contract.md`.
