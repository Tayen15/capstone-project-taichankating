import { afterEach, describe, expect, it } from 'bun:test'
import { seedUsers } from '../src/db/seed.ts'
import { createTestApp, json } from './helpers.ts'

let cleanup: (() => Promise<void>) | undefined
afterEach(async () => {
  await cleanup?.()
  cleanup = undefined
})

describe('auth & users', () => {
  it('login ok, wrong password 401, me, and logout invalidates token', async () => {
    const { app, db, close } = await createTestApp()
    cleanup = close
    await seedUsers(db, 'kating123')

    const badRes = await app.handle(
      json('POST', '/v1/auth/login', { username: 'owner', password: 'wrong' }),
    )
    expect(badRes.status).toBe(401)
    expect(((await badRes.json()) as { error: { code: string } }).error.code).toBe(
      'INVALID_CREDENTIALS',
    )

    const loginRes = await app.handle(
      json('POST', '/v1/auth/login', { username: 'owner', password: 'kating123' }),
    )
    expect(loginRes.status).toBe(200)
    const loginBody = (await loginRes.json()) as {
      token: string
      user: { id: string; username: string; role: string }
    }
    expect(loginBody.token.length).toBeGreaterThan(20)
    expect(loginBody.user.role).toBe('owner')

    const meUnauth = await app.handle(json('GET', '/v1/auth/me'))
    expect(meUnauth.status).toBe(401)

    const meRes = await app.handle(
      json('GET', '/v1/auth/me', undefined, { authorization: `Bearer ${loginBody.token}` }),
    )
    expect(meRes.status).toBe(200)
    expect(((await meRes.json()) as { username: string }).username).toBe('owner')

    const logoutRes = await app.handle(
      json('POST', '/v1/auth/logout', undefined, { authorization: `Bearer ${loginBody.token}` }),
    )
    expect(logoutRes.status).toBe(200)

    const meAfter = await app.handle(
      json('GET', '/v1/auth/me', undefined, { authorization: `Bearer ${loginBody.token}` }),
    )
    expect(meAfter.status).toBe(401)
  })

  it('enforces roles when auth.required is true and allows service api key', async () => {
    const { app, db, close } = await createTestApp({
      auth: { required: true, serviceApiKey: 'bot-secret' },
    })
    cleanup = close
    await seedUsers(db, 'kating123')

    const menuBody = { id: 'M99', name: 'Taichan Test', category: 'sate', price: 25000 }

    const noToken = await app.handle(json('POST', '/v1/menus', menuBody))
    expect(noToken.status).toBe(401)

    const kasirLogin = (await (
      await app.handle(
        json('POST', '/v1/auth/login', { username: 'kasir1', password: 'kating123' }),
      )
    ).json()) as { token: string }

    const kasirForbidden = await app.handle(
      json('POST', '/v1/menus', menuBody, { authorization: `Bearer ${kasirLogin.token}` }),
    )
    expect(kasirForbidden.status).toBe(403)

    const ownerLogin = (await (
      await app.handle(json('POST', '/v1/auth/login', { username: 'owner', password: 'kating123' }))
    ).json()) as { token: string }

    const ownerOk = await app.handle(
      json('POST', '/v1/menus', menuBody, { authorization: `Bearer ${ownerLogin.token}` }),
    )
    expect(ownerOk.status).toBe(201)

    const botOrder = await app.handle(
      json(
        'POST',
        '/v1/orders',
        {
          customerName: 'Bot WA',
          source: 'whatsapp',
          type: 'bungkus',
          items: [{ menuId: 'M01', quantity: 1 }],
        },
        { 'x-api-key': 'bot-secret' },
      ),
    )
    expect(botOrder.status).toBe(201)
  })

  it('keeps default app open when auth.required is false', async () => {
    const { app, close } = await createTestApp()
    cleanup = close

    const res = await app.handle(
      json('POST', '/v1/menus', {
        id: 'M98',
        name: 'Taichan Open',
        category: 'sate',
        price: 21000,
      }),
    )
    expect(res.status).toBe(201)
  })

  it('prevents demoting or deactivating the last active owner', async () => {
    const { app, db, close } = await createTestApp({
      auth: { required: true },
    })
    cleanup = close
    await seedUsers(db, 'kating123')

    const ownerLogin = (await (
      await app.handle(json('POST', '/v1/auth/login', { username: 'owner', password: 'kating123' }))
    ).json()) as { token: string; user: { id: string } }

    const demote = await app.handle(
      json(
        'PATCH',
        `/v1/users/${ownerLogin.user.id}`,
        { role: 'kasir' },
        { authorization: `Bearer ${ownerLogin.token}` },
      ),
    )
    expect(demote.status).toBe(409)
    expect(((await demote.json()) as { error: { code: string } }).error.code).toBe('LAST_OWNER')

    const deactivate = await app.handle(
      json(
        'PATCH',
        `/v1/users/${ownerLogin.user.id}`,
        { isActive: false },
        { authorization: `Bearer ${ownerLogin.token}` },
      ),
    )
    expect(deactivate.status).toBe(409)
    expect(((await deactivate.json()) as { error: { code: string } }).error.code).toBe('LAST_OWNER')
  })
})
