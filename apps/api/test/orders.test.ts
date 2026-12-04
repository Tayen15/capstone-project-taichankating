import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { toBusinessDate } from '@taichan/shared'
import type { App } from '../src/app.ts'
import { createOrder } from '../src/modules/orders/service.ts'
import { createTestApp, json } from './helpers.ts'

let app: App
let close: () => Promise<void>
let db: Awaited<ReturnType<typeof createTestApp>>['db']

beforeAll(async () => {
  ;({ app, close, db } = await createTestApp())
})
afterAll(() => close())

async function call<T = any>(method: string, path: string, body?: unknown) {
  const res = await app.handle(json(method, path, body))
  return { status: res.status, body: (await res.json()) as T }
}

describe('menus', () => {
  test('lists active menus from ds/data/menus.csv', async () => {
    const { status, body } = await call('GET', '/v1/menus')
    expect(status).toBe(200)
    expect(body).toHaveLength(13)
    expect(body[0]).toEqual({
      id: 'M01',
      name: 'Taichan Original',
      category: 'sate',
      price: 20000,
      isActive: true,
    })
  })

  test('filters by category', async () => {
    const { body } = await call('GET', '/v1/menus?category=minuman')
    expect(body.every((m: { category: string }) => m.category === 'minuman')).toBe(true)
  })
})

describe('orders', () => {
  test('creates order, computes total from menu prices, assigns queue number', async () => {
    const { status, body } = await call('POST', '/v1/orders', {
      customerName: '  Raka  ',
      type: 'bungkus',
      items: [
        { menuId: 'M04', quantity: 2, spiceLevel: 'pedas', sambalDipisah: true, note: 'garing' },
        { menuId: 'M09', quantity: 1, spiceLevel: 'pedas' },
      ],
      takeawayChecklist: { sambal: true },
    })
    expect(status).toBe(201)
    expect(body.customerName).toBe('Raka')
    expect(body.totalPrice).toBe(2 * 23000 + 7000)
    expect(body.queueNumber).toBe(1)
    expect(body.code).toBe(`TK-${toBusinessDate().replaceAll('-', '')}-001`)
    expect(body.status).toBe('antre')
    expect(body.paymentStatus).toBe('belum_bayar')
    expect(body.items[0]).toMatchObject({
      spiceLevel: 'pedas',
      sambalDipisah: true,
      note: 'garing',
    })
    // spice level hanya untuk sate
    expect(body.items[1]).toMatchObject({ spiceLevel: null, sambalDipisah: false })
    expect(body.takeawayChecklist).toEqual({ sambal: true })
  })

  test('queue numbers stay unique under concurrent submits', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        call('POST', '/v1/orders', {
          type: 'makan_di_tempat',
          items: [{ menuId: 'M01', quantity: 1 }],
        }),
      ),
    )
    const numbers = results.map((r) => r.body.queueNumber).sort((a, b) => a - b)
    expect(new Set(numbers).size).toBe(5)
  })

  test('queue number restarts each business day', async () => {
    const order = await createOrder(
      db,
      { type: 'makan_di_tempat', items: [{ menuId: 'M01', quantity: 1 }] },
      new Date('2026-01-10T12:00:00Z'),
    )
    expect(order.queueNumber).toBe(1)
    expect(order.businessDate).toBe('2026-01-10')
  })

  test('rejects unknown or inactive menu', async () => {
    await call('PATCH', '/v1/menus/M13', { isActive: false })
    const { status, body } = await call('POST', '/v1/orders', {
      type: 'makan_di_tempat',
      items: [
        { menuId: 'M13', quantity: 1 },
        { menuId: 'X99', quantity: 1 },
      ],
    })
    expect(status).toBe(422)
    expect(body.error.code).toBe('MENU_UNAVAILABLE')
    expect(body.error.details.menuIds).toEqual(['M13', 'X99'])
    await call('PATCH', '/v1/menus/M13', { isActive: true })
  })

  test('validates input with 422 and readable details', async () => {
    const { status, body } = await call('POST', '/v1/orders', { type: 'dine_in', items: [] })
    expect(status).toBe(422)
    expect(body.error.code).toBe('VALIDATION')
    expect(Array.isArray(body.error.details)).toBe(true)
  })

  test('full flow: paid at cashier -> kitchen -> done', async () => {
    const { body: order } = await call('POST', '/v1/orders', {
      type: 'makan_di_tempat',
      items: [{ menuId: 'M01', quantity: 1 }],
      payment: { method: 'qris' },
    })
    expect(order.paymentStatus).toBe('lunas')
    expect(order.payment).toMatchObject({ method: 'qris', amount: 20000 })

    for (const status of ['diproses', 'siap', 'selesai']) {
      const res = await call('PATCH', `/v1/orders/${order.id}/status`, { status })
      expect(res.status).toBe(200)
      expect(res.body.status).toBe(status)
    }
  })

  test('cannot finish unpaid order, can after payment', async () => {
    const { body: order } = await call('POST', '/v1/orders', {
      type: 'makan_di_tempat',
      items: [{ menuId: 'M02', quantity: 1 }],
    })
    await call('PATCH', `/v1/orders/${order.id}/status`, { status: 'diproses' })
    await call('PATCH', `/v1/orders/${order.id}/status`, { status: 'siap' })
    const blocked = await call('PATCH', `/v1/orders/${order.id}/status`, { status: 'selesai' })
    expect(blocked.status).toBe(409)
    expect(blocked.body.error.code).toBe('ORDER_UNPAID')

    const paid = await call('POST', `/v1/orders/${order.id}/payments`, { method: 'tunai' })
    expect(paid.status).toBe(201)
    expect(paid.body.paymentStatus).toBe('lunas')

    const twice = await call('POST', `/v1/orders/${order.id}/payments`, { method: 'tunai' })
    expect(twice.status).toBe(409)

    const done = await call('PATCH', `/v1/orders/${order.id}/status`, { status: 'selesai' })
    expect(done.body.status).toBe('selesai')
  })

  test('rejects invalid transition', async () => {
    const { body: order } = await call('POST', '/v1/orders', {
      type: 'makan_di_tempat',
      items: [{ menuId: 'M01', quantity: 1 }],
    })
    const res = await call('PATCH', `/v1/orders/${order.id}/status`, { status: 'siap' })
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION')
  })

  test('checklist only for takeaway', async () => {
    const { body: dineIn } = await call('POST', '/v1/orders', {
      type: 'makan_di_tempat',
      items: [{ menuId: 'M01', quantity: 1 }],
    })
    const res = await call('PATCH', `/v1/orders/${dineIn.id}/checklist`, { sambal: true })
    expect(res.status).toBe(409)
  })

  test('404 for missing order, 422 for malformed id', async () => {
    expect((await call('GET', '/v1/orders/00000000-0000-4000-8000-000000000000')).status).toBe(404)
    expect((await call('GET', '/v1/orders/abc')).status).toBe(422)
  })
})

