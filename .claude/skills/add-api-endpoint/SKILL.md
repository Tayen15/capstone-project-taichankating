---
name: add-api-endpoint
description: Tambah atau ubah endpoint di apps/api (Elysia + Drizzle + fungsi SQL) lengkap dengan model OpenAPI bernama, auth, test, dan export docs (openapi.json + api-reference.md). Pakai saat diminta membuat endpoint, route, atau field API baru.
---

# Tambah endpoint API

Contoh lengkap: `apps/api/src/modules/menus/` (paling kecil) dan `orders/` (fungsi SQL + idempotensi).

Aturan inti: penulisan bisnis (pesanan, tahapan, pembayaran, stok, antrean) WAJIB lewat fungsi SQL di `src/db/sql.ts`, bukan INSERT/UPDATE langsung. Status diturunkan dari kolom `*_at` (`deriveOrderStatus`).

1. **Model** (`src/modules/<domain>/model.ts`)
   - Skema pakai `t.*` dari elysia. Enum: `tEnum(KONSTANTA_SHARED, 'deskripsi')` dari `src/lib/schema.ts`. Tanggal: `IsoDate` / `IsoDateTime`. Uang: `Rupiah`.
   - Daftarkan di `.model({ NamaSkema })` supaya muncul di `components.schemas` OpenAPI.
2. **Service** (`service.ts`): fungsi `async (db: Database, input) => dto`. Tanpa Elysia. Error bisnis: `throw new AppError(409, 'KODE', 'Pesan Indonesia')` atau `notFound('Pesanan')`.
3. **Route** (`index.ts`):
   ```ts
   .post('/:id/sesuatu', ({ params, body, actorId }) => doSomething(db, params.id, body, actorId), {
     auth: ['owner', 'cashier'],            // hapus untuk endpoint publik
     params: t.Object({ id: Uuid('ID pesanan') }),
     body: 'NamaBody',
     response: { 200: 'NamaRespons', 401: 'ApiError', 403: 'ApiError', 404: 'ApiError', 409: 'ApiError', 422: 'ApiError' },
     detail: {
       operationId: 'doSomething',
       summary: 'Kalimat pendek Indonesia',
       description: rolesNote(['owner', 'cashier']),
       security: security(['owner', 'cashier']),
     },
   })
   ```
   Endpoint publik yang bisa disalahgunakan: tambahkan `RateLimiter` (`src/lib/security.ts`).
   Path di modul berprefix: tulis `''`, bukan `'/'` (menghindari trailing slash).
   Modul baru: daftarkan di `src/app.ts` dalam `group('/v1', ...)` dan tambah tag.
4. **Test** di `apps/api/test/*.test.ts` memakai `createTestApp()` dari `test/helpers.ts` (PGlite, tanpa Docker). Uji jalur sukses dan setiap kode error.
5. `bun run openapi:export` lalu commit `docs/openapi.json` dan `docs/api-reference.md` (test `openapi.test.ts` memastikan setiap route terdokumentasi).
6. Kalau aturan berubah (kode error, definisi angka, alur status): perbarui `docs/api-contract.md`.
7. `bun run check`.
