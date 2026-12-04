import type { OrderStatus, PaymentMethod } from '@taichan/shared'
import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, unwrap } from './api'

/** Satu QueryClient per halaman; dipakai bersama semua island di halaman itu. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 10_000, retry: 1, refetchOnWindowFocus: true },
  },
})

/** Interval refresh layar antrean (ms). Cukup untuk warung; tanpa websocket. */
export const LIVE_INTERVAL = 5_000

export const keys = {
  menus: ['menus'] as const,
  orders: (date?: string, status?: OrderStatus[]) => ['orders', date ?? 'today', status] as const,
  ticket: (id: string) => ['queue', 'ticket', id] as const,
  board: ['queue', 'board'] as const,
  daily: (date: string) => ['reports', 'daily', date] as const,
  summary: (from?: string, to?: string) => ['reports', 'summary', from, to] as const,
}

export type OrderCreateBody = Parameters<typeof api.v1.orders.post>[0]
export type Order = Awaited<ReturnType<typeof fetchOrders>>[number]
export type Menu = Awaited<ReturnType<typeof fetchMenus>>[number]
export type QueueTicket = Awaited<ReturnType<typeof fetchTicket>>
export type DailyReport = Awaited<ReturnType<typeof fetchDaily>>
export type SalesSummary = Awaited<ReturnType<typeof fetchSummary>>

const fetchMenus = () => unwrap(api.v1.menus.get())
const fetchOrders = (date?: string, status?: OrderStatus[]) =>
  unwrap(api.v1.orders.get({ query: { date, status } }))
const fetchTicket = (id: string) => unwrap(api.v1.queue({ id }).get())
const fetchDaily = (date: string) => unwrap(api.v1.reports.daily.get({ query: { date } }))
const fetchSummary = (from?: string, to?: string) =>
  unwrap(api.v1.reports.summary.get({ query: { from, to } }))

export function useMenus() {
  return useQuery({ queryKey: keys.menus, queryFn: fetchMenus, staleTime: 5 * 60_000 })
}

export function useOrders(date?: string, status?: OrderStatus[]) {
  return useQuery({
    queryKey: keys.orders(date, status),
    queryFn: () => fetchOrders(date, status),
    refetchInterval: LIVE_INTERVAL,
  })
}

export function useQueueTicket(id: string | null) {
  return useQuery({
    queryKey: keys.ticket(id ?? ''),
    queryFn: () => fetchTicket(id!),
    enabled: Boolean(id),
    refetchInterval: LIVE_INTERVAL,
  })
}

export function useQueueBoard() {
  return useQuery({
    queryKey: keys.board,
    queryFn: () => unwrap(api.v1.queue.board.get()),
    refetchInterval: LIVE_INTERVAL,
  })
}

export function useDailyReport(date: string) {
  return useQuery({ queryKey: keys.daily(date), queryFn: () => fetchDaily(date) })
}

export function useSalesSummary(from?: string, to?: string) {
  return useQuery({
    queryKey: keys.summary(from, to),
    queryFn: () => fetchSummary(from, to),
    placeholderData: (previous) => previous,
  })
}

function useInvalidateOrders() {
  const client = useQueryClient()
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ['orders'] }),
      client.invalidateQueries({ queryKey: ['queue'] }),
      client.invalidateQueries({ queryKey: ['reports'] }),
    ])
}

export function useCreateOrder() {
  const invalidate = useInvalidateOrders()
  return useMutation({
    mutationFn: (body: OrderCreateBody) => unwrap(api.v1.orders.post(body)),
    onSuccess: invalidate,
  })
}

export function useUpdateStatus() {
  const invalidate = useInvalidateOrders()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) =>
      unwrap(api.v1.orders({ id }).status.patch({ status })),
    onSuccess: invalidate,
  })
}

export function useRecordPayment() {
  const invalidate = useInvalidateOrders()
  return useMutation({
    mutationFn: ({ id, method }: { id: string; method: PaymentMethod }) =>
      unwrap(api.v1.orders({ id }).payments.post({ method })),
    onSuccess: invalidate,
  })
}

export function useUpdateChecklist() {
  const invalidate = useInvalidateOrders()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, boolean> }) =>
      unwrap(api.v1.orders({ id }).checklist.patch(patch)),
    onSuccess: invalidate,
  })
}
