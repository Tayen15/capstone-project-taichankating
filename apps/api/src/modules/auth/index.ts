import { Elysia, t } from 'elysia'
import type { AppContext } from '../../context.ts'
import { rolesNote, security } from '../../lib/auth.ts'
import { AppError, errorModel } from '../../lib/errors.ts'
import { clientIp, enforceRateLimit, RateLimiter } from '../../lib/security.ts'
import { Uuid } from '../../lib/schema.ts'
import { authModel, ChangePasswordInput } from './model.ts'
import {
  changePassword,
  createUser,
  getUser,
  listUsers,
  login,
  toUserDto,
  updateUser,
} from './service.ts'

const STAFF = ['owner', 'cashier'] as const
const OWNER = ['owner'] as const

export const authModule = ({ db, auth, config }: AppContext) => {
  const perIp = new RateLimiter(20, 60_000)
  const perUser = new RateLimiter(5, 5 * 60_000)

  return new Elysia({ name: 'module.auth', prefix: '/auth', detail: { tags: ['Auth'] } })
    .use(auth.plugin)
    .use(errorModel)
    .use(authModel)
    .post(
      '/login',
      async ({ body, request, server, set }) => {
        const ip = clientIp(request, server, config.trustProxy)
        enforceRateLimit(perIp, ip, set, 'Terlalu banyak percobaan login, coba lagi sebentar')
        const userKey = `${body.username.trim().toLowerCase()}`
        enforceRateLimit(
          perUser,
          userKey,
          set,
          'Terlalu banyak percobaan login untuk akun ini, tunggu 5 menit',
        )
        const result = await login(db, auth.options, body)
        perUser.reset(userKey)
        return result
      },
      {
        body: 'LoginInput',
        response: { 200: 'LoginResult', 401: 'ApiError', 422: 'ApiError', 429: 'ApiError' },
        detail: {
          operationId: 'login',
          summary: 'Login karyawan',
          description:
            'Mengembalikan token Bearer (berlaku `AUTH_TOKEN_TTL_HOURS`). Dibatasi 5 percobaan gagal per akun ' +
            'per 5 menit dan 20 per IP per menit. Pesan error sama untuk username/password salah.',
        },
      },
    )
    .get(
      '/me',
      async ({ principal }) => {
        if (principal.kind !== 'user')
          throw new AppError(403, 'FORBIDDEN', 'Hanya untuk akun karyawan')
        return toUserDto(await getUser(db, principal.user.id))
      },
      {
        auth: STAFF,
        response: { 200: 'User', 401: 'ApiError', 403: 'ApiError' },
        detail: {
          operationId: 'getMe',
          summary: 'Profil akun yang sedang login',
          security: security(STAFF),
        },
      },
    )
    .post(
      '/change-password',
      async ({ principal, body, set }) => {
        if (principal.kind !== 'user')
          throw new AppError(403, 'FORBIDDEN', 'Hanya untuk akun karyawan')
        await changePassword(db, principal.user.id, body)
        set.status = 204
      },
      {
        auth: STAFF,
        body: ChangePasswordInput,
        response: {
          204: t.Void(),
          401: 'ApiError',
          403: 'ApiError',
          409: 'ApiError',
          422: 'ApiError',
        },
        detail: {
          operationId: 'changePassword',
          summary: 'Ganti password sendiri',
          description: 'Semua token lama otomatis tidak berlaku; login ulang setelah ini.',
          security: security(STAFF),
        },
      },
    )
}

export const usersModule = ({ db, auth }: AppContext) =>
  new Elysia({ name: 'module.users', prefix: '/users', detail: { tags: ['Pengguna'] } })
    .use(auth.plugin)
    .use(errorModel)
    .use(authModel)
    .get('', async () => ({ data: await listUsers(db) }), {
      auth: OWNER,
      response: { 200: 'UserList', 401: 'ApiError', 403: 'ApiError' },
      detail: {
        operationId: 'listUsers',
        summary: 'Daftar akun karyawan',
        description: rolesNote(OWNER),
        security: security(OWNER),
      },
    })
    .post(
      '',
      async ({ body, set }) => {
        set.status = 201
        return createUser(db, body)
      },
      {
        auth: OWNER,
        body: 'UserCreate',
        response: {
          201: 'User',
          401: 'ApiError',
          403: 'ApiError',
          409: 'ApiError',
          422: 'ApiError',
        },
        detail: {
          operationId: 'createUser',
          summary: 'Tambah akun karyawan',
          description: rolesNote(OWNER),
          security: security(OWNER),
        },
      },
    )
    .patch('/:id', ({ params, body, actorId }) => updateUser(db, params.id, body, actorId), {
      auth: OWNER,
      params: t.Object({ id: Uuid('ID pengguna') }),
      body: 'UserUpdate',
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
        summary: 'Ubah nama, role, status aktif, atau reset password akun',
        description: `Menonaktifkan akun atau reset password langsung mencabut semua tokennya. Owner aktif terakhir tidak bisa diturunkan/dinonaktifkan (409 LAST_OWNER), juga saat dua owner mengubah bersamaan. Kirim \`expectedUpdatedAt\` agar perubahan owner lain tidak tertimpa (409 STALE_STATE). ${rolesNote(OWNER)}`,
        security: security(OWNER),
      },
    })
