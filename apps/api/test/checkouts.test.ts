import { afterEach, describe, expect, it } from 'bun:test'
import { seedTables } from '../src/db/seed.ts'
import { type FetchFn, createGateway } from '../src/lib/payment-gateway.ts'
import { expireStaleCheckouts } from '../src/modules/checkouts/service.ts'
import { createTestApp, json } from './helpers.ts'

let cleanup: (() => Promise<void>) | undefined
afterEach(async () => {
  await cleanup?.()
  cleanup = undefined
})

const WEBHOOK_SECRET = 'test-secret'

async function getFirstTable(app: { handle: (req: Request) => Promise<Response> }) {
  const res = await app.handle(json('GET', '/v1/tables'))
  const rows = (await res.json()) as { id: string; code: string; qrToken: string }[]
  return rows[0]!
}

describe('QR checkouts & payment gateway', () => {
  it('rejects invalid QR token, handles idempotent checkout, and converts to order on PAID simulate', async () => {
    const { app, db, close } = await createTestApp({
      payments: { provider: 'mock', webhookSecret: WEBHOOK_SECRET },
    })
    cleanup = close
    await seedTables(db)
    const table = await getFirstTable(app)

    const badToken = await app.handle(json('GET', '/v1/tables/by-token/invalid-token'))
    expect(badToken.status).toBe(404)

    const guestToken = crypto.randomUUID()
    const clientRequestId = crypto.randomUUID()
    const body = {
      qrToken: table.qrToken,
      guestToken,
      clientRequestId,
      items: [{ menuId: 'M01', quantity: 2 }],
    }

    const createRes = await app.handle(json('POST', '/v1/checkouts', body))
    expect(createRes.status).toBe(201)
    const checkout = (await createRes.json()) as {
      id: string
      status: string
      orderId: string | null
      totalPrice: number
      payment: { id: string } | null
    }
    expect(checkout.status).toBe('menunggu_bayar')
    expect(checkout.orderId).toBeNull()
    expect(checkout.payment).not.toBeNull()

    const boardBefore = (await (await app.handle(json('GET', '/v1/queue/board'))).json()) as {
      waiting: number[]
    }
    expect(boardBefore.waiting).toEqual([])

    const dupRes = await app.handle(json('POST', '/v1/checkouts', body))
    expect(dupRes.status).toBe(200)
    expect(((await dupRes.json()) as { id: string }).id).toBe(checkout.id)

    const simRes = await app.handle(
      json('POST', `/v1/payments/mock/${checkout.payment!.id}/simulate`, { status: 'PAID' }),
    )
    expect(simRes.status).toBe(200)
    expect(((await simRes.json()) as { result: string }).result).toBe('applied')

    const afterRes = await app.handle(json('GET', `/v1/checkouts/${checkout.id}`))
    const after = (await afterRes.json()) as { status: string; orderId: string | null }
    expect(after.status).toBe('lunas')
    expect(after.orderId).not.toBeNull()

    const orderRes = await app.handle(json('GET', `/v1/orders/${after.orderId}`))
    const order = (await orderRes.json()) as {
      status: string
      paymentStatus: string
      source: string
      queueNumber: number
      payment: { method: string } | null
    }
    expect(order.status).toBe('antre')
    expect(order.paymentStatus).toBe('lunas')
    expect(order.source).toBe('qr_meja')
    expect(order.queueNumber).toBe(1)
    expect(order.payment?.method).toBe('qris')
  })

  it('dedupes webhook events, rejects invalid signatures, and rejects amount mismatch', async () => {
    const { app, db, close } = await createTestApp({
      payments: { provider: 'mock', webhookSecret: WEBHOOK_SECRET },
    })
    cleanup = close
    await seedTables(db)
    const table = await getFirstTable(app)
    const gateway = createGateway({ provider: 'mock', webhookSecret: WEBHOOK_SECRET })

    const checkout = (await (
      await app.handle(
        json('POST', '/v1/checkouts', {
          qrToken: table.qrToken,
          guestToken: crypto.randomUUID(),
          clientRequestId: crypto.randomUUID(),
          items: [{ menuId: 'M01', quantity: 1 }],
        }),
      )
    ).json()) as { id: string; totalPrice: number; payment: { id: string } }

    const badSigRaw = JSON.stringify({
      ref: checkout.payment.id,
      eventId: 'evt-bad-sig',
      status: 'PAID',
      amount: checkout.totalPrice,
    })
    const badSigRes = await app.handle(
      new Request('http://localhost/v1/payments/webhook/mock', {
        method: 'POST',
        headers: { 'content-type': 'text/plain', 'x-signature': '0000' },
        body: badSigRaw,
      }),
    )
    expect(badSigRes.status).toBe(200)
    expect(((await badSigRes.json()) as { result: string }).result).toBe('invalid_signature')

    const mismatchRaw = JSON.stringify({
      ref: checkout.payment.id,
      eventId: 'evt-mismatch',
      status: 'PAID',
      amount: checkout.totalPrice - 1000,
    })
    const mismatchRes = await app.handle(
      new Request('http://localhost/v1/payments/webhook/mock', {
        method: 'POST',
        headers: { 'content-type': 'text/plain', 'x-signature': gateway.sign(mismatchRaw) },
        body: mismatchRaw,
      }),
    )
    expect(mismatchRes.status).toBe(200)
    expect(((await mismatchRes.json()) as { result: string }).result).toBe('amount_mismatch')

    const okRaw = JSON.stringify({
      ref: checkout.payment.id,
      eventId: 'evt-ok-1',
      status: 'PAID',
      amount: checkout.totalPrice,
    })
    const sig = gateway.sign(okRaw)
    const ok1 = await app.handle(
      new Request('http://localhost/v1/payments/webhook/mock', {
        method: 'POST',
        headers: { 'content-type': 'text/plain', 'x-signature': sig },
        body: okRaw,
      }),
    )
    expect(((await ok1.json()) as { result: string }).result).toBe('applied')

    const ok2 = await app.handle(
      new Request('http://localhost/v1/payments/webhook/mock', {
        method: 'POST',
        headers: { 'content-type': 'text/plain', 'x-signature': sig },
        body: okRaw,
      }),
    )
    expect(((await ok2.json()) as { result: string }).result).toBe('duplicate_event')

    const orders = (await (await app.handle(json('GET', '/v1/orders'))).json()) as unknown[]
    expect(orders.length).toBe(1)
  })

  it('flags refund_required on late PAID after expiry, exposes issues, and handles refund once', async () => {
    const { app, db, close } = await createTestApp({
      payments: { provider: 'mock', webhookSecret: WEBHOOK_SECRET },
      checkout: { ttlMinutes: 15, maxPendingPerTable: 3 },
    })
    cleanup = close
    await seedTables(db)
    const table = await getFirstTable(app)

    await app.handle(json('PUT', '/v1/stocks/M01', { initialStock: 5 }))

    const checkout = (await (
      await app.handle(
        json('POST', '/v1/checkouts', {
          qrToken: table.qrToken,
          guestToken: crypto.randomUUID(),
          clientRequestId: crypto.randomUUID(),
          items: [{ menuId: 'M01', quantity: 2 }],
        }),
      )
    ).json()) as { id: string; payment: { id: string } }

    const stockReservedList = (await (await app.handle(json('GET', '/v1/stocks'))).json()) as {
      menuId: string
      remainingStock: number
    }[]
    expect(stockReservedList.find((s) => s.menuId === 'M01')?.remainingStock).toBe(3)

    const expiredCount = await expireStaleCheckouts(db, {
      now: new Date(Date.now() + 20 * 60_000),
    })
    expect(expiredCount).toBe(1)

    const stockAfterExpire = (await (await app.handle(json('GET', '/v1/stocks'))).json()) as {
      menuId: string
      remainingStock: number
    }[]
    expect(stockAfterExpire.find((s) => s.menuId === 'M01')?.remainingStock).toBe(5)

    const latePaid = await app.handle(
      json('POST', `/v1/payments/mock/${checkout.payment.id}/simulate`, { status: 'PAID' }),
    )
    expect(((await latePaid.json()) as { result: string }).result).toBe('refund_required')

    const after = (await (
      await app.handle(json('GET', `/v1/checkouts/${checkout.id}`))
    ).json()) as {
      orderId: string | null
    }
    expect(after.orderId).toBeNull()

    const issues = (await (await app.handle(json('GET', '/v1/payments/issues'))).json()) as {
      type: string
      gatewayPaymentId: string | null
    }[]
    expect(
      issues.some(
        (i) => i.type === 'refund_required' && i.gatewayPaymentId === checkout.payment.id,
      ),
    ).toBe(true)

    const refund1 = await app.handle(
      json('PATCH', `/v1/payments/gateway/${checkout.payment.id}/refund`),
    )
    expect(refund1.status).toBe(200)

    const refund2 = await app.handle(
      json('PATCH', `/v1/payments/gateway/${checkout.payment.id}/refund`),
    )
    expect(refund2.status).toBe(409)
    expect(((await refund2.json()) as { error: { code: string } }).error.code).toBe(
      'NOT_REFUNDABLE',
    )
  })

  it('enforces table pending checkout limit and supports paying at cashier', async () => {
    const { app, db, close } = await createTestApp({
      checkout: { ttlMinutes: 15, maxPendingPerTable: 2 },
    })
    cleanup = close
    await seedTables(db)
    const table = await getFirstTable(app)
    const guestToken = crypto.randomUUID()

    const c1 = await app.handle(
      json('POST', '/v1/checkouts', {
        qrToken: table.qrToken,
        guestToken,
        clientRequestId: crypto.randomUUID(),
        items: [{ menuId: 'M01', quantity: 1 }],
      }),
    )
    expect(c1.status).toBe(201)
    const c1Body = (await c1.json()) as { id: string }

    const c2 = await app.handle(
      json('POST', '/v1/checkouts', {
        qrToken: table.qrToken,
        guestToken,
        clientRequestId: crypto.randomUUID(),
        items: [{ menuId: 'M01', quantity: 1 }],
      }),
    )
    expect(c2.status).toBe(201)

    const c3 = await app.handle(
      json('POST', '/v1/checkouts', {
        qrToken: table.qrToken,
        guestToken,
        clientRequestId: crypto.randomUUID(),
        items: [{ menuId: 'M01', quantity: 1 }],
      }),
    )
    expect(c3.status).toBe(409)
    expect(((await c3.json()) as { error: { code: string } }).error.code).toBe(
      'TABLE_PENDING_LIMIT',
    )

    const payRes = await app.handle(
      json('POST', `/v1/checkouts/${c1Body.id}/pay`, { method: 'tunai' }),
    )
    expect(payRes.status).toBe(200)
    const paid = (await payRes.json()) as {
      status: string
      orderId: string | null
      payment: { status: string } | null
    }
    expect(paid.status).toBe('lunas')
    expect(paid.orderId).not.toBeNull()
    expect(paid.payment?.status).toBe('cancelled')
  })

  it('integrates with Ngonlenin create, envelope webhook, and status sync', async () => {
    const merchantId = '11111111-1111-4111-8111-111111111111'
    const calls: { url: string; method: string; auth: string | null; body: unknown }[] = []
    let remoteStatus = 'awaiting_payment'
    let createdRef = ''

    const mockFetch = (async (input, init) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      const headers = new Headers(init?.headers)
      const body = typeof init?.body === 'string' ? JSON.parse(init.body) : null
      calls.push({ url, method, auth: headers.get('authorization'), body })

      if (method === 'POST' && url.endsWith(`/merchants/${merchantId}/external/payments/`)) {
        createdRef = (body as { orderReference: string }).orderReference
        return new Response(
          JSON.stringify({
            message: 'ok',
            data: {
              id: '22222222-2222-4222-8222-222222222222',
              orderReference: createdRef,
              amount: (body as { amount: string }).amount,
              currency: 'idr',
              status: 'awaiting_payment',
              method: 'qris',
              qrCode: '00020101021226MOCKQRIS',
              paymentUrl: 'https://pay.ngonlenin.id/qris/123',
              vaNumber: null,
              bank: null,
              expiresAt: new Date(Date.now() + 900_000).toISOString(),
            },
            meta: { requestId: 'req-1' },
          }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        )
      }

      if (method === 'GET' && url.includes(`/merchants/${merchantId}/external/payments/`)) {
        return new Response(
          JSON.stringify({
            message: 'ok',
            data: {
              id: '22222222-2222-4222-8222-222222222222',
              orderReference: createdRef,
              amount: '40000',
              currency: 'idr',
              status: remoteStatus,
              method: 'qris',
              qrCode: '00020101021226MOCKQRIS',
              paymentUrl: 'https://pay.ngonlenin.id/qris/123',
              vaNumber: null,
              bank: null,
              expiresAt: new Date(Date.now() + 900_000).toISOString(),
            },
            meta: { requestId: 'req-2' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )
      }

      return new Response('not found', { status: 404 })
    }) as FetchFn

    const { app, db, close } = await createTestApp({
      payments: {
        provider: 'ngonlenin',
        apiUrl: 'https://api.ngonlenin.id',
        merchantId,
        apiKey: 'test-key',
        webhookSecret: 'whsec-test',
        fetchFn: mockFetch,
      },
    })
    cleanup = close
    await seedTables(db)
    const table = await getFirstTable(app)
    const gateway = createGateway({ provider: 'ngonlenin', webhookSecret: 'whsec-test' })

    const createRes = await app.handle(
      json('POST', '/v1/checkouts', {
        qrToken: table.qrToken,
        guestToken: crypto.randomUUID(),
        clientRequestId: crypto.randomUUID(),
        customerName: 'Budi',
        customerEmail: 'budi@example.com',
        items: [{ menuId: 'M01', quantity: 2 }],
      }),
    )
    expect(createRes.status).toBe(201)
    const checkout = (await createRes.json()) as {
      id: string
      totalPrice: number
      payment: { id: string; provider: string; paymentUrl: string | null; qrContent: string | null }
    }
    expect(checkout.payment.provider).toBe('ngonlenin')
    expect(checkout.payment.paymentUrl).toBe('https://pay.ngonlenin.id/qris/123')
    expect(checkout.payment.qrContent).toBe('00020101021226MOCKQRIS')
    expect(calls[0]!.url).toBe(
      `https://api.ngonlenin.id/merchants/${merchantId}/external/payments/`,
    )
    expect(calls[0]!.auth).toBe('Bearer test-key')
    expect(calls[0]!.body).toMatchObject({
      orderReference: checkout.payment.id,
      amount: '40000',
      method: 'qris',
    })

    // Sync while still awaiting_payment -> no_change
    const syncPending = await app.handle(
      json('POST', `/v1/payments/gateway/${checkout.payment.id}/sync`),
    )
    expect(syncPending.status).toBe(200)
    expect(((await syncPending.json()) as { result: string }).result).toBe('no_change')

    // Ngonlenin webhook envelope with sha256= prefix
    const envelopeRaw = JSON.stringify({
      id: '33333333-3333-4333-8333-333333333333',
      type: 'payment.paid',
      data: {
        id: '22222222-2222-4222-8222-222222222222',
        orderReference: checkout.payment.id,
        amount: '40000',
        status: 'paid',
      },
    })
    const whRes = await app.handle(
      new Request('http://localhost/v1/payments/webhook/ngonlenin', {
        method: 'POST',
        headers: {
          'content-type': 'text/plain',
          'x-ngonlenin-signature': `sha256=${gateway.sign(envelopeRaw)}`,
        },
        body: envelopeRaw,
      }),
    )
    expect(whRes.status).toBe(200)
    expect(((await whRes.json()) as { result: string }).result).toBe('applied')

    const after = (await (
      await app.handle(json('GET', `/v1/checkouts/${checkout.id}`))
    ).json()) as {
      status: string
      orderId: string | null
    }
    expect(after.status).toBe('lunas')
    expect(after.orderId).not.toBeNull()

    // Second checkout resolved via sync polling
    remoteStatus = 'paid'
    const c2 = (await (
      await app.handle(
        json('POST', '/v1/checkouts', {
          qrToken: table.qrToken,
          guestToken: crypto.randomUUID(),
          clientRequestId: crypto.randomUUID(),
          items: [{ menuId: 'M01', quantity: 2 }],
        }),
      )
    ).json()) as { id: string; payment: { id: string } }

    const syncPaid = await app.handle(json('POST', `/v1/payments/gateway/${c2.payment.id}/sync`))
    expect(syncPaid.status).toBe(200)
    const syncBody = (await syncPaid.json()) as { result: string; status: string }
    expect(syncBody.result).toBe('applied')
    expect(syncBody.status).toBe('paid')
  })

  it('rolls back stock and cancels checkout when Ngonlenin returns an error', async () => {
    const mockFetch = (async () =>
      new Response(JSON.stringify({ message: 'gateway down' }), {
        status: 500,
        headers: { 'content-type': 'application/json' },
      })) as FetchFn

    const { app, db, close } = await createTestApp({
      payments: {
        provider: 'ngonlenin',
        apiUrl: 'https://api.ngonlenin.id',
        merchantId: '11111111-1111-4111-8111-111111111111',
        apiKey: 'test-key',
        webhookSecret: 'whsec-test',
        fetchFn: mockFetch,
      },
    })
    cleanup = close
    await seedTables(db)
    const table = await getFirstTable(app)

    await app.handle(json('PUT', '/v1/stocks/M01', { initialStock: 5 }))

    const guestToken = crypto.randomUUID()
    const failRes = await app.handle(
      json('POST', '/v1/checkouts', {
        qrToken: table.qrToken,
        guestToken,
        clientRequestId: crypto.randomUUID(),
        items: [{ menuId: 'M01', quantity: 2 }],
      }),
    )
    expect(failRes.status).toBe(502)
    expect(((await failRes.json()) as { error: { code: string } }).error.code).toBe('GATEWAY_ERROR')

    const stocks = (await (await app.handle(json('GET', '/v1/stocks'))).json()) as {
      menuId: string
      remainingStock: number
    }[]
    expect(stocks.find((s) => s.menuId === 'M01')?.remainingStock).toBe(5)

    const guestList = (await (
      await app.handle(json('GET', `/v1/checkouts?guestToken=${guestToken}`))
    ).json()) as { status: string; payment: { status: string } | null }[]
    expect(guestList.length).toBe(1)
    expect(guestList[0]!.status).toBe('dibatalkan')
    expect(guestList[0]!.payment?.status).toBe('failed')
  })
})