describe('queue', () => {
  test('buyer ticket counts active orders ahead', async () => {
    const day = new Date('2026-02-01T12:00:00Z')
    const base = { type: 'makan_di_tempat' as const, items: [{ menuId: 'M01', quantity: 1 }] }
    const first = await createOrder(db, base, day)
    await createOrder(db, base, day)
    const third = await createOrder(db, base, day)

    let ticket = await call('GET', `/v1/queue/${third.id}`)
    expect(ticket.body.ordersAhead).toBe(2)
    expect(ticket.body.queueNumber).toBe(3)

    await call('PATCH', `/v1/orders/${first.id}/status`, { status: 'dibatalkan' })
    ticket = await call('GET', `/v1/queue/${third.id}`)
    expect(ticket.body.ordersAhead).toBe(1)

    const board = await call('GET', '/v1/queue/board?date=2026-02-01')
    expect(board.body).toEqual({
      businessDate: '2026-02-01',
      waiting: [2, 3],
      inProgress: [],
      ready: [],
    })
  })
})

describe('openapi', () => {
  test('serves spec with named schemas', async () => {
    const { status, body } = await call('GET', '/openapi/json')
    expect(status).toBe(200)
    expect(body.info.title).toBe('Taichan Kating API')
    expect(Object.keys(body.paths)).toContain('/v1/orders')
    expect(Object.keys(body.components.schemas)).toEqual(
      expect.arrayContaining(['Order', 'OrderCreate', 'DailyReport', 'SalesSummary']),
    )
  })
})
