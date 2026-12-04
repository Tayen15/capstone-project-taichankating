/**
 * Tulis spesifikasi OpenAPI ke docs/openapi.json (tanpa database).
 * Tim Gen AI / DS memakai file ini untuk generate client (mis. openapi-python-client).
 * CI gagal kalau file ini tidak sinkron dengan kode.
 */
import { createApp } from '../src/app.ts'
import type { Database } from '../src/db/client.ts'

const app = createApp({ db: {} as Database })
const response = await app.handle(new Request('http://localhost/openapi/json'))
if (!response.ok) throw new Error(`Gagal membaca OpenAPI: ${response.status}`)
const spec = (await response.json()) as { paths: Record<string, unknown> }

const target = new URL('../../../docs/openapi.json', import.meta.url)
await Bun.write(target, `${JSON.stringify(spec, null, 2)}\n`)
console.info(`OpenAPI ditulis ke docs/openapi.json (${Object.keys(spec.paths).length} path)`)
