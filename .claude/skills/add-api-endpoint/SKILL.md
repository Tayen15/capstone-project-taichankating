---
name: add-api-endpoint
description: Tambah atau ubah endpoint di apps/api (Elysia + Drizzle) lengkap dengan model OpenAPI bernama, test, export openapi.json, dan hook web. Pakai saat diminta membuat endpoint, route, atau field API baru.
---

# Tambah endpoint API

Contoh lengkap: `apps/api/src/modules/menus/` (paling kecil) dan `orders/` (dengan transaksi).

1. **Model** (`src/modules/<domain>/model.ts`)
   - Skema pakai `t.*` dari elysia. Enum: `tEnum(KONSTANTA_SHARED, 'deskripsi')` dari `src/lib/schema.ts`. Tanggal: `IsoDate` / `IsoDateTime`. Uang: `Rupiah`.
   - Daftarkan di `.model({ NamaSkema })` supaya muncul di `components.schemas` OpenAPI.
2. **Service** (`service.ts`): fungsi `async (db: Database, input) => dto`. Tanpa Elysia. Error bisnis: `throw new AppError(409, 'KODE', 'Pesan Indonesia')` atau `notFound('Pesanan')`.
3. **Route** (`index.ts`):
   ```ts
   .post('/:id/sesuatu', ({ params, body }) => doSomething(db, params.id, body), {
     params: t.Object({ id: t.String({ format: 'uuid' }) }),
     body: 'NamaBody',
     parse: 'json',
     response: { 200: 'NamaRespons', 404: 'ApiError', 409: 'ApiError' },
     detail: { operationId: 'doSomething', summary: 'Kalimat pendek Indonesia' },
   })
   ```
   Path di modul berprefix: tulis `''`, bukan `'/'` (menghindari trailing slash).
   Modul baru: daftarkan di `src/app.ts` dalam `group('/v1', ...)` dan tambah tag.
4. **Test** di `apps/api/test/*.test.ts` memakai `createTestApp()` dari `test/helpers.ts` (PGlite, tanpa Docker). Uji jalur sukses dan setiap kode error.
5. `bun run openapi:export` lalu commit `docs/openapi.json`.
6. **Web**: tambah key di `apps/web/src/lib/query/keys.ts`, `queryOptions` di `options.ts` (fetcher `unwrap(api.v1....)`, tipe diekspor dari `Awaited<ReturnType<...>>`), atau hook mutasi di `mutations.ts` (isi `meta.errorTitle`, invalidasi key yang terdampak di `onSettled`/`onSuccess`).
7. Kalau aturan berubah (kode error, definisi angka, alur status): perbarui `docs/api-contract.md`.
8. `bun run check`.
