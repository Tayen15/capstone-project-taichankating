import { afterEach, describe, expect, it } from 'bun:test'
import { createTestApp, json } from './helpers.ts'

let cleanup: (() => Promise<void>) | undefined
afterEach(async () => {
  await cleanup?.()
  cleanup = undefined
})

describe('WhatsApp message log', () => {
  it('logs inbound idempotently, rejects intent on outbound, and filters list', async () => {
    const { app, close } = await createTestApp()
    cleanup = close

    const payload = {
      waMessageId: 'wamid.HBgM123',
      direction: 'inbound',
      phone: '6281234567890',
      body: 'kak pesan taichan crispy 2',
      intent: 'pesan',
      intentConfidence: 0.94,
    }

    const res1 = await app.handle(json('POST', '/v1/wa/messages', payload))
    expect(res1.status).toBe(201)
    expect(((await res1.json()) as { created: boolean }).created).toBe(true)

    const res2 = await app.handle(json('POST', '/v1/wa/messages', payload))
    expect(res2.status).toBe(200)
    expect(((await res2.json()) as { created: boolean }).created).toBe(false)

    const badOutbound = await app.handle(
      json('POST', '/v1/wa/messages', {
        waMessageId: 'wamid.out.1',
        direction: 'outbound',
        phone: '6281234567890',
        body: 'Siap kak',
        intent: 'pesan',
      }),
    )
    expect(badOutbound.status).toBe(422)
    expect(((await badOutbound.json()) as { error: { code: string } }).error.code).toBe(
      'INTENT_INBOUND_ONLY',
    )

    await app.handle(
      json('POST', '/v1/wa/messages', {
        waMessageId: 'wamid.in.2',
        direction: 'inbound',
        phone: '6289876543210',
        body: 'halo',
        intent: 'sapaan',
      }),
    )

    const filtered = (await (
      await app.handle(json('GET', '/v1/wa/messages?phone=6281234567890'))
    ).json()) as { waMessageId: string }[]
    expect(filtered.length).toBe(1)
    expect(filtered[0]!.waMessageId).toBe('wamid.HBgM123')
  })
})
