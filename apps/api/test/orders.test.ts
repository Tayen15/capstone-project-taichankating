import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { toBusinessDate } from '@taichan/shared'
import { BOT_KEY, createTestApp, MENU } from './helpers.ts'

let t: Awaited<ReturnType<typeof createTestApp>>
let kasir: string
let owner: string
beforeAll(async () => {
  t = await createTestApp()
  kasir = await t.login('kasir1')
  owner = await t.login('owner')
})
afterAll(() => t.close())

const cashierOrder = (extra: Record<string, unknown> = {}) => ({
  customerName: 'Budi',
  source: 'cashier',
  type: 'dine_in',
  items: [
    { menuId: MENU.crispy, quantity: 2, note: 'pedas' },
    { menuId: MENU.jeruk, quantity: 1 },
  ],
  ...extra,
})

describe('create order', () => {
  test('prices and total come from the database, queue number is assigned', async () => {
    const res = await t.req('POST', '/v1/orders', {
      token: kasir,
      body: { ...cashierOrder(), items: [{ menuId: MENU.crispy, quantity: 2, unitPrice: 1 }] },
    })
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      status: 'queued',
      source: 'cashier',
      totalAmount: 46000,
      paid: false,
      businessDate: toBusinessDate(),
    })
    expect(res.body.queueNumber).toBeGreaterThan(0)
    expect(res.body.items[0]).toMatchObject({
      menuName: 'Taichan Crispy',
      unitPrice: 23000,
      subtotal: 46000,
    })
  })

  test('can record cash payment atomically with the order', async () => {
    const res = await t.req('POST', '/v1/orders', {
      token: kasir,
      body: cashierOrder({ payment: { method: 'cash' } }),
    })
    expect(res.status).toBe(201)
    expect(res.body.totalAmount).toBe(53000)
    expect(res.body.paid).toBe(true)
    expect(res.body.payments[0]).toMatchObject({ method: 'cash', status: 'paid', amount: 53000 })
  })

  test('Idempotency-Key returns the same order instead of a duplicate', async () => {
    const key = crypto.randomUUID()
    const first = await t.req('POST', '/v1/orders', {
      token: kasir,
      body: cashierOrder(),
      headers: { 'idempotency-key': key },
    })
    const second = await t.req('POST', '/v1/orders', {
      token: kasir,
      body: cashierOrder(),
      headers: { 'idempotency-key': key },
    })
    expect(first.status).toBe(201)
    expect(second.status).toBe(200)
    expect(second.body.id).toBe(first.body.id)
    expect(second.body.queueNumber).toBe(first.body.queueNumber)
  })

  test('takeaway orders get a condiment checklist that can be ticked', async () => {
    const res = await t.req('POST', '/v1/orders', {
      token: kasir,
      body: cashierOrder({ type: 'takeaway' }),
    })
    expect(res.body.condiments.length).toBe(4)
    const sambal = res.body.condiments.find((c: any) => c.name === 'Sambal')
    const ticked = await t.req(
      'PATCH',
      `/v1/orders/${res.body.id}/condiments/${sambal.condimentId}`,
      {
        token: kasir,
        body: { packed: true },
      },
    )
    expect(ticked.status).toBe(200)
    expect(ticked.body.condiments.find((c: any) => c.name === 'Sambal').packedAt).toBeString()
    const dineIn = await t.req('POST', '/v1/orders', { token: kasir, body: cashierOrder() })
    const notTakeaway = await t.req(
      'PATCH',
      `/v1/orders/${dineIn.body.id}/condiments/${sambal.condimentId}`,
      { token: kasir, body: { packed: true } },
    )
    expect(notTakeaway.status).toBe(409)
  })

  test('validation: unknown menu, bad quantity, WhatsApp needs a number', async () => {
    const unknown = await t.req('POST', '/v1/orders', {
      token: kasir,
      body: { ...cashierOrder(), items: [{ menuName: 'Sate Kambing', quantity: 1 }] },
    })
    expect(unknown.status).toBe(422)
    expect(unknown.body.error.message).toContain('Sate Kambing')
    const qty = await t.req('POST', '/v1/orders', {
      token: kasir,
      body: { ...cashierOrder(), items: [{ menuId: MENU.crispy, quantity: 0 }] },
    })
    expect(qty.status).toBe(422)
    const wa = await t.req('POST', '/v1/orders', {
      token: kasir,
      body: cashierOrder({ source: 'whatsapp' }),
    })
    expect(wa.status).toBe(422)
    expect(wa.body.error.code).toBe('WHATSAPP_REQUIRED')
    const qr = await t.req('POST', '/v1/orders', {
      token: kasir,
      body: cashierOrder({ source: 'qr_table' }),
    })
    expect(qr.status).toBe(422)
  })

  test('bot can create WhatsApp orders by menu name, but not cashier orders', async () => {
    const headers = { 'x-api-key': BOT_KEY }
    const ok = await t.req('POST', '/v1/orders', {
      headers,
      body: {
        customerName: 'Sari',
        source: 'whatsapp',
        type: 'gojek_pickup',
        customerWa: '6281234567890',
        items: [{ menuName: 'taichan original', quantity: 3 }],
      },
    })
    expect(ok.status).toBe(201)
    expect(ok.body).toMatchObject({ source: 'whatsapp', totalAmount: 60000, createdBy: null })
    const denied = await t.req('POST', '/v1/orders', { headers, body: cashierOrder() })
    expect(denied.status).toBe(403)
  })
})

