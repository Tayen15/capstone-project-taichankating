/**
 * Generate dokumentasi API dari kode (tanpa database):
 *   - docs/openapi.json     spesifikasi OpenAPI 3 (untuk Scalar, Postman, generator client)
 *   - docs/api-reference.md referensi semua endpoint dalam markdown (dibaca di GitHub)
 * CI gagal kalau kedua file ini tidak sinkron dengan kode.
 */
import { createApp } from '../src/app.ts'
import type { Database } from '../src/db/client.ts'

type Schema = Record<string, any>
type Spec = {
  info: { title: string; version: string; description: string }
  paths: Record<string, Record<string, Schema>>
  components: { schemas?: Record<string, Schema> }
}

const app = createApp({ db: {} as Database })
const response = await app.handle(new Request('http://localhost/docs/json'))
if (!response.ok) throw new Error(`Gagal membaca OpenAPI: ${response.status}`)
const spec = (await response.json()) as Spec

const root = new URL('../../../docs/', import.meta.url)
await Bun.write(new URL('openapi.json', root), `${JSON.stringify(spec, null, 2)}\n`)

// ------------------------------------------------------------------ markdown

const resolve = (s: Schema | undefined): Schema | undefined => {
  if (!s) return s
  if (s.$ref) return resolve(spec.components.schemas?.[String(s.$ref).split('/').pop()!])
  return s
}

function typeOf(s: Schema | undefined): string {
  const r = resolve(s)
  if (!r) return 'any'
  if (r.anyOf) {
    const parts = r.anyOf.map(typeOf).filter((p: string) => p !== 'null')
    const nullable = r.anyOf.some((x: Schema) => resolve(x)?.type === 'null')
    return `${[...new Set(parts)].join(' \\| ')}${nullable ? ' \\| null' : ''}`
  }
  if (r.enum) return r.enum.map((e: string) => `\`${e}\``).join(' \\| ')
  if (r.const !== undefined) return `\`${r.const}\``
  if (r.type === 'array') return `${typeOf(r.items)}[]`
  if (r.type === 'object') return 'object'
  return r.format ? `${r.type} (${r.format})` : String(r.type ?? 'any')
}

const cell = (text: unknown) =>
  String(text ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\n+/g, ' ')

function fields(s: Schema | undefined, prefix = '', depth = 0): string[] {
  const r = resolve(s)
  if (!r || depth > 2) return []
  const obj = r.type === 'array' ? resolve(r.items) : r
  if (!obj?.properties) return []
  const required = new Set<string>(obj.required ?? [])
  return Object.entries(obj.properties).flatMap(([name, prop]) => {
    const p = resolve(prop as Schema)!
    const row = `| \`${prefix}${name}\` | ${typeOf(p)} | ${required.has(name) ? 'ya' : ''} | ${cell(p.description)} |`
    const inner = resolve(p.type === 'array' ? p.items : p)
    const nested =
      inner?.properties && depth < 1
        ? fields(p, `${prefix}${name}${p.type === 'array' ? '[]' : ''}.`, depth + 1)
        : []
    return [row, ...nested]
  })
}

const lines: string[] = [
  `# ${spec.info.title} — Referensi Endpoint`,
  '',
  `> **Dibuat otomatis** dari kode oleh \`bun run openapi:export\` (versi ${spec.info.version}). Jangan edit manual.`,
  '> Docs interaktif: `GET /docs` (Scalar), spesifikasi mesin: [`openapi.json`](./openapi.json),',
  '> aturan lintas tim: [`api-contract.md`](./api-contract.md).',
  '',
  spec.info.description,
  '',
]

const byTag = new Map<string, { method: string; path: string; op: Schema }[]>()
for (const [path, methods] of Object.entries(spec.paths)) {
  for (const [method, op] of Object.entries(methods)) {
    const tag = op.tags?.[0] ?? 'Lainnya'
    byTag.set(tag, [...(byTag.get(tag) ?? []), { method: method.toUpperCase(), path, op }])
  }
}

lines.push(
  '## Daftar endpoint',
  '',
  '| Method | Path | Ringkasan | Akses |',
  '| --- | --- | --- | --- |',
)
for (const [, ops] of byTag) {
  for (const { method, path, op } of ops) {
    const access = op.security?.length
      ? op.security
          .map((s: Schema) => (Object.keys(s)[0] === 'bearerAuth' ? 'login' : 'API key bot'))
          .join(' / ')
      : 'publik'
    lines.push(
      `| \`${method}\` | \`${path}\` | [${cell(op.summary)}](#${op.operationId.toLowerCase()}) | ${access} |`,
    )
  }
}
lines.push('')

for (const [tag, ops] of byTag) {
  lines.push(`## ${tag}`, '')
  for (const { method, path, op } of ops) {
    lines.push(`### ${op.operationId}`, '', `\`${method} ${path}\` — **${op.summary}**`, '')
    if (op.description) lines.push(op.description, '')
    const params = (op.parameters ?? []) as Schema[]
    if (params.length) {
      lines.push(
        '| Parameter | Lokasi | Tipe | Wajib | Keterangan |',
        '| --- | --- | --- | --- | --- |',
      )
      for (const p of params) {
        lines.push(
          `| \`${p.name}\` | ${p.in} | ${typeOf(p.schema)} | ${p.required ? 'ya' : ''} | ${cell(p.description ?? p.schema?.description)} |`,
        )
      }
      lines.push('')
    }
    const body = op.requestBody?.content?.['application/json']?.schema
    const bodyFields = fields(body)
    if (bodyFields.length) {
      lines.push(
        '**Body**',
        '',
        '| Field | Tipe | Wajib | Keterangan |',
        '| --- | --- | --- | --- |',
        ...bodyFields,
        '',
      )
    }
    lines.push('**Respons**', '', '| Status | Isi |', '| --- | --- |')
    for (const [status, res] of Object.entries(op.responses ?? {}) as [string, Schema][]) {
      const schema = res.content?.['application/json']?.schema
      const ref = schema?.$ref ? String(schema.$ref).split('/').pop() : schema ? typeOf(schema) : ''
      lines.push(`| ${status} | ${cell(ref || res.description || '')} |`)
    }
    lines.push('')
  }
}

lines.push('## Model', '')
for (const [name, schema] of Object.entries(spec.components.schemas ?? {})) {
  const rows = fields(schema)
  if (!rows.length) continue
  lines.push(`### ${name}`, '')
  if (schema.description) lines.push(schema.description, '')
  lines.push('| Field | Tipe | Wajib | Keterangan |', '| --- | --- | --- | --- |', ...rows, '')
}

await Bun.write(
  new URL('api-reference.md', root),
  `${lines.join('\n').replace(/\n{3,}/g, '\n\n')}\n`,
)
console.info(
  `Docs ditulis: docs/openapi.json & docs/api-reference.md (${Object.keys(spec.paths).length} path, ${[...byTag.values()].flat().length} operasi)`,
)
