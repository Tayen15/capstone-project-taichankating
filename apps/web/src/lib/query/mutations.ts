/**
 * Mutasi pesanan. Aksi dapur (status, bayar, checklist) memakai optimistic update:
 * kartu langsung berubah, dikembalikan kalau server menolak, lalu cache disinkronkan ulang.
 * Toast error ditangani global di `client.ts` (MutationCache).
 */
import type { OrderStatus, PaymentMethod, TakeawayCondiment } from '@taichan/shared'
import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, unwrap } from '../api'
import { queryKeys } from './keys'
import type { Order, OrderCreateBody } from './options'

type OrderPatch = (order: Order) => Order

/** Terapkan perubahan ke semua list pesanan + detail di cache. Kembalikan snapshot untuk rollback. */
async function patchOrderInCache(client: QueryClient, id: string, patch: OrderPatch) {
  await client.cancelQueries({ queryKey: queryKeys.orders.all })
  const lists = client.getQueriesData<Order[]>({ queryKey: queryKeys.orders.lists() })
  const detail = client.getQueryData<Order>(queryKeys.orders.detail(id))

  client.setQueriesData<Order[]>({ queryKey: queryKeys.orders.lists() }, (orders) =>
    orders?.map((order) => (order.id === id ? patch(order) : order)),
  )
  if (detail) client.setQueryData(queryKeys.orders.detail(id), patch(detail))

  return () => {
    for (const [key, data] of lists) client.setQueryData(key, data)
    if (detail) client.setQueryData(queryKeys.orders.detail(id), detail)
  }
}

/** Setelah pesanan berubah, antrean dan laporan ikut berubah. */
function invalidateOrderViews(client: QueryClient) {
  return Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.orders.all }),
    client.invalidateQueries({ queryKey: queryKeys.queue.all }),
    client.invalidateQueries({ queryKey: queryKeys.reports.all }),
  ])
}

function useOptimisticOrderMutation<TVars extends { id: string }>(options: {
  mutationFn: (vars: TVars) => Promise<Order>
  patch: (vars: TVars) => OrderPatch
  errorTitle: string
}) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: options.mutationFn,
    meta: { errorTitle: options.errorTitle },
    onMutate: async (vars) => ({
      rollback: await patchOrderInCache(client, vars.id, options.patch(vars)),
    }),
    onError: (_error, _vars, context) => context?.rollback(),
    onSuccess: (order) => client.setQueryData(queryKeys.orders.detail(order.id), order),
    onSettled: () => invalidateOrderViews(client),
  })
}

export function useCreateOrder() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: OrderCreateBody) => unwrap(api.v1.orders.post(body)),
    meta: { errorTitle: 'Gagal menyimpan pesanan' },
    onSuccess: (order) => {
      client.setQueryData(queryKeys.orders.detail(order.id), order)
      return invalidateOrderViews(client)
    },
  })
}

export function useUpdateStatus() {
  return useOptimisticOrderMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) =>
      unwrap(api.v1.orders({ id }).status.patch({ status })),
    patch:
      ({ status }) =>
      (order) => ({ ...order, status }),
    errorTitle: 'Gagal mengubah status',
  })
}

export function useRecordPayment() {
  return useOptimisticOrderMutation({
    mutationFn: ({ id, method }: { id: string; method: PaymentMethod }) =>
      unwrap(api.v1.orders({ id }).payments.post({ method })),
    patch:
      ({ method }) =>
      (order) => ({
        ...order,
        paymentStatus: 'lunas',
        payment: {
          method,
          amount: order.totalPrice,
          reference: null,
          paidAt: new Date().toISOString(),
        },
      }),
    errorTitle: 'Gagal mencatat pembayaran',
  })
}

export function useUpdateChecklist() {
  return useOptimisticOrderMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string
      patch: Partial<Record<TakeawayCondiment, boolean>>
    }) => unwrap(api.v1.orders({ id }).checklist.patch(patch)),
    patch:
      ({ patch }) =>
      (order) => ({ ...order, takeawayChecklist: { ...order.takeawayChecklist, ...patch } }),
    errorTitle: 'Gagal menyimpan checklist',
  })
}
