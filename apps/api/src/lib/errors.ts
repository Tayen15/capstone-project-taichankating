import { Elysia, t } from 'elysia'

export type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 413 | 415 | 422 | 429 | 500 | 502 | 503

/**
 * Error domain. Lempar dari service; `errorHandler` mengubahnya jadi respons seragam:
 * `{ error: { code, message, details?, requestId } }`.
 */
export class AppError extends Error {
  constructor(
    readonly status: ErrorStatus,
    /** Bukan `code`: Elysia memakai properti `code` untuk menentukan jenis error. */
    readonly errorCode: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message)
  }
}

export const notFound = (what: string) => new AppError(404, 'NOT_FOUND', `${what} tidak ditemukan`)

/**
 * Optimistic concurrency: kalau klien mengirim `expectedUpdatedAt` (nilai `updatedAt` yang dia
 * lihat) dan data sudah diubah orang lain sejak itu → 409 STALE_STATE. Dibandingkan per milidetik
 * (presisi ISO string di JSON). Pakai di dalam transaksi setelah baris dikunci `FOR UPDATE`.
 */
export function assertNotStale(updatedAt: Date, expected: string | undefined) {
  if (expected === undefined) return
  if (updatedAt.getTime() !== Date.parse(expected)) {
    throw new AppError(
      409,
      'STALE_STATE',
      'Data sudah diubah pengguna lain, muat ulang lalu coba lagi',
      {
        currentUpdatedAt: updatedAt.toISOString(),
      },
    )
  }
}

// ------------------------------------------------------------------ error Postgres

/** Pesan ramah untuk pelanggaran constraint (nama dari skema SQL). */
const CONSTRAINT_ERRORS: Record<string, [ErrorStatus, string, string]> = {
  uq_users_username: [409, 'USERNAME_TAKEN', 'Username sudah dipakai'],
  ck_users_username: [
    422,
    'INVALID_USERNAME',
    'Username 3–30 karakter: huruf kecil, angka, titik, atau garis bawah',
  ],
  uq_menus_name: [409, 'MENU_EXISTS', 'Nama menu sudah dipakai'],
  ck_menus_price: [422, 'INVALID_PRICE', 'Harga harus 1–1.000.000'],
  uq_menu_categories_name: [409, 'CATEGORY_EXISTS', 'Nama kategori sudah dipakai'],
  uq_condiments_name: [409, 'CONDIMENT_EXISTS', 'Nama pelengkap sudah dipakai'],
  uq_dining_tables_code: [409, 'TABLE_EXISTS', 'Kode meja sudah dipakai'],
  ck_dining_tables_code: [422, 'INVALID_TABLE_CODE', 'Kode meja 1–10 karakter: A–Z, 0–9, -'],
  ck_dining_tables_seats: [422, 'INVALID_SEATS', 'Jumlah kursi 1–50'],
  ck_orders_customer_wa: [
    422,
    'INVALID_WHATSAPP',
    'Nomor WhatsApp harus format 62xxxxxxxxxx (10–15 digit)',
  ],
  ck_orders_wa_source: [422, 'WHATSAPP_REQUIRED', 'Nomor WhatsApp wajib untuk pesanan WhatsApp'],
  ck_order_items_qty: [422, 'INVALID_QUANTITY', 'Jumlah item harus 1–99'],
  ck_daily_stocks_range: [422, 'INVALID_STOCK', 'Stok tidak boleh negatif atau melebihi stok awal'],
  uq_daily_stocks: [409, 'STOCK_EXISTS', 'Stok menu untuk tanggal itu sudah ada'],
  uq_orders_client_request: [409, 'DUPLICATE_REQUEST', 'Permintaan yang sama sudah diproses'],
  uq_payments_one_paid: [409, 'ALREADY_PAID', 'Pesanan sudah lunas'],
  uq_payments_one_pending: [409, 'PAYMENT_PENDING', 'Masih ada pembayaran yang menunggu'],
  uq_wa_messages_wamid: [409, 'DUPLICATE_MESSAGE', 'Pesan WhatsApp sudah tercatat'],
  ck_wa_phone: [422, 'INVALID_WHATSAPP', 'Nomor WhatsApp harus format 62xxxxxxxxxx'],
  menus_category_id_fkey: [422, 'CATEGORY_NOT_FOUND', 'Kategori tidak ditemukan'],
  menus_category_id_menu_categories_category_id_fk: [
    422,
    'CATEGORY_NOT_FOUND',
    'Kategori tidak ditemukan',
  ],
}

/** SQLSTATE → (HTTP, kode). Pesan diambil dari RAISE di fungsi SQL (sudah Bahasa Indonesia). */
const SQLSTATE_ERRORS: Record<string, [ErrorStatus, string]> = {
  '22023': [422, 'INVALID_INPUT'], // invalid_parameter_value (validasi di fungsi SQL)
  '22P02': [422, 'INVALID_INPUT'], // invalid_text_representation (mis. uuid salah)
  '23514': [409, 'RULE_VIOLATION'], // check_violation (aturan tahapan, stok, nominal)
  '23505': [409, 'CONFLICT'], // unique_violation (mis. sudah lunas)
  '23503': [422, 'REFERENCE_NOT_FOUND'], // foreign_key_violation
  P0002: [404, 'NOT_FOUND'], // no_data_found
  '40001': [409, 'STALE_STATE'], // serialization_failure (diubah pengguna lain)
  '40P01': [503, 'RETRY'], // deadlock_detected
  '57014': [503, 'TIMEOUT'], // query_canceled (statement_timeout)
}

