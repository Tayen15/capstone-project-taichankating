/**
 * Client API end-to-end type-safe lewat Eden Treaty. Tipe request/response diambil
 * langsung dari `App` di apps/api, jadi perubahan kontrak di API langsung ketahuan
 * saat `bun run typecheck`.
 */
import { treaty } from '@elysiajs/eden'
import type { App } from '@taichan/api'

export const API_URL = import.meta.env.PUBLIC_API_URL ?? 'http://localhost:3000'

// parseDate: false — default Eden mengubah string tanggal ("2026-12-04") jadi objek Date
// saat runtime, padahal tipenya tetap string. Biarkan string, format lewat @taichan/shared.
export const api = treaty<App>(API_URL, { parseDate: false })

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message)
  }
}

interface EdenResult {
  data: unknown
  error: { status: unknown; value: unknown } | null
}

/** Ambil `data` dari respons Eden, atau lempar `ApiError` berisi pesan dari server. */
export async function unwrap<R extends EdenResult>(
  request: Promise<R>,
): Promise<Exclude<R['data'], null | undefined>> {
  let result: R
  try {
    result = await request
  } catch {
    throw new ApiError(0, 'NETWORK', 'Tidak bisa terhubung ke server. Cek koneksi internet.')
  }
  if (result.error) {
    const value = result.error.value as
      | { error?: { code?: string; message?: string; details?: unknown } }
      | undefined
    throw new ApiError(
      Number(result.error.status),
      value?.error?.code ?? 'UNKNOWN',
      value?.error?.message ?? 'Terjadi kesalahan. Coba lagi.',
      value?.error?.details,
    )
  }
  return result.data as Exclude<R['data'], null | undefined>
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return 'Terjadi kesalahan. Coba lagi.'
}