describe('stages', () => {
  test('queued → processing → ready → completed, completion needs payment', async () => {
    const order = (await t.req('POST', '/v1/orders', { token: kasir, body: cashierOrder() })).body
    const stage = (body: Record<string, unknown>) =>
      t.req('POST', `/v1/orders/${order.id}/stage`, { token: kasir, body })
    expect((await stage({ stage: 'processing' })).body.status).toBe('processing')
    expect((await stage({ stage: 'processing' })).status).toBe(200) // klik ulang aman
    expect((await stage({ stage: 'ready' })).body.status).toBe('ready')
    const unpaid = await stage({ stage: 'completed' })
    expect(unpaid.status).toBe(409)
    expect(unpaid.body.error.message).toContain('belum lunas')
    const pay = await t.req('POST', `/v1/orders/${order.id}/payments`, {
      token: kasir,
      body: { method: 'qris_manual' },
    })
    expect(pay.status).toBe(201)
    expect(pay.body).toMatchObject({ method: 'qris_manual', status: 'paid', amount: 53000 })
    const again = await t.req('POST', `/v1/orders/${order.id}/payments`, {
      token: kasir,
      body: { method: 'cash' },
    })
    expect(again.status).toBe(409)
    expect((await stage({ stage: 'completed' })).body.status).toBe('completed')
  })

  test('cannot skip stages; stale screens are rejected', async () => {
    const order = (await t.req('POST', '/v1/orders', { token: kasir, body: cashierOrder() })).body
    const skip = await t.req('POST', `/v1/orders/${order.id}/stage`, {
      token: kasir,
      body: { stage: 'ready' },
    })
    expect(skip.status).toBe(409)
    await t.req('POST', `/v1/orders/${order.id}/stage`, {
      token: kasir,
      body: { stage: 'processing' },
    })
    const stale = await t.req('POST', `/v1/orders/${order.id}/stage`, {
      token: kasir,
      body: { stage: 'cancelled', expectedStatus: 'queued', reason: 'salah' },
    })
    expect(stale.status).toBe(409)
    expect(stale.body.error.code).toBe('STALE_STATE')
  })

  test('cancel needs a reason and is refused after payment', async () => {
    const order = (await t.req('POST', '/v1/orders', { token: kasir, body: cashierOrder() })).body
    const noReason = await t.req('POST', `/v1/orders/${order.id}/stage`, {
      token: kasir,
      body: { stage: 'cancelled' },
    })
    expect(noReason.status).toBe(422)
    const cancelled = await t.req('POST', `/v1/orders/${order.id}/stage`, {
      token: kasir,
      body: { stage: 'cancelled', reason: 'Pembeli batal' },
    })
    expect(cancelled.body).toMatchObject({ status: 'cancelled', cancelReason: 'Pembeli batal' })
    const payCancelled = await t.req('POST', `/v1/orders/${order.id}/payments`, {
      token: kasir,
      body: { method: 'cash' },
    })
    expect(payCancelled.status).toBe(409)

    const paid = (
      await t.req('POST', '/v1/orders', {
        token: kasir,
        body: cashierOrder({ payment: { method: 'cash' } }),
      })
    ).body
    const refused = await t.req('POST', `/v1/orders/${paid.id}/stage`, {
      token: kasir,
      body: { stage: 'cancelled', reason: 'x' },
    })
    expect(refused.status).toBe(409)
  })

  test('unknown order is 404, malformed id is 422', async () => {
    expect((await t.req('GET', `/v1/orders/${crypto.randomUUID()}`, { token: kasir })).status).toBe(
      404,
    )
    expect((await t.req('GET', '/v1/orders/abc', { token: kasir })).status).toBe(422)
  })
})