interface PgLikeError {
  code?: unknown
  message?: unknown
  constraint_name?: unknown
  constraint?: unknown
  cause?: unknown
}

function findPgError(err: unknown): PgLikeError | null {
  let cur: unknown = err
  for (let i = 0; i < 4 && cur && typeof cur === 'object'; i++) {
    const e = cur as PgLikeError
    if (typeof e.code === 'string' && /^[0-9A-Z]{5}$/.test(e.code)) return e
    cur = e.cause
  }
  return null
}

/** Ubah error Postgres (postgres-js / PGlite, mungkin dibungkus Drizzle) menjadi AppError. */
export function fromPgError(err: unknown): AppError | null {
  const pg = findPgError(err)
  if (!pg) return null
  const code = pg.code as string
  const constraint =
    typeof pg.constraint_name === 'string'
      ? pg.constraint_name
      : typeof pg.constraint === 'string'
        ? pg.constraint
        : undefined
  if (constraint && CONSTRAINT_ERRORS[constraint]) {
    const [status, errorCode, message] = CONSTRAINT_ERRORS[constraint]
    return new AppError(status, errorCode, message)
  }
  const mapped = SQLSTATE_ERRORS[code]
  if (!mapped) return null
  const [status, errorCode] = mapped
  // Pesan RAISE dari fungsi SQL aman ditampilkan; pesan constraint bawaan Postgres tidak.
  const raw = typeof pg.message === 'string' ? pg.message : ''
  const isRaised =
    !constraint && raw.length > 0 && !/violates|constraint|syntax|relation/i.test(raw)
  const fallback: Record<string, string> = {
    INVALID_INPUT: 'Data yang dikirim tidak valid',
    RULE_VIOLATION: 'Aksi ini melanggar aturan pesanan',
    CONFLICT: 'Data bentrok dengan data yang sudah ada',
    REFERENCE_NOT_FOUND: 'Data terkait tidak ditemukan',
    NOT_FOUND: 'Data tidak ditemukan',
    STALE_STATE: 'Data sudah diubah pengguna lain, muat ulang lalu coba lagi',
    RETRY: 'Server sibuk, coba lagi',
    TIMEOUT: 'Permintaan terlalu lama, coba lagi',
  }
  return new AppError(status, errorCode, isRaised ? raw : fallback[errorCode]!)
}

// ------------------------------------------------------------------ respons

export const ErrorResponse = t.Object(
  {
    error: t.Object({
      code: t.String({
        description: 'Kode mesin, stabil. Klien bercabang dengan ini, bukan dengan `message`.',
        examples: ['NOT_FOUND'],
      }),
      message: t.String({
        description: 'Pesan Bahasa Indonesia, siap ditampilkan',
        examples: ['Pesanan tidak ditemukan'],
      }),
      details: t.Optional(t.Unknown({ description: 'Info tambahan, mis. field yang salah' })),
      requestId: t.String({
        description: 'Sama dengan header `x-request-id`; sebutkan saat melapor masalah',
      }),
    }),
  },
  { description: 'Format error seragam untuk semua endpoint' },
)

/** Pakai di modul: `.use(errorModel)` lalu `response: { 404: 'ApiError' }`. */
export const errorModel = new Elysia({ name: 'model.error' }).model({ ApiError: ErrorResponse })

const REQUEST_ID = /^[A-Za-z0-9._:-]{8,64}$/

function requestIdOf(request: Request, set: { headers: Record<string, unknown> }): string {
  const existing = set.headers['x-request-id']
  if (typeof existing === 'string') return existing
  const incoming = request.headers.get('x-request-id')
  const id = incoming && REQUEST_ID.test(incoming) ? incoming : crypto.randomUUID()
  set.headers['x-request-id'] = id
  return id
}

export const errorHandler = new Elysia({ name: 'error-handler' })
  .error({ AppError })
  .onRequest(({ request, set }) => {
    requestIdOf(request, set)
  })
  .onError({ as: 'global' }, ({ code, error, set, request }) => {
    const requestId = requestIdOf(request, set)
    const body = (status: number, errorCode: string, message: string, details?: unknown) => {
      set.status = status
      return { error: { code: errorCode, message, ...(details ? { details } : {}), requestId } }
    }
    if (code === 'AppError') {
      return body(error.status, error.errorCode, error.message, error.details)
    }
    if (code === 'VALIDATION') {
      return body(
        422,
        'VALIDATION',
        'Input tidak valid',
        error.all.map((issue) => ({
          path: 'path' in issue ? issue.path : undefined,
          message: issue.summary ?? issue.message,
        })),
      )
    }
    if (code === 'NOT_FOUND') return body(404, 'NOT_FOUND', 'Endpoint tidak ditemukan')
    if (code === 'PARSE') return body(400, 'BAD_REQUEST', 'Body request tidak bisa dibaca')
    const pg = fromPgError(error)
    if (pg) return body(pg.status, pg.errorCode, pg.message, pg.details)
    console.error(`[${requestId}]`, error)
    return body(500, 'INTERNAL', 'Terjadi kesalahan di server')
  })
