/**
 * Definisi query (TanStack Query `queryOptions`). Dipakai langsung di komponen:
 *
 *   const orders = useQuery(orderQueries.list({ date }))
 *
 * dan juga untuk prefetch / setQueryData, karena key + fungsi + tipe ada di satu tempat.
 */
import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { api, unwrap } from '../api'
import { type DateRange, type OrderListParams, queryKeys } from './keys'

/** Interval refresh data antrean (ms). Cukup untuk warung; tanpa websocket. */
export const LIVE_INTERVAL = 5_000

const fetchMenus = (includeInactive: boolean) =>
  unwrap(api.v1.menus.get({ query: includeInactive ? { includeInactive } : {} }))
const fetchOrders = ({ date, status }: OrderListParams) =>
  unwrap(api.v1.orders.get({ query: { date, status } }))
const fetchOrder = (id: string) => unwrap(api.v1.orders({ id }).get())
const fetchTicket = (id: string) => unwrap(api.v1.queue({ id }).get())
const fetchBoard = () => unwrap(api.v1.queue.board.get())
const fetchDaily = (date: string) => unwrap(api.v1.reports.daily.get({ query: { date } }))
const fetchSummary = ({ from, to }: DateRange) =>
  unwrap(api.v1.reports.summary.get({ query: { from, to } }))

export type Menu = Awaited<ReturnType<typeof fetchMenus>>[number]
export type Order = Awaited<ReturnType<typeof fetchOrder>>
export type QueueTicket = Awaited<ReturnType<typeof fetchTicket>>
export type QueueBoard = Awaited<ReturnType<typeof fetchBoard>>
export type DailyReport = Awaited<ReturnType<typeof fetchDaily>>
export type SalesSummary = Awaited<ReturnType<typeof fetchSummary>>
export type OrderCreateBody = Parameters<typeof api.v1.orders.post>[0]

export const menuQueries = {
  // Menu jarang berubah: anggap segar 5 menit.
  list: (includeInactive = false) =>
    queryOptions({
      queryKey: queryKeys.menus.list(includeInactive),
      queryFn: () => fetchMenus(includeInactive),
      staleTime: 5 * 60_000,
    }),
}

export const orderQueries = {
  list: (params: OrderListParams) =>
    queryOptions({
      queryKey: queryKeys.orders.list(params),
      queryFn: () => fetchOrders(params),
      refetchInterval: LIVE_INTERVAL,
      staleTime: 0,
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: queryKeys.orders.detail(id),
      queryFn: () => fetchOrder(id),
    }),
}

export const queueQueries = {
  board: () =>
    queryOptions({
      queryKey: queryKeys.queue.board(),
      queryFn: fetchBoard,
      refetchInterval: LIVE_INTERVAL,
      staleTime: 0,
    }),
  ticket: (id: string) =>
    queryOptions({
      queryKey: queryKeys.queue.ticket(id),
      queryFn: () => fetchTicket(id),
      enabled: id !== '',
      refetchInterval: (query) =>
        // Berhenti polling kalau pesanan sudah final.
        query.state.data && ['selesai', 'dibatalkan'].includes(query.state.data.status)
          ? false
          : LIVE_INTERVAL,
      staleTime: 0,
    }),
}

export const reportQueries = {
  daily: (date: string) =>
    queryOptions({
      queryKey: queryKeys.reports.daily(date),
      queryFn: () => fetchDaily(date),
      // Ganti tanggal tanpa layar kosong: tampilkan data lama sampai data baru datang.
      placeholderData: keepPreviousData,
    }),
  summary: (range: DateRange) =>
    queryOptions({
      queryKey: queryKeys.reports.summary(range),
      queryFn: () => fetchSummary(range),
      placeholderData: keepPreviousData,
      staleTime: 60_000,
    }),
}