describe('daily stock', () => {
  test('stock decreases on order, blocks overselling, and returns on cancel', async () => {
    const date = toBusinessDate()
    const set = await t.req('PUT', `/v1/stocks/${date}`, {
      token: owner,
      body: { items: [{ menuId: MENU.nasi, initialStock: 3 }] },
    })
    expect(set.status).toBe(200)
    const order = await t.req('POST', '/v1/orders', {
      token: kasir,
      body: { ...cashierOrder(), items: [{ menuId: MENU.nasi, quantity: 2 }] },
    })
    expect(order.status).toBe(201)
    const nasi = () =>
      t
        .req('GET', `/v1/stocks/${date}`, { token: kasir })
        .then((r) => r.body.data.find((s: any) => s.menuId === MENU.nasi))
    expect((await nasi()).remainingStock).toBe(1)
    const oversell = await t.req('POST', '/v1/orders', {
      token: kasir,
      body: { ...cashierOrder(), items: [{ menuId: MENU.nasi, quantity: 2 }] },
    })
    expect(oversell.status).toBe(409)
    expect(oversell.body.error.message).toContain('Stok Nasi')
    await t.req('POST', `/v1/orders/${order.body.id}/stage`, {
      token: kasir,
      body: { stage: 'cancelled', reason: 'Bahan habis' },
    })
    expect((await nasi()).remainingStock).toBe(3)
    // Ubah stok awal di tengah hari: sisa bergeser sebesar selisih.
    await t.req('PUT', `/v1/stocks/${date}`, {
      token: owner,
      body: { items: [{ menuId: MENU.nasi, initialStock: 5 }] },
    })
    expect((await nasi()).remainingStock).toBe(5)
    expect(
      (await t.req('DELETE', `/v1/stocks/${date}/${MENU.nasi}`, { token: owner })).status,
    ).toBe(200)
    expect((await nasi()).limited).toBe(false)
    expect(
      (await t.req('PUT', `/v1/stocks/${date}`, { token: kasir, body: { items: [] } })).status,
    ).toBe(403)
  })
})

describe('list & public queue', () => {
  test('list is paginated and filterable by derived status', async () => {
    const all = await t.req('GET', '/v1/orders?limit=2', { token: kasir })
    expect(all.status).toBe(200)
    expect(all.body.data.length).toBe(2)
    expect(all.body.meta).toMatchObject({ page: 1, limit: 2 })
    expect(all.body.meta.total).toBeGreaterThan(2)
    const cancelled = await t.req('GET', '/v1/orders?status=cancelled', { token: kasir })
    expect(cancelled.body.data.every((o: any) => o.status === 'cancelled')).toBe(true)
    const search = await t.req('GET', '/v1/orders?q=sari', { token: kasir })
    expect(search.body.data.every((o: any) => o.customerName === 'Sari')).toBe(true)
  })

  test('queue board is public and hides personal data', async () => {
    const board = await t.req('GET', '/v1/queue/board')
    expect(board.status).toBe(200)
    expect(board.body.data.length).toBeGreaterThan(0)
    const item = board.body.data[0]
    expect(Object.keys(item).sort()).toEqual([
      'displayName',
      'id',
      'queueNumber',
      'status',
      'tableCode',
      'type',
    ])
    expect(
      board.body.data.every((d: any) => ['queued', 'processing', 'ready'].includes(d.status)),
    ).toBe(true)
  })

  test('queue position counts active orders ahead', async () => {
    const a = (await t.req('POST', '/v1/orders', { token: kasir, body: cashierOrder() })).body
    const b = (await t.req('POST', '/v1/orders', { token: kasir, body: cashierOrder() })).body
    const pos = await t.req('GET', `/v1/queue/orders/${b.id}`)
    expect(pos.status).toBe(200)
    expect(pos.body.queueNumber).toBe(a.queueNumber + 1)
    expect(pos.body.ordersAhead).toBeGreaterThan(0)
    expect(pos.body.customerWa).toBeUndefined()
  })
})
