import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ApiError, errorMessage } from '../api'

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: ApiError
    /** `errorTitle`: judul toast saat gagal. `silent`: komponen menangani error sendiri. */
    mutationMeta: { errorTitle?: string; silent?: boolean }
    queryMeta: { silent?: boolean }
  }
}

/** Error klien (4xx) tidak akan berubah kalau diulang; error jaringan/5xx boleh dicoba lagi. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false
  return failureCount < 2
}

export function createQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({
      // Hanya untuk refetch di latar belakang: data lama masih tampil, beri tahu kalau gagal.
      // Error saat pertama memuat ditangani komponen lewat <ErrorState />.
      onError: (error, query) => {
        if (query.state.data !== undefined && !query.meta?.silent) {
          toast.error('Gagal memperbarui data', { description: errorMessage(error) })
        }
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        if (mutation.meta?.silent) return
        const title = mutation.meta?.errorTitle
        if (title) toast.error(title, { description: errorMessage(error) })
        else toast.error(errorMessage(error))
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry: shouldRetry,
        refetchOnWindowFocus: true,
      },
      mutations: { retry: false },
    },
  })
}

/**
 * Satu QueryClient per halaman. Astro tidak berbagi context antar island, tapi modul
 * ini di-bundle sekali per halaman, jadi semua island di halaman yang sama memakai cache yang sama.
 */
export const queryClient = createQueryClient()
