---
name: db-migration
description: Ubah skema database Postgres di apps/api dengan aman (migrasi SQL kustom + Drizzle schema), termasuk fungsi SQL, seed, dan test. Pakai saat diminta menambah tabel, kolom, index, CHECK, fungsi, atau view.
---

# Migrasi database

Skema sumber = SQL (`apps/api/drizzle/0000_taichan_schema.sql`, asal `taichan_kating_full.sql`): tabel, CHECK, index parsial, trigger, fungsi transaksi, dan view. `src/db/schema.ts` hanya cermin bertipe untuk query.

1. `bun run db:generate -- --custom --name <nama_singkat>` → file kosong baru di `apps/api/drizzle/`.
2. Tulis SQL-nya sendiri. Pisahkan setiap perintah dengan baris `--> statement-breakpoint` (migrator menjalankan satu perintah per potongan; blok `$$ … $$` fungsi tetap satu potongan).
   - Ubah fungsi: `CREATE OR REPLACE FUNCTION …` lengkap (contoh: `0001_fix_qr_order_queue_counter.sql`).
   - Kategori tetap (kanal, metode bayar, …) = `varchar` + CHECK; tambah nilai = ganti constraint, lalu tambah di `packages/shared/src/domain.ts` & `labels.ts`.
   - Kolom baru di tabel berisi data: beri default atau nullable.
3. Jangan edit migrasi yang sudah di-merge / sudah jalan di Supabase.
4. Sesuaikan `src/db/schema.ts` (dan `src/db/sql.ts` kalau signature fungsi berubah), model & service modul, lalu `bun run openapi:export`.
5. Lokal: `bun run db:migrate`. Production: `RUN_MIGRATIONS=true` saat start atau `bun run db:migrate` dengan `DATABASE_URL` production.
6. Kalau ada kolom yang dipakai analitik, cek juga `ds/api` (salin DDL ke `ds/api/sql/schema.sql`) dan notebook.
7. `bun run check` (test menjalankan semua migrasi dari nol di PGlite + seed SQL).
