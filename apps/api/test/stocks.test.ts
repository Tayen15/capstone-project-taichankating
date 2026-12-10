import { afterEach, describe, expect, it } from 'bun:test'
import { createTestApp, json } from './helpers.ts'

let cleanup: (() => Promise<void>) | undefined
afterEach(async () => {
  await cleanup?.()
  cleanup = undefined
})

describe('daily stocks', () => {
  it('reduces stock on order, rejects out-of-stock without skipping queue, and returns stock on cancel', async () => {
    const { app, close } = await createTestApp()
    cleanup = close

    const putRes = await app.handle(json('PUT', '/v1/stocks/M01', { initialStock: 3 }))
    expect(putRes.status).toBe(200)
    expect(((await putRes.json()) as { remainingStock: number }).remainingStock).toBe(3)

    const order1Res = await app.handle(
      json('POST', '/v1/orders', {
        type: 'makan_di_tempat',
        items: [{ menuId: 'M01', quantity: 2 }],
      }),
    )
    expect(order1Res.status).toBe(201)
    const order1 = (await order1Res.json()) as { id: string; queueNumber: number }
    expect(order1.queueNumber).toBe(1)

    const list1 = (await (await app.handle(json('GET', '/v1/stocks'))).json()) as {
      menuId: string
      remainingStock: number
    }[]
    expect(list1.find((s) => s.menuId === 'M01')?.remainingStock).toBe(1)

    const outRes = await app.handle(
      json('POST', '/v1/orders', {
        type: 'makan_di_tempat',
        items: [{ menuId: 'M01', quantity: 2 }],
      }),
    )
    expect(outRes.status).toBe(409)
    expect(((await outRes.json()) as { error: { code: string } }).error.code).toBe('OUT_OF_STOCK')

    const order2Res = await app.handle(
      json('POST', '/v1/orders', {
        type: 'makan_di_tempat',
        items: [{ menuId: 'M02', quantity: 1 }],
      }),
    )
    expect(order2Res.status).toBe(201)
    expect(((await order2Res.json()) as { queueNumber: number }).queueNumber).toBe(2)

    const cancelRes = await app.handle(
      json('PATCH', `/v1/orders/${order1.id}/status`, { status: 'dibatalkan' }),
    )
    expect(cancelRes.status).toBe(200)

    const list2 = (await (await app.handle(json('GET', '/v1/stocks'))).json()) as {
      menuId: string
      remainingStock: number
    }[]
    expect(list2.find((s) => s.menuId === 'M01')?.remainingStock).toBe(3)
  })

  it('does not inflate stock when cancelling an order placed before stock limit was set', async () => {
    const { app, close } = await createTestApp()
    cleanup = close

    const orderRes = await app.handle(
      json('POST', '/v1/orders', {
        type: 'makan_di_tempat',
        items: [{ menuId: 'M01', quantity: 2 }],
      }),
    )
    expect(orderRes.status).toBe(201)
    const order = (await orderRes.json()) as { id: string }

    await app.handle(json('PUT', '/v1/stocks/M01', { initialStock: 5 }))

    await app.handle(
      json('POST', '/v1/orders', {
        type: 'makan_di_tempat',
        items: [{ menuId: 'M01', quantity: 1 }],
      }),
    )

    const cancelRes = await app.handle(
      json('PATCH', `/v1/orders/${order.id}/status`, { status: 'dibatalkan' }),
    )
    expect(cancelRes.status).toBe(200)

    const list = (await (await app.handle(json('GET', '/v1/stocks'))).json()) as {
      menuId: string
      remainingStock: number
    }[]
    expect(list.find((s) => s.menuId === 'M01')?.remainingStock).toBe(4)
  })

  it('rejects setting initialStock below already sold count', async () => {
    const { app, close } = await createTestApp()
    cleanup = close

    await app.handle(json('PUT', '/v1/stocks/M01', { initialStock: 5 }))
    await app.handle(
      json('POST', '/v1/orders', {
        type: 'makan_di_tempat',
        items: [{ menuId: 'M01', quantity: 3 }],
      }),
    )

    const badPut = await app.handle(json('PUT', '/v1/stocks/M01', { initialStock: 2 }))
    expect(badPut.status).toBe(409)
    expect(((await badPut.json()) as { error: { code: string } }).error.code).toBe(
      'STOCK_BELOW_USED',
    )
  })
})
