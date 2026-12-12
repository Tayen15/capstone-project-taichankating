import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarRange, Download, RefreshCw, TrendingDown, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { ANALYTICS_URL, analytics, downloadFile, unwrap } from '@/lib/api/client'
import { formatTime, num, percent, rupiah } from '@/lib/format'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ErrorBox, Loading } from '@/components/app/states'
import { StatCard } from '@/components/app/stat-card'

type Granularity = 'day' | 'week' | 'month'

export function DasborApp() {
  const queryClient = useQueryClient()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [granularity, setGranularity] = useState<Granularity>('day')

  const meta = useQuery({
    queryKey: ['analytics', 'meta'],
    queryFn: () => unwrap(analytics.GET('/v1/analytics/meta')),
    staleTime: 5 * 60_000,
  })

  const start = from || meta.data?.defaultRange.from || ''
  const end = to || meta.data?.defaultRange.to || ''
  const ready = Boolean(start && end)
  const filter = { from: start || undefined, to: end || undefined }

  const today = useQuery({
    queryKey: ['analytics', 'today'],
    queryFn: () => unwrap(analytics.GET('/v1/analytics/today', { params: { query: {} } })),
    refetchInterval: 60_000,
  })
  const overview = useQuery({
    queryKey: ['analytics', 'overview', filter.from, filter.to],
    queryFn: () => unwrap(analytics.GET('/v1/analytics/overview', { params: { query: filter } })),
    enabled: ready,
  })
  const trend = useQuery({
    queryKey: ['analytics', 'trend', filter.from, filter.to, granularity],
    queryFn: () =>
      unwrap(analytics.GET('/v1/analytics/trend', { params: { query: { ...filter, granularity } } })),
    enabled: ready,
  })
  const insights = useQuery({
    queryKey: ['analytics', 'insights', filter.from, filter.to],
    queryFn: () => unwrap(analytics.GET('/v1/analytics/insights', { params: { query: filter } })),
    enabled: ready,
  })
  const menus = useQuery({
    queryKey: ['analytics', 'menus', filter.from, filter.to],
    queryFn: () =>
      unwrap(analytics.GET('/v1/analytics/menus', { params: { query: { ...filter, sort: 'revenue' } } })),
    enabled: ready,
  })
  const pairs = useQuery({
    queryKey: ['analytics', 'pairs', filter.from, filter.to],
    queryFn: () =>
      unwrap(analytics.GET('/v1/analytics/menus/pairs', { params: { query: filter } })),
    enabled: ready,
  })
  const peak = useQuery({
    queryKey: ['analytics', 'peak', filter.from, filter.to],
    queryFn: () => unwrap(analytics.GET('/v1/analytics/peak-hours', { params: { query: filter } })),
    enabled: ready,
  })
  const channels = useQuery({
    queryKey: ['analytics', 'channels', filter.from, filter.to],
    queryFn: () => unwrap(analytics.GET('/v1/analytics/channels', { params: { query: filter } })),
    enabled: ready,
  })
  const leadTime = useQuery({
    queryKey: ['analytics', 'lead', filter.from, filter.to],
    queryFn: () =>
      unwrap(analytics.GET('/v1/analytics/operations/lead-time', { params: { query: filter } })),
    enabled: ready,
  })
  const cancellations = useQuery({
    queryKey: ['analytics', 'cancellations', filter.from, filter.to],
    queryFn: () =>
      unwrap(analytics.GET('/v1/analytics/operations/cancellations', { params: { query: filter } })),
    enabled: ready,
  })
  const payments = useQuery({
    queryKey: ['analytics', 'payments', filter.from, filter.to],
    queryFn: () => unwrap(analytics.GET('/v1/analytics/payments', { params: { query: filter } })),
    enabled: ready,
  })

  const maxTrend = Math.max(1, ...(trend.data?.points ?? []).map((point) => point.revenue))
  const maxHour = Math.max(1, ...(peak.data?.byHour ?? []).map((row) => row.revenue))
  const insightsItems = insights.data?.items ?? []
  const pairItems = pairs.data?.items ?? []

  const exportCsv = (report: 'daily' | 'menus' | 'hourly' | 'transactions') => {
    const params = new URLSearchParams({ delimiter: 'semicolon' })
    if (start) params.set('from', start)
    if (end) params.set('to', end)
    void downloadFile(
      `${ANALYTICS_URL}/v1/analytics/export/${report}.csv?${params}`,
      `taichan-${report}-${start}_${end}.csv`,
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <CalendarRange className="size-4 text-muted-foreground" />
        <Input type="date" className="w-40" value={start} onChange={(e) => setFrom(e.target.value)} />
        <span className="text-muted-foreground">s/d</span>
        <Input type="date" className="w-40" value={end} onChange={(e) => setTo(e.target.value)} />
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setFrom('')
            setTo('')
          }}
        >
          Rentang default
        </Button>
        <div className="ml-auto flex items-center gap-1">
          <Tabs value={granularity} onValueChange={(value) => setGranularity(value as Granularity)}>
            <TabsList>
              <TabsTrigger value="day">Harian</TabsTrigger>
              <TabsTrigger value="week">Mingguan</TabsTrigger>
              <TabsTrigger value="month">Bulanan</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Muat ulang"
            onClick={() => void queryClient.invalidateQueries({ queryKey: ['analytics'] })}
          >
            <RefreshCw />
          </Button>
        </div>
      </div>

      {today.data?.isToday ? (
        <Card className="border-primary/20 bg-secondary">
          <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Hari ini ({today.data.weekdayLabel})</p>
              <p className="tabular font-display text-xl font-bold">
                {rupiah(today.data.totals.revenue)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Transaksi</p>
              <p className="tabular font-semibold">{num(today.data.totals.transactions)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Vs minggu lalu</p>
              <Change value={today.data.revenueChange} />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Antrean</p>
              <p className="tabular font-semibold">
                {num(today.data.queue.waiting)} tunggu · {num(today.data.queue.processing)} masak ·{' '}
                {num(today.data.queue.ready)} siap
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Pesanan terakhir</p>
              <p className="font-semibold">
                {today.data.lastOrderAt ? formatTime(today.data.lastOrderAt) : '—'}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {overview.isLoading || !ready ? (
        <Loading label="Menghitung KPI…" rows={2} />
      ) : overview.error ? (
        <ErrorBox error={overview.error} onRetry={() => overview.refetch()} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {(overview.data?.kpis ?? []).map((kpi) => (
            <StatCard
              key={kpi.key}
              label={kpi.label}
              value={
                kpi.unit === 'rupiah'
                  ? rupiah(kpi.value)
                  : kpi.unit === 'percent'
                    ? percent(kpi.value)
                    : kpi.unit === 'minutes'
                      ? `${num(kpi.value)} mnt`
                      : num(kpi.value)
              }
              hint={
                <span className="inline-flex items-center gap-1">
                  <Change value={kpi.change} /> vs periode sebelumnya
                </span>
              }
            />
          ))}
        </div>
      )}

      {insightsItems.length > 0 ? (
        <div className="grid gap-2 md:grid-cols-2">
          {insightsItems.map((insight) => (
            <Card
              key={insight.id}
              className={
                insight.type === 'warning'
                  ? 'border-primary/40 bg-secondary'
                  : insight.type === 'positive'
                    ? 'border-emerald-300 bg-emerald-50'
                    : ''
              }
            >
              <CardContent className="py-3 text-sm">
                <p className="font-semibold">{insight.title}</p>
                <p className="text-muted-foreground">{insight.message}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">
            Tren omzet (
            {granularity === 'day' ? 'harian' : granularity === 'week' ? 'mingguan' : 'bulanan'})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {trend.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (trend.data?.points ?? []).length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Tidak ada data pada rentang ini.
            </p>
          ) : (
            <div className="flex h-44 items-end gap-1 overflow-x-auto">
              {(trend.data?.points ?? []).map((point) => (
                <div
                  key={point.period}
                  className="group flex min-w-6 flex-1 flex-col items-center gap-1"
                >
                  <div
                    className="w-full rounded-t bg-primary/75 transition-colors group-hover:bg-primary"
                    style={{ height: `${Math.max(2, (point.revenue / maxTrend) * 150)}px` }}
                    title={`${point.label}: ${rupiah(point.revenue)} · ${point.transactions} transaksi`}
                  />
                  <span className="w-full truncate text-center text-[10px] text-muted-foreground">
                    {point.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Menu teratas</CardTitle>
          </CardHeader>
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Menu</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Omzet</TableHead>
                  <TableHead className="text-right">Δ qty</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(menus.data?.items ?? []).slice(0, 10).map((item) => (
                  <TableRow key={item.menuId}>
                    <TableCell>
                      <span className="font-medium">{item.menuName}</span>
                      <span className="block text-xs text-muted-foreground">{item.category}</span>
                    </TableCell>
                    <TableCell className="tabular text-right">{num(item.quantity)}</TableCell>
                    <TableCell className="tabular text-right">{rupiah(item.revenue)}</TableCell>
                    <TableCell className="text-right">
                      <Change value={item.quantityChange} />
                    </TableCell>
                  </TableRow>
                ))}
                {(menus.data?.items ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                      Belum ada penjualan.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Pasangan menu (ide paket)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {pairItems.length === 0 ? (
              <p className="py-6 text-center text-muted-foreground">Belum ada pasangan menonjol.</p>
            ) : (
              pairItems.slice(0, 6).map((pair) => (
                <div
                  key={`${pair.menuA.menuId}-${pair.menuB.menuId}`}
                  className="flex items-center justify-between gap-2"
                >
                  <span>
                    {pair.menuA.menuName} + {pair.menuB.menuName}
                  </span>
                  <Badge variant="outline" className="tabular">
                    {num(pair.transactions)}× · lift {pair.lift.toFixed(2)}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">
              Jam ramai
              {peak.data?.busiestHour ? (
                <span className="font-normal text-muted-foreground">
                  {' · '}puncak {peak.data.busiestHour.label}
                </span>
              ) : null}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {(peak.data?.byHour ?? []).map((row) => (
              <div key={row.hour} className="flex items-center gap-2 text-xs">
                <span className="tabular w-16 shrink-0 text-muted-foreground">{row.label}</span>
                <div className="h-3.5 flex-1 overflow-hidden rounded bg-muted">
                  <div
                    className="h-full rounded bg-primary/80"
                    style={{ width: `${Math.max(2, (row.revenue / maxHour) * 100)}%` }}
                  />
                </div>
                <span className="tabular w-20 shrink-0 text-right">{num(row.transactions)}×</span>
              </div>
            ))}
            {(peak.data?.byHour ?? []).length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Belum ada data.</p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Kanal & jenis pesanan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {[
              { title: 'Kanal', rows: channels.data?.bySource ?? [] },
              { title: 'Jenis', rows: channels.data?.byType ?? [] },
            ].map((group) => (
              <div key={group.title} className="space-y-1">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {group.title}
                </p>
                {group.rows.map((row) => (
                  <div key={row.code} className="flex justify-between gap-2">
                    <span>{row.label}</span>
                    <span className="tabular text-muted-foreground">
                      {num(row.transactions)}× · {rupiah(row.revenue)} ({percent(row.share)})
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Operasional</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Siap tepat waktu (≤ {num(leadTime.data?.targetMinutes)} mnt)</span>
              <span className="tabular font-semibold">{percent(leadTime.data?.withinTargetRate)}</span>
            </div>
            {(leadTime.data?.stages ?? []).map((stage) => (
              <div key={stage.key} className="flex justify-between text-xs text-muted-foreground">
                <span>{stage.label}</span>
                <span className="tabular">
                  rata {num(stage.avgMinutes)} mnt · p90 {num(stage.p90Minutes)} mnt
                </span>
              </div>
            ))}
            <div className="flex justify-between border-t pt-2">
              <span>Pesanan batal</span>
              <span className="tabular">
                {num(cancellations.data?.cancelled)}/{num(cancellations.data?.orders)} (
                {percent(cancellations.data?.cancelRate)}) · rugi{' '}
                {rupiah(cancellations.data?.lostRevenue)}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Pembayaran</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {(payments.data?.byMethod ?? []).map((row) => (
              <div key={row.method} className="flex justify-between">
                <span>{row.label}</span>
                <span className="tabular text-muted-foreground">
                  {num(row.transactions)}× · {rupiah(row.revenue)} ({percent(row.share)})
                </span>
              </div>
            ))}
            {(payments.data?.attempts ?? [])
              .filter((row) => row.attempts > 0)
              .map((row) => (
                <div key={row.method} className="flex justify-between text-xs text-muted-foreground">
                  <span>{row.label}</span>
                  <span className="tabular">
                    {num(row.paid)}/{num(row.attempts)} berhasil ({percent(row.successRate)})
                  </span>
                </div>
              ))}
            {payments.data && payments.data.refunds.outstanding > 0 ? (
              <div className="flex justify-between border-t pt-2 text-primary">
                <span>Refund belum selesai</span>
                <span className="tabular">
                  {num(payments.data.refunds.outstanding)}× ·{' '}
                  {rupiah(payments.data.refunds.outstandingAmount)}
                </span>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">Ekspor CSV rentang ini:</span>
        {(['daily', 'menus', 'hourly', 'transactions'] as const).map((report) => (
          <Button key={report} size="sm" variant="outline" onClick={() => exportCsv(report)}>
            <Download /> {report}
          </Button>
        ))}
      </div>
    </div>
  )
}

function Change({ value }: { value: number | null | undefined }) {
  if (value == null) return <span className="tabular text-xs text-muted-foreground">—</span>
  const up = value >= 0
  return (
    <span
      className={`tabular inline-flex items-center gap-0.5 text-xs font-semibold ${up ? 'text-emerald-600' : 'text-primary'}`}
    >
      {up ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
      {percent(value)}
    </span>
  )
}
