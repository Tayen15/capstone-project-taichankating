import { useQuery } from '@tanstack/react-query'
import {
  ORDER_STATUS_LABEL,
  type OrderStatus,
  formatLongDate,
  toBusinessDate,
} from '@taichan/shared'
import { ChefHat, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { AppProviders } from '@/components/app/app-providers'
import { EmptyState, ErrorState, GridSkeleton } from '@/components/app/states'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { orderQueries } from '@/lib/query'
import { cn } from '@/lib/utils'
import { OrderCard } from './order-card'

type Filter = 'aktif' | OrderStatus | 'semua'

const FILTERS: { value: Filter; label: string; statuses?: OrderStatus[] }[] = [
  { value: 'aktif', label: 'Aktif', statuses: ['antre', 'diproses', 'siap'] },
  { value: 'antre', label: ORDER_STATUS_LABEL.antre, statuses: ['antre'] },
  { value: 'diproses', label: ORDER_STATUS_LABEL.diproses, statuses: ['diproses'] },
  { value: 'siap', label: ORDER_STATUS_LABEL.siap, statuses: ['siap'] },
  { value: 'selesai', label: ORDER_STATUS_LABEL.selesai, statuses: ['selesai'] },
  { value: 'dibatalkan', label: ORDER_STATUS_LABEL.dibatalkan, statuses: ['dibatalkan'] },
  { value: 'semua', label: 'Semua' },
]

function KitchenQueue() {
  const [date, setDate] = useState(toBusinessDate())
  const [filter, setFilter] = useState<Filter>('aktif')
  const orders = useQuery(orderQueries.list({ date }))

  const counts = useMemo(() => {
    const result = new Map<Filter, number>()
    for (const f of FILTERS) {
      result.set(
        f.value,
        (orders.data ?? []).filter((o) => !f.statuses || f.statuses.includes(o.status)).length,
      )
    }
    return result
  }, [orders.data])

  const statuses = FILTERS.find((f) => f.value === filter)?.statuses
  const visible = (orders.data ?? []).filter((o) => !statuses || statuses.includes(o.status))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">Antrean dapur</h1>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            {formatLongDate(date)} · urut nomor antrean (FIFO)
            <RefreshCw
              className={cn('size-3.5', orders.isFetching && 'animate-spin')}
              aria-label={orders.isFetching ? 'Memperbarui' : 'Diperbarui otomatis'}
            />
          </p>
        </div>
        <Input
          type="date"
          value={date}
          max={toBusinessDate()}
          onChange={(event) => event.target.value && setDate(event.target.value)}
          className="w-auto"
          aria-label="Tanggal"
        />
      </div>

      <Tabs value={filter} onValueChange={(value) => setFilter(value as Filter)}>
        <TabsList>
          {FILTERS.map((f) => (
            <TabsTrigger key={f.value} value={f.value}>
              {f.label}
              <span className="rounded-full bg-muted px-1.5 font-mono text-[11px] tabular">
                {counts.get(f.value) ?? 0}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {orders.isPending ? (
        <GridSkeleton />
      ) : orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => orders.refetch()} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<ChefHat className="size-6" />}
          title="Belum ada pesanan"
          description="Pesanan dari kasir dan bot akan muncul di sini otomatis."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      )}
    </div>
  )
}

export default function KitchenQueueApp() {
  return (
    <AppProviders>
      <KitchenQueue />
    </AppProviders>
  )
}
