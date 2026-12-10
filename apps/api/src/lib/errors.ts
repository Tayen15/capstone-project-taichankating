import { Elysia, t } from 'elysia'

/**
 * Error domain. Lempar dari service; plugin `errorHandler` mengubahnya jadi
 * respons JSON seragam: `{ error: { code, message, details? } }`.
 */
export class AppError extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409 | 422 | 502 | 503,
    /** Bukan `code`: Elysia memakai properti `code` untuk menentukan jenis error. */
    readonly errorCode: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message)
  }
}

export const notFound = (what: string) => new AppError(404, 'NOT_FOUND', `${what} tidak ditemukan`)

export const ErrorResponse = t.Object(
  {
    error: t.Object({
      code: t.String({ examples: ['NOT_FOUND'] }),
      message: t.String({ examples: ['Pesanan tidak ditemukan'] }),
      details: t.Optional(t.Unknown()),
    }),
  },
  { description: 'Format error seragam untuk semua endpoint' },
)

/** Pakai di modul: `.use(errorModel)` lalu `response: { 404: 'ApiError' }`. */
export const errorModel = new Elysia({ name: 'model.error' }).model({ ApiError: ErrorResponse })

export const errorHandler = new Elysia({ name: 'error-handler' })
  .error({ AppError })
  .onError({ as: 'global' }, ({ code, error, set }) => {
    if (code === 'AppError') {
      set.status = error.status
      return { error: { code: error.errorCode, message: error.message, details: error.details } }
    }
    if (code === 'VALIDATION') {
      set.status = 422
      return {
        error: {
          code: 'VALIDATION',
          message: 'Input tidak valid',
          details: error.all.map((issue) => ({
            path: 'path' in issue ? issue.path : undefined,
            message: issue.summary ?? issue.message,
          })),
        },
      }
    }
    if (code === 'NOT_FOUND') {
      set.status = 404
      return { error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan' } }
    }
    if (code === 'PARSE') {
      set.status = 400
      return { error: { code: 'BAD_REQUEST', message: 'Body request tidak bisa dibaca' } }
    }
    console.error(error)
    set.status = 500
    return { error: { code: 'INTERNAL', message: 'Terjadi kesalahan di server' } }
  })
