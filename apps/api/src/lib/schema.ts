/**
 * Helper TypeBox bersama. Semua bentuk request/response didefinisikan dengan helper ini supaya
 * OpenAPI konsisten: enum menampilkan nilai valid, tanggal & uang punya format yang jelas,
 * dan daftar selalu `{ data, meta }`.
 */
import { type TSchema, t } from 'elysia'

/**
 * Enum string. `t.UnionEnum` bawaan Elysia otomatis memberi `default` = nilai pertama,
 * sehingga query/field opsional diam-diam terisi. Default itu dihapus di sini.
 */
export function tEnum<const T extends readonly string[]>(values: T, description?: string) {
  const schema = t.UnionEnum(values as unknown as [T[number], ...T[number][]], { description })
  delete (schema as { default?: unknown }).default
  return schema
}

export const Uuid = (description?: string) =>
  t.String({ format: 'uuid', description, examples: ['01a036dd-2de0-7e46-8590-67e08b9d2434'] })

export const IsoDate = t.String({
  format: 'date',
  pattern: '^\\d{4}-\\d{2}-\\d{2}$',
  description: 'Tanggal bisnis WIB (YYYY-MM-DD)',
  examples: ['2026-11-21'],
})

export const IsoDateTime = t.String({
  format: 'date-time',
  description: 'Waktu ISO 8601 (UTC)',
  examples: ['2026-11-21T12:14:00.000Z'],
})

export const NullableDateTime = t.Nullable(IsoDateTime)

/** Optimistic concurrency: kirim `updatedAt` yang terakhir dilihat. Beda → 409 STALE_STATE. */
export const ExpectedUpdatedAt = t.String({
  format: 'date-time',
  description:
    'Opsional. Nilai `updatedAt` saat data dibuka. Kalau sudah diubah orang lain → 409 STALE_STATE (perubahan tidak saling menimpa).',
})

export const Rupiah = t.Integer({
  minimum: 0,
  description: 'Rupiah, tanpa desimal',
  examples: [25000],
})

/** Nomor WhatsApp format internasional tanpa `+`, sesuai CHECK `^62[0-9]{8,13}$`. */
export const WhatsappNumber = t.String({
  pattern: '^62[0-9]{8,13}$',
  description: 'Nomor WhatsApp, format 62xxxxxxxxxx',
  examples: ['6281234567890'],
})

export const PaginationQuery = {
  page: t.Optional(t.Integer({ minimum: 1, default: 1, description: 'Halaman, mulai 1' })),
  limit: t.Optional(
    t.Integer({ minimum: 1, maximum: 200, default: 50, description: 'Isi per halaman' }),
  ),
}

export const PageMeta = t.Object({
  page: t.Integer({ minimum: 1 }),
  limit: t.Integer({ minimum: 1 }),
  total: t.Integer({ minimum: 0 }),
  totalPages: t.Integer({ minimum: 0 }),
})

/** Respons daftar berhalaman: `{ data: T[], meta: { page, limit, total, totalPages } }`. */
export const Paginated = <T extends TSchema>(item: T, description?: string) =>
  t.Object({ data: t.Array(item), meta: PageMeta }, { description })

/** Respons daftar tanpa halaman: `{ data: T[] }`. */
export const List = <T extends TSchema>(item: T, description?: string) =>
  t.Object({ data: t.Array(item) }, { description })

export function pageMeta(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) }
}

/** Header idempotensi untuk POST yang tidak boleh dobel (mis. tombol ditekan dua kali). */
export const IdempotencyHeader = t.Object({
  'idempotency-key': t.Optional(
    t.String({
      format: 'uuid',
      description:
        'UUID acak per aksi (crypto.randomUUID()). Kirim ulang dengan nilai sama = hasil yang sama, tidak dobel.',
    }),
  ),
})

export const iso = (d: Date | null | undefined): string | null => (d ? d.toISOString() : null)
