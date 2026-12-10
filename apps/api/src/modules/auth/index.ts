import { Elysia, t } from 'elysia'
import type { Database } from '../../db/client.ts'
import type { AuthHelper } from '../../lib/auth.ts'
import { errorModel } from '../../lib/errors.ts'
import { authModel } from './model.ts'
import { createUser, getMe, listUsers, login, logout, updateUser } from './service.ts'

export const authModule = (db: Database, auth: AuthHelper) =>
  new Elysia({ name: 'module.auth', prefix: '/auth', detail: { tags: ['Auth'] } })
    .use(errorModel)
    .use(authModel)
    .post('/login', ({ body }) => login(db, auth, body), {
      body: 'LoginInput',
      parse: 'json',
      response: { 200: 'LoginResponse', 401: 'ApiError', 422: 'ApiError' },
      detail: {
        operationId: 'login',
        summary: 'Login akun kasir / owner',
      },
    })
    .post('/logout', ({ headers }) => logout(db, headers), {
      response: { 200: 'LogoutResponse' },
      detail: {
        operationId: 'logout',
        summary: 'Logout dan hapus sesi saat ini',
      },
    })
    .get('/me', ({ headers }) => getMe(auth, headers), {
      response: { 200: 'AuthUser', 401: 'ApiError' },
      detail: {
        operationId: 'getMe',
        summary: 'Profil pengguna dari token bearer saat ini',
      },
    })

export const usersModule = (db: Database, auth: AuthHelper) =>
  new Elysia({ name: 'module.users', prefix: '/users', detail: { tags: ['Auth'] } })
    .use(errorModel)
    .use(authModel)
    .get('', () => listUsers(db), {
      beforeHandle: auth.guard(['owner']),
      response: { 200: 'UserList', 401: 'ApiError', 403: 'ApiError' },
      detail: { operationId: 'listUsers', summary: 'Daftar akun pengguna' },
    })
    .post(
      '',
      async ({ body, set }) => {
        set.status = 201
        return createUser(db, body)
      },
      {
        beforeHandle: auth.guard(['owner']),
        body: 'UserCreate',
        parse: 'json',
        response: {
          201: 'User',
          401: 'ApiError',
          403: 'ApiError',
          409: 'ApiError',
          422: 'ApiError',
        },
        detail: { operationId: 'createUser', summary: 'Tambah akun pengguna baru' },
      },
    )
    .patch('/:id', ({ params, body }) => updateUser(db, params.id, body), {
      beforeHandle: auth.guard(['owner']),
      params: t.Object({ id: t.String({ format: 'uuid' }) }),
      body: 'UserUpdate',
      parse: 'json',
      response: {
        200: 'User',
        401: 'ApiError',
        403: 'ApiError',
        404: 'ApiError',
        409: 'ApiError',
        422: 'ApiError',
      },
      detail: {
        operationId: 'updateUser',
        summary: 'Ubah nama, role, password, atau status aktif',
      },
    })
