---
name: db-migration
description: Ubah skema database Postgres (Drizzle) di apps/api dengan aman, termasuk generate migrasi, seed, dan test. Pakai saat diminta menambah tabel, kolom, index, atau enum.
---

# Migrasi database

1. Edit `apps/api/src/db/schema.ts`. Nama kolom ditulis camelCase di TS; Drizzle memetakan ke snake_case (`casing: 'snake_case'`).
   - Enum: tambah nilai di `packages/shared/src/domain.ts` dulu, lalu `pgEnum` mengikutinya. Tambah label di `labels.ts`.
   - Kolom baru di tabel berisi data: beri `default` atau buat nullable.
2. `bun run db:generate` → file baru di `apps/api/drizzle/`. Baca SQL-nya. Jangan edit migrasi lama yang sudah di-merge.
3. Lokal: `bun run db:up && bun run db:migrate`. Produksi: container API menjalankan migrasi saat start kalau `RUN_MIGRATIONS=true`.
4. Kalau kolom berasal dari data DS, perbarui `src/db/seed.ts`.
5. Sesuaikan model API (`src/modules/*/model.ts`), DTO di service, lalu `bun run openapi:export`.
6. `bun run check` (test memakai PGlite dan menjalankan semua migrasi dari nol).
