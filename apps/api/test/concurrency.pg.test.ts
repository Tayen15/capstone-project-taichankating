/**
 * Uji race condition dengan request PARALEL di PostgreSQL sungguhan (bukan PGlite, yang hanya
 * satu koneksi sehingga tidak bisa benar-benar bersamaan).
 *
 * Jalan kalau `CONCURRENCY_DATABASE_URL` diisi (koneksi admin, mis. postgresql://localhost:5432/postgres):
 *   CONCURRENCY_DATABASE_URL=postgresql://localhost:5432/postgres bun test test/concurrency.pg.test.ts
 * Membuat database sementara, menjalankan migrasi + seed master asli, lalu menghapusnya.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { toBusinessDate } from '@taichan/shared'
import { sql } from 'drizzle-orm'
import postgres from 'postgres'
import { createApp } from '../src/app.ts'
import { createDb, type DbHandle, rowsOf } from '../src/db/client.ts'
import { readSeed } from '../src/db/seed.ts'
import { BOT_KEY, fakeNgonlenin, MENU, PASSWORD } from './helpers.ts'

const ADMIN_URL = process.env.CONCURRENCY_DATABASE_URL
const suite = ADMIN_URL ? describe : describe.skip
const N = 12

let admin: ReturnType<typeof postgres>
let dbName: string
let handle: DbHandle
let app: ReturnType<typeof createApp>
let ng: ReturnType<typeof fakeNgonlenin>
let owner: string
let kasir: string

async function req(
  method: string,
  path: string,
  opts: { body?: unknown; token?: string; headers?: Record<string, string> } = {},
) {
  const headers: Record<string, string> = { ...opts.headers }
  if (opts.token) headers.authorization = `Bearer ${opts.token}`
  if (opts.body !== undefined) headers['content-type'] = 'application/json'
  const res = await app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    }),
  )
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}
const parallel = <T>(n: number, fn: (i: number) => Promise<T>) =>
  Promise.all(Array.from({ length: n }, (_, i) => fn(i)))
const count = (rows: { status: number }[], status: number) =>
  rows.filter((r) => r.status === status).length
const order = (extra: Record<string, unknown> = {}) => ({
  customerName: 'Paralel',
  source: 'cashier',
  type: 'dine_in',
  items: [{ menuId: MENU.crispy, quantity: 1 }],
  ...extra,
})
const q = async <T>(query: ReturnType<typeof sql>) => rowsOf<T>(await handle.db.execute(query))

suite('race conditions (PostgreSQL, request paralel)', () => {
  beforeAll(async () => {
    admin = postgres(ADMIN_URL!, { max: 1, onnotice: () => {} })
    dbName = `tk_conc_${crypto.randomUUID().slice(0, 8)}`
    await admin.unsafe(`CREATE DATABASE "${dbName}"`)
    const url = new URL(ADMIN_URL!)
    url.pathname = `/${dbName}`
    handle = createDb(url.toString())
    await handle.migrate()
    await handle.execScript(await readSeed('01_master.sql'))
    ng = fakeNgonlenin()
    app = createApp({
      db: handle.db,
      gateway: ng.gateway,
      auth: { secret: 'conc-secret-'.padEnd(40, 'x'), serviceApiKey: BOT_KEY },
    })
    const login = async (username: string) =>
      (await req('POST', '/v1/auth/login', { body: { username, password: PASSWORD } })).body
        .token as string
    owner = await login('owner')
    kasir = await login('kasir1')
  }, 120_000)

  afterAll(async () => {
    await handle?.close()
    await admin?.unsafe(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`)
    await admin?.end()
  })

  test('nomor antrean unik & berurutan tanpa loncat', async () => {
    const res = await parallel(N, () => req('POST', '/v1/orders', { token: kasir, body: order() }))
    expect(count(res, 201)).toBe(N)
    const numbers = res.map((r) => r.body.queueNumber as number).sort((a, b) => a - b)
    expect(new Set(numbers).size).toBe(N)
    expect(numbers.at(-1)! - numbers[0]! + 1).toBe(N)
  })

  test('Idempotency-Key sama dikirim bersamaan → tepat satu pesanan', async () => {
    const key = crypto.randomUUID()
    const res = await parallel(N, () =>
      req('POST', '/v1/orders', {
        token: kasir,
        body: order(),
        headers: { 'idempotency-key': key },
      }),
    )
    expect(new Set(res.map((r) => r.body.id)).size).toBe(1)
    expect(count(res, 201)).toBe(1)
    const [row] = await q<{ n: number }>(
      sql`SELECT count(*)::int AS n FROM orders WHERE client_request_id = ${key}::uuid`,
    )
    expect(row!.n).toBe(1)
  })

  test('Idempotency-Key dipakai ulang oleh pemanggil lain → ditolak, bukan bocor', async () => {
    const key = crypto.randomUUID()
    expect(
      (
        await req('POST', '/v1/orders', {
          token: kasir,
          body: order(),
          headers: { 'idempotency-key': key },
        })
      ).status,
    ).toBe(201)
    const reused = await req('POST', '/v1/orders', {
      headers: { 'x-api-key': BOT_KEY, 'idempotency-key': key },
      body: order({ source: 'whatsapp', customerWa: '6281234567890' }),
    })
    expect(reused.status).toBe(409)
    expect(reused.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED')
  })

  test('bayar tunai dobel bersamaan → tepat satu lunas', async () => {
    const o = (await req('POST', '/v1/orders', { token: kasir, body: order() })).body
    const res = await parallel(N, (i) =>
      req('POST', `/v1/orders/${o.id}/payments`, {
        token: kasir,
        body: { method: i % 2 ? 'cash' : 'qris_manual' },
      }),
    )
    expect(count(res, 201)).toBe(1)
    expect(count(res, 409)).toBe(N - 1)
    const [row] = await q<{ n: number }>(
      sql`SELECT count(*)::int AS n FROM payments WHERE order_id = ${o.id}::uuid AND paid_at IS NOT NULL`,
    )
    expect(row!.n).toBe(1)
    const paid = res.find((r) => r.status === 201)!.body
    expect(paid.status).toBe('paid')
  })

  test('QRIS online diminta bersamaan → satu pembayaran, satu QR, satu charge di gateway', async () => {
    const o = (await req('POST', '/v1/orders', { token: kasir, body: order() })).body
    const before = ng.calls.filter((c) => c.method === 'POST').length
    const res = await parallel(N, () =>
      req('POST', `/v1/orders/${o.id}/payments`, { token: kasir, body: { method: 'gateway' } }),
    )
    expect(res.every((r) => r.status === 201)).toBe(true)
    expect(new Set(res.map((r) => r.body.id)).size).toBe(1)
    expect(res.every((r) => r.body.qrContent && r.body.status === 'pending')).toBe(true)
    const refs = new Set(
      ng.calls
        .slice(before)
        .filter((c) => c.method === 'POST')
        .map((c) => c.body.orderReference),
    )
    expect(refs.size).toBe(1)
    const [row] = await q<{ n: number }>(
      sql`SELECT count(*)::int AS n FROM payments WHERE order_id = ${o.id}::uuid`,
    )
    expect(row!.n).toBe(1)
  })

  test('bayar vs batal bersamaan → hanya salah satu yang menang', async () => {
    for (let round = 0; round < 6; round++) {
      const o = (await req('POST', '/v1/orders', { token: kasir, body: order() })).body
      await Promise.all([
        req('POST', `/v1/orders/${o.id}/payments`, { token: kasir, body: { method: 'cash' } }),
        req('POST', `/v1/orders/${o.id}/stage`, {
          token: kasir,
          body: { stage: 'cancelled', reason: 'tes' },
        }),
      ])
      const now = (await req('GET', `/v1/orders/${o.id}`, { token: kasir })).body
      expect(now.paid && now.status === 'cancelled').toBe(false)
      expect(now.paid || now.status === 'cancelled').toBe(true)
    }
  })

  test('dua karyawan mengubah tahap bersamaan dengan expectedStatus → satu menang, satu STALE_STATE', async () => {
    const o = (await req('POST', '/v1/orders', { token: kasir, body: order() })).body
    const res = await Promise.all([
      req('POST', `/v1/orders/${o.id}/stage`, {
        token: kasir,
        body: { stage: 'processing', expectedStatus: 'queued' },
      }),
      req('POST', `/v1/orders/${o.id}/stage`, {
        token: kasir,
        body: { stage: 'cancelled', expectedStatus: 'queued', reason: 'x' },
      }),
    ])
    expect(count(res, 200)).toBe(1)
    expect(res.find((r) => r.status === 409)!.body.error.code).toBe('STALE_STATE')
  })

  test('stok terbatas diserbu pesanan paralel → tidak oversell', async () => {
    const date = toBusinessDate()
    await req('PUT', `/v1/stocks/${date}`, {
      token: owner,
      body: { items: [{ menuId: MENU.jeruk, initialStock: 5 }] },
    })
    const res = await parallel(N, () =>
      req('POST', '/v1/orders', {
        token: kasir,
        body: order({ items: [{ menuId: MENU.jeruk, quantity: 1 }] }),
      }),
    )
    expect(count(res, 201)).toBe(5)
    expect(count(res, 409)).toBe(N - 5)
    const [row] = await q<{ r: number }>(
      sql`SELECT remaining_stock AS r FROM daily_stocks WHERE menu_id = ${MENU.jeruk}::uuid AND stock_date = ${date}::date`,
    )
    expect(row!.r).toBe(0)
  })

  test('stok awal tidak boleh diturunkan di bawah porsi terjual (pembatalan tetap bisa)', async () => {
    const date = toBusinessDate()
    await req('PUT', `/v1/stocks/${date}`, {
      token: owner,
      body: { items: [{ menuId: MENU.nasi, initialStock: 3 }] },
    })
    const o = (
      await req('POST', '/v1/orders', {
        token: kasir,
        body: order({ items: [{ menuId: MENU.nasi, quantity: 2 }] }),
      })
    ).body
    const lower = await req('PUT', `/v1/stocks/${date}`, {
      token: owner,
      body: { items: [{ menuId: MENU.nasi, initialStock: 1 }] },
    })
    expect(lower.status).toBe(409)
    expect(lower.body.error.code).toBe('STOCK_BELOW_SOLD')
    const cancel = await req('POST', `/v1/orders/${o.id}/stage`, {
      token: kasir,
      body: { stage: 'cancelled', reason: 'tes' },
    })
    expect(cancel.status).toBe(200)
  })

  test('dua owner saling menurunkan role bersamaan → tetap ada owner aktif', async () => {
    const created = await req('POST', '/v1/users', {
      token: owner,
      body: { username: 'owner2', fullName: 'Owner Dua', password: 'rahasia123', role: 'owner' },
    })
    expect(created.status).toBe(201)
    const owner2 = (
      await req('POST', '/v1/auth/login', { body: { username: 'owner2', password: 'rahasia123' } })
    ).body.token
    const me = (await req('GET', '/v1/auth/me', { token: owner })).body
    await Promise.all([
      req('PATCH', `/v1/users/${created.body.id}`, { token: owner, body: { role: 'cashier' } }),
      req('PATCH', `/v1/users/${me.id}`, { token: owner2, body: { role: 'cashier' } }),
    ])
    const [row] = await q<{ n: number }>(
      sql`SELECT count(*)::int AS n FROM users WHERE role = 'owner' AND deactivated_at IS NULL`,
    )
    expect(row!.n).toBe(1)
    // Pulihkan: owner yang tersisa mengembalikan role owner utama untuk test berikutnya.
    const ownerStillOwner =
      (await req('GET', '/v1/auth/me', { token: owner })).body?.role === 'owner'
    if (!ownerStillOwner) {
      const restored = await req('PATCH', `/v1/users/${me.id}`, {
        token: owner2,
        body: { role: 'owner' },
      })
      expect(restored.status).toBe(200)
      owner = (
        await req('POST', '/v1/auth/login', { body: { username: 'owner', password: PASSWORD } })
      ).body.token
    }
  })

  test('menu diubah dua orang bersamaan dengan expectedUpdatedAt → satu STALE_STATE', async () => {
    const menu = (await req('GET', '/v1/menus')).body.data.find((m: any) => m.id === MENU.original)
    const cats = (await req('GET', '/v1/menu-categories')).body.data
    const res = await Promise.all([
      req('PATCH', `/v1/menus/${MENU.original}`, {
        token: owner,
        body: { price: 21000, expectedUpdatedAt: menu.updatedAt },
      }),
      req('PATCH', `/v1/menus/${MENU.original}`, {
        token: owner,
        body: { categoryId: cats[3].id, expectedUpdatedAt: menu.updatedAt },
      }),
    ])
    expect(count(res, 200)).toBe(1)
    expect(res.find((r) => r.status === 409)!.body.error.code).toBe('STALE_STATE')
  })

  test('webhook paid yang sama dikirim berkali-kali bersamaan → diterapkan sekali', async () => {
    const o = (await req('POST', '/v1/orders', { token: kasir, body: order() })).body
    const pay = (
      await req('POST', `/v1/orders/${o.id}/payments`, {
        token: kasir,
        body: { method: 'gateway' },
      })
    ).body
    ng.setStatus(pay.id, 'paid')
    const { createHmac } = await import('node:crypto')
    const raw = JSON.stringify({
      id: 'evt_conc',
      type: 'payment.paid',
      data: { orderReference: pay.id },
    })
    const sig = createHmac('sha256', 'whsec_test').update(raw).digest('hex')
    const res = await parallel(N, () =>
      app
        .handle(
          new Request('http://localhost/v1/webhooks/ngonlenin', {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'x-ngonlenin-signature': sig,
              'x-ngonlenin-event': 'payment.paid',
            },
            body: raw,
          }),
        )
        .then(async (r) => ({ status: r.status, body: (await r.json()) as { result: string } })),
    )
    expect(res.every((r) => r.status === 200)).toBe(true)
    expect(res.filter((r) => r.body.result === 'applied').length).toBe(1)
    const [row] = await q<{ n: number }>(
      sql`SELECT count(*)::int AS n FROM payments WHERE order_id = ${o.id}::uuid AND paid_at IS NOT NULL`,
    )
    expect(row!.n).toBe(1)
  })
})
