import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { BOT_KEY, createTestApp } from './helpers.ts'

let t: Awaited<ReturnType<typeof createTestApp>>
beforeAll(async () => {
  t = await createTestApp()
})
afterAll(() => t.close())

describe('auth', () => {
  test('login with seeded bcrypt (pgcrypto) password returns a bearer token', async () => {
    const res = await t.req('POST', '/v1/auth/login', {
      body: { username: 'owner', password: 'kating123' },
    })
    expect(res.status).toBe(200)
    expect(res.body.token).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/)
    expect(res.body.user).toMatchObject({ username: 'owner', role: 'owner', active: true })
    expect(res.body.user.passwordHash).toBeUndefined()
  })

  test('wrong password and unknown user give the same 401', async () => {
    const a = await t.req('POST', '/v1/auth/login', {
      body: { username: 'owner', password: 'salah-banget' },
    })
    const b = await t.req('POST', '/v1/auth/login', {
      body: { username: 'tidakada', password: 'salah-banget' },
    })
    expect(a.status).toBe(401)
    expect(b.status).toBe(401)
    expect(a.body.error.code).toBe('INVALID_CREDENTIALS')
    expect(a.body.error.message).toBe(b.body.error.message)
    expect(a.body.error.requestId).toBeString()
  })

  test('login is rate limited per account', async () => {
    let last = 0
    for (let i = 0; i < 6; i++) {
      last = (
        await t.req('POST', '/v1/auth/login', { body: { username: 'kasir2', password: 'x' } })
      ).status
    }
    expect(last).toBe(429)
  })

  test('protected endpoints require a token and the right role', async () => {
    expect((await t.req('GET', '/v1/orders')).status).toBe(401)
    expect((await t.req('GET', '/v1/orders', { token: 'abc.def.ghi' })).status).toBe(401)
    const kasir = await t.login('kasir1')
    expect((await t.req('GET', '/v1/orders', { token: kasir })).status).toBe(200)
    const forbidden = await t.req('GET', '/v1/users', { token: kasir })
    expect(forbidden.status).toBe(403)
    expect(forbidden.body.error.code).toBe('FORBIDDEN')
  })

  test('me returns the logged in user', async () => {
    const token = await t.login('kasir1')
    const res = await t.req('GET', '/v1/auth/me', { token })
    expect(res.body).toMatchObject({ username: 'kasir1', role: 'cashier' })
  })

  test('deactivating a user revokes their existing token immediately', async () => {
    const owner = await t.login('owner')
    const created = await t.req('POST', '/v1/users', {
      token: owner,
      body: {
        username: 'kasir9',
        fullName: 'Kasir Sembilan',
        password: 'rahasia123',
        role: 'cashier',
      },
    })
    expect(created.status).toBe(201)
    const token = await t.login('kasir9', 'rahasia123')
    expect((await t.req('GET', '/v1/auth/me', { token })).status).toBe(200)
    await t.req('PATCH', `/v1/users/${created.body.id}`, { token: owner, body: { active: false } })
    expect((await t.req('GET', '/v1/auth/me', { token })).status).toBe(401)
    const relogin = await t.req('POST', '/v1/auth/login', {
      body: { username: 'kasir9', password: 'rahasia123' },
    })
    expect(relogin.status).toBe(401)
  })

  test('changing password invalidates old tokens', async () => {
    const owner = await t.login('owner')
    const user = await t.req('POST', '/v1/users', {
      token: owner,
      body: {
        username: 'kasir8',
        fullName: 'Kasir Delapan',
        password: 'passlama123',
        role: 'cashier',
      },
    })
    expect(user.status).toBe(201)
    const token = await t.login('kasir8', 'passlama123')
    const wrong = await t.req('POST', '/v1/auth/change-password', {
      token,
      body: { currentPassword: 'salah', newPassword: 'passbaru123' },
    })
    expect(wrong.status).toBe(422)
    const changed = await t.req('POST', '/v1/auth/change-password', {
      token,
      body: { currentPassword: 'passlama123', newPassword: 'passbaru123' },
    })
    expect(changed.status).toBe(204)
    expect((await t.req('GET', '/v1/auth/me', { token })).status).toBe(401)
    expect(await t.login('kasir8', 'passbaru123')).toBeString()
  })

  test('owner cannot lock themselves out', async () => {
    const owner = await t.login('owner')
    const me = await t.req('GET', '/v1/auth/me', { token: owner })
    const res = await t.req('PATCH', `/v1/users/${me.body.id}`, {
      token: owner,
      body: { active: false },
    })
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('SELF_LOCKOUT')
  })

  test('duplicate username maps to a friendly 409', async () => {
    const owner = await t.login('owner')
    const res = await t.req('POST', '/v1/users', {
      token: owner,
      body: { username: 'kasir1', fullName: 'Dobel', password: 'rahasia123', role: 'cashier' },
    })
    expect(res.status).toBe(409)
    expect(res.body.error).toMatchObject({
      code: 'USERNAME_TAKEN',
      message: 'Username sudah dipakai',
    })
  })

  test('bot API key only reaches bot endpoints', async () => {
    const headers = { 'x-api-key': BOT_KEY }
    expect((await t.req('GET', '/v1/orders', { headers })).status).toBe(403)
    expect((await t.req('GET', '/v1/orders', { headers: { 'x-api-key': 'salah' } })).status).toBe(
      401,
    )
  })

  test('responses carry security headers and a request id', async () => {
    const res = await t.req('GET', '/health', { headers: { 'x-request-id': 'trace-12345678' } })
    expect(res.headers.get('x-request-id')).toBe('trace-12345678')
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('x-frame-options')).toBe('DENY')
    expect(res.body).toMatchObject({ status: 'ok', db: true })
  })
})

describe('auth disabled (dev only)', () => {
  test('AUTH_REQUIRED=false lets requests through without a token', async () => {
    const dev = await createTestApp({ auth: { required: false } })
    try {
      expect((await dev.req('GET', '/v1/users')).status).toBe(200)
    } finally {
      await dev.close()
    }
  })
})
