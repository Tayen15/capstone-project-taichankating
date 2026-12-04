/** Helper TypeBox untuk enum domain, supaya OpenAPI menampilkan nilai yang valid. */
import { t } from 'elysia'

/**
 * Enum string. `t.UnionEnum` bawaan Elysia otomatis memberi `default` = nilai pertama,
 * sehingga query/field opsional diam-diam terisi. Default itu dihapus di sini.
 */
export function tEnum<const T extends readonly string[]>(values: T, description?: string) {
  const schema = t.UnionEnum(values as unknown as [T[number], ...T[number][]], { description })
  delete (schema as { default?: unknown }).default
  return schema
}

export const IsoDate = t.String({
  format: 'date',
  pattern: '^\\d{4}-\\d{2}-\\d{2}$',
  description: 'Tanggal bisnis WIB (YYYY-MM-DD)',
  examples: ['2026-12-04'],
})

export const IsoDateTime = t.String({ format: 'date-time', examples: ['2026-12-04T14:14:00.000Z'] })

export const Rupiah = t.Integer({ minimum: 0, description: 'Rupiah, tanpa desimal' })
