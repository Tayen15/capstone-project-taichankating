import type { OrderStatus } from '@taichan/shared'

export interface OrderListParams {
  date: string
  status?: OrderStatus[]
}

export interface DateRange {
  from?: string
  to?: string
}

/**
 * Query key hierarkis: invalidasi `orders.all` mengenai semua list & detail pesanan,
 * `orders.lists()` hanya list. Semua key dibuat di sini, jangan menulis array manual.
 */
export const queryKeys = {
  menus: {
    all: ['menus'] as const,
    list: (includeInactive = false) =>
      [...queryKeys.menus.all, 'list', { includeInactive }] as const,
  },
  orders: {
    all: ['orders'] as const,
    lists: () => [...queryKeys.orders.all, 'list'] as const,
    list: (params: OrderListParams) => [...queryKeys.orders.lists(), params] as const,
    detail: (id: string) => [...queryKeys.orders.all, 'detail', id] as const,
  },
  queue: {
    all: ['queue'] as const,
    board: () => [...queryKeys.queue.all, 'board'] as const,
    ticket: (id: string) => [...queryKeys.queue.all, 'ticket', id] as const,
  },
  reports: {
    all: ['reports'] as const,
    daily: (date: string) => [...queryKeys.reports.all, 'daily', date] as const,
    summary: (range: DateRange) => [...queryKeys.reports.all, 'summary', range] as const,
  },
}
