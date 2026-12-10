/** Dokumentasi harus lengkap untuk SEMUA endpoint (dicek otomatis, bukan janji). */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { createTestApp } from './helpers.ts'

let t: Awaited<ReturnType<typeof createTestApp>>
let spec: any
beforeAll(async () => {
  t = await createTestApp()
  spec = (await t.req('GET', '/docs/json')).body
})
afterAll(() => t.close())

const PUBLIC = new Set([
  'getHealth',
  'login',
  'listMenus',
  'listMenuCategories',
  'getQueueBoard',
  'getQueuePosition',
  'getQrMenu',
  'createQrOrder',
  'listGuestOrders',
  'renewGuestPayment',
  'receiveNgonleninWebhook',
  'simulateMockPayment',
])

describe('OpenAPI', () => {
  const operations = () =>
    Object.entries(spec.paths).flatMap(([path, methods]: [string, any]) =>
      Object.entries(methods).map(([method, op]: [string, any]) => ({ path, method, op })),
    )

  test('interactive docs page is served', async () => {
    const res = await t.req('GET', '/docs')
    expect(res.status).toBe(200)
    expect(String(res.body)).toContain('Taichan Kating API')
  })

  test('every endpoint has operationId, summary, tag, and a documented success response', () => {
    const ops = operations()
    expect(ops.length).toBeGreaterThanOrEqual(40)
    for (const { path, method, op } of ops) {
      const where = `${method.toUpperCase()} ${path}`
      expect(op.operationId, where).toBeString()
      expect(op.summary, where).toBeString()
      expect(op.tags?.length, where).toBeGreaterThan(0)
      expect(
        Object.keys(op.responses ?? {}).some((c) => c.startsWith('2')),
        where,
      ).toBe(true)
    }
    const ids = ops.map((o) => o.op.operationId)
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('protected endpoints declare their security scheme and error responses', () => {
    for (const { path, method, op } of operations()) {
      if (PUBLIC.has(op.operationId)) continue
      const where = `${method.toUpperCase()} ${path}`
      expect(op.security?.length, where).toBeGreaterThan(0)
      expect(op.responses['401'], where).toBeDefined()
      expect(op.responses['403'], where).toBeDefined()
    }
  })

  test('declares bearer and API key schemes', () => {
    expect(Object.keys(spec.components.securitySchemes).sort()).toEqual([
      'bearerAuth',
      'serviceApiKey',
    ])
  })
})
