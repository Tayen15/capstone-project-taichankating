import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { type AppOptions, createApp } from '../src/app.ts'
import { type Database, MIGRATIONS_FOLDER } from '../src/db/client.ts'
import * as schema from '../src/db/schema.ts'
import { readSeed } from '../src/db/seed.ts'
import {
  createMockGateway,
  type FetchFn,
  type PaymentGateway,
  createNgonleninGateway,
} from '../src/lib/payment-gateway.ts'

export const PASSWORD = 'kating123'
export const MENU = {
  original: '01a036dd-2de0-7e46-8590-67e08b9d2434',
  crispy: '01a036dd-3998-73b8-a687-7991815ef6d1',
  jeruk: '01a036dd-5108-7c24-8a37-dbb1ce4a2bbd',
  nasi: '01a036dd-54f0-7b2b-95c6-aa1d6c307511',
}
export const TABLE_M01_TOKEN = '35a240ae5af305535ec42e0829a3b2e9'

/** Postgres in-process (PGlite) + migrasi asli + master seed (+ opsional 2.600 pesanan dummy). */
export async function createTestDb({ dummy = false } = {}) {
  const client = new PGlite({ extensions: { pgcrypto } })
  const pg = drizzle(client, { schema, casing: 'snake_case' })
  await migrate(pg, { migrationsFolder: MIGRATIONS_FOLDER })
  await client.exec(await readSeed('01_master.sql'))
  if (dummy) await client.exec(await readSeed('02_dummy.sql'))
  return { db: pg as unknown as Database, client, close: () => client.close() }
}

export type TestOptions = Omit<AppOptions, 'db'> & { dummy?: boolean }

export async function createTestApp({ dummy, ...options }: TestOptions = {}) {
  const { db, client, close } = await createTestDb({ dummy })
  const app = createApp({
    ...options,
    db,
    auth: { secret: 'test-secret-'.padEnd(40, 'x'), serviceApiKey: BOT_KEY, ...options.auth },
  })

  async function req<T = any>(
    method: string,
    path: string,
    opts: { body?: unknown; token?: string; headers?: Record<string, string>; raw?: string } = {},
  ): Promise<{ status: number; body: T; headers: Headers }> {
    const headers: Record<string, string> = { ...opts.headers }
    if (opts.token) headers.authorization = `Bearer ${opts.token}`
    let body: string | undefined = opts.raw
    if (opts.body !== undefined) {
      headers['content-type'] = 'application/json'
      body = JSON.stringify(opts.body)
    } else if (opts.raw !== undefined) {
      headers['content-type'] ??= 'application/json'
    }
    const res = await app.handle(new Request(`http://localhost${path}`, { method, headers, body }))
    const text = await res.text()
    let parsed: unknown = text
    try {
      parsed = text ? JSON.parse(text) : null
    } catch {}
    return { status: res.status, body: parsed as T, headers: res.headers }
  }

  async function login(username = 'owner', password = PASSWORD): Promise<string> {
    const res = await req<{ token: string }>('POST', '/v1/auth/login', {
      body: { username, password },
    })
    if (res.status !== 200) throw new Error(`login ${username} gagal: ${JSON.stringify(res.body)}`)
    return res.body.token
  }

  return { app, db, client, close, req, login }
}

export const BOT_KEY = 'bot-key-'.padEnd(40, 'k')

/** Server Ngonlenin palsu (sesuai bentuk respons di https://api.ngonlenin.id/docs). */
export function fakeNgonlenin() {
  const store = new Map<string, { id: string; amount: number; status: string }>()
  const calls: { method: string; url: string; auth: string | null; body?: any }[] = []
  let down = false
  const data = (ref: string) => {
    const p = store.get(ref)!
    return {
      id: p.id,
      orderReference: ref,
      amount: String(p.amount),
      currency: 'idr',
      status: p.status,
      method: 'qris',
      qrCode: `000201FAKEQRIS${ref}`,
      paymentUrl: `https://pay.example/${ref}`,
      vaNumber: null,
      bank: null,
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    }
  }
  const fetchFn: FetchFn = async (url, init) => {
    if (down) throw new Error('network down')
    const headers = new Headers(init?.headers)
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    calls.push({ method: init?.method ?? 'GET', url, auth: headers.get('authorization'), body })
    if (headers.get('authorization') !== 'Bearer test-api-key') {
      return Response.json(
        { message: 'Unauthorized', data: {}, meta: { requestId: 'r' } },
        { status: 401 },
      )
    }
    const m = /\/merchants\/merchant-1\/external\/payments\/(.*)$/.exec(url)
    if (!m) return new Response('not found', { status: 404 })
    if ((init?.method ?? 'GET') === 'POST') {
      const ref = body.orderReference as string
      if (!store.has(ref))
        store.set(ref, {
          id: crypto.randomUUID(),
          amount: Number(body.amount),
          status: 'awaiting_payment',
        })
      return Response.json(
        { message: 'ok', data: data(ref), meta: { requestId: 'r' } },
        { status: 201 },
      )
    }
    const ref = decodeURIComponent(m[1]!)
    if (!store.has(ref))
      return Response.json(
        { message: 'Not found', data: {}, meta: { requestId: 'r' } },
        { status: 404 },
      )
    return Response.json({ message: 'ok', data: data(ref), meta: { requestId: 'r' } })
  }
  const gateway: PaymentGateway = createNgonleninGateway({
    apiUrl: 'https://api.ngonlenin.test',
    merchantId: 'merchant-1',
    apiKey: 'test-api-key',
    webhookSecret: 'whsec_test',
    webhookSecretNext: 'whsec_next',
    customerEmail: 'kasir@taichankating.id',
    fetchFn,
  })
  return {
    gateway,
    calls,
    setStatus(ref: string, status: string, amount?: number) {
      const p = store.get(ref)
      if (!p) throw new Error(`ref ${ref} belum dibuat`)
      p.status = status
      if (amount !== undefined) p.amount = amount
    },
    setDown(value: boolean) {
      down = value
    },
  }
}

export { createMockGateway }
