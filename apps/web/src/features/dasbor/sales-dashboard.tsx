/**
 * T37 — Dasbor penjualan owner. Fokus omzet (masukan advisor mentoring 4 Des):
 * total & pertumbuhan, tren harian/mingguan, menu terlaris, jam & hari ramai, kanal.
 */
import { useQuery } from '@tanstack/react-query'
import {
  ORDER_SOURCE_LABEL,
  ORDER_TYPE_LABEL,
  formatLongDate,
  formatRupiah,
  formatRupiahShort,
  formatShortDate,
} from '@taichan/shared'
import { CalendarDays, Download, Receipt, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'
import { useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { AppProviders } from '@/components/app/app-providers'
import { DataTable } from '@/components/app/data-table'
import { StatCard } from '@/components/app/stat-card'
import { EmptyState, ErrorState, GridSkeleton } from '@/components/app/states'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { Input } from '@/components/ui/input'
import { downloadCsv } from '@/lib/csv'
import { addDays } from '@/lib/dates'
import { type SalesSummary, reportQueries } from '@/lib/query'
import { cn } from '@/lib/utils'

const WEEKDAY = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

type Preset = 7 | 30 | 'all' | 'custom'

const dailyColumns: ColumnDef<SalesSummary['daily'][number]>[] = [
  {
    accessorKey: 'date',
    header: 'Tanggal',
    cell: ({ getValue }) => (
      <span className="font-semibold">{formatLongDate(getValue<string>())}</span>
    ),
  },
  { accessorKey: 'paidOrders', header: 'Pesanan', meta: { numeric: true } },
  {
    accessorKey: 'revenue',
    header: 'Omzet',
    meta: { numeric: true },
    cell: ({ getValue }) => formatRupiah(getValue<number>()),
  },
  {
    accessorKey: 'averageTransaction',
    header: 'Rata-rata',
    meta: { numeric: true },
    cell: ({ getValue }) => formatRupiah(getValue<number>()),
  },
]

function Dashboard() {
  const [preset, setPreset] = useState<Preset>(30)
  const [range, setRange] = useState<{ from?: string; to?: string }>({})
  const summary = useQuery(reportQueries.summary(range))
  const data = summary.data

  const applyPreset = (value: Preset) => {
    setPreset(value)
    const last = data?.dataRange?.to
    if (value === 'all' && data?.dataRange) setRange(data.dataRange)
    else if (typeof value === 'number' && last)
      setRange({ from: addDays(last, 1 - value), to: last })
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">Dasbor penjualan</h1>
          <p className="text-sm text-muted-foreground">
            {data
              ? `${formatShortDate(data.range.from)} – ${formatShortDate(data.range.to)} · ${data.range.days} hari`
              : 'Memuat…'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {([7, 30, 'all'] as const).map((value) => (
            <Button
              key={value}
              size="sm"
              variant={preset === value ? 'dark' : 'outline'}
              onClick={() => applyPreset(value)}
            >
              {value === 'all' ? 'Semua data' : `${value} hari`}
            </Button>
          ))}
          <Input
            type="date"
            aria-label="Dari tanggal"
            className="w-auto"
            value={range.from ?? data?.range.from ?? ''}
            onChange={(event) => {
              setPreset('custom')
              setRange((r) => ({ ...r, from: event.target.value || undefined }))
            }}
          />
          <Input
            type="date"
            aria-label="Sampai tanggal"
            className="w-auto"
            value={range.to ?? data?.range.to ?? ''}
            onChange={(event) => {
              setPreset('custom')
              setRange((r) => ({ ...r, to: event.target.value || undefined }))
            }}
          />
          <Button
            size="sm"
            variant="outline"
            disabled={!data}
            onClick={() =>
              data &&
              downloadCsv(
                `omzet-harian-${data.range.from}_${data.range.to}.csv`,
                data.daily.map((d) => ({
                  tanggal: d.date,
                  pesanan: d.paidOrders,
                  omzet: d.revenue,
                  rata_rata_transaksi: d.averageTransaction,
                })),
              )
            }
          >
            <Download /> CSV
          </Button>
        </div>
      </div>

      {summary.isPending ? (
        <GridSkeleton count={4} className="lg:grid-cols-4" />
      ) : summary.isError ? (
        <ErrorState error={summary.error} onRetry={() => summary.refetch()} />
      ) : data && data.totals.paidOrders === 0 ? (
        <EmptyState
          title="Belum ada penjualan di rentang ini"
          description={
            data.dataRange
              ? `Data tersedia ${formatShortDate(data.dataRange.from)} – ${formatShortDate(data.dataRange.to)}.`
              : 'Belum ada pesanan sama sekali. Jalankan `bun run db:seed` untuk data sintetis.'
          }
        />
      ) : data ? (
        <DashboardBody data={data} />
      ) : null}
    </div>
  )
}

function Growth({ value }: { value: number | null }) {
  if (value === null) return <span>Belum ada periode pembanding</span>
  const up = value >= 0
  const Icon = up ? TrendingUp : TrendingDown
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 font-semibold',
        up ? 'text-status-siap' : 'text-red-300',
      )}
    >
      <Icon className="size-3.5" />
      {up ? '+' : ''}
      {value.toFixed(1).replace('.', ',')}% vs periode sebelumnya
    </span>
  )
}

function DashboardBody({ data }: { data: SalesSummary }) {
  const { totals } = data
  const daily = data.daily.map((d) => ({ ...d, label: formatShortDate(d.date) }))
  const weekly = data.weekly.map((w) => ({ ...w, label: `Mg ${formatShortDate(w.weekStart)}` }))
  const hours = data.byHour
    .filter((h) => h.hour >= 17)
    .map((h) => ({ ...h, label: `${h.hour}.00` }))
  const weekdays = data.byWeekday.map((w) => ({ ...w, label: WEEKDAY[w.weekday - 1] }))
  const sourceTotal = data.bySource.reduce((s, r) => s + r.revenue, 0)

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          tone="primary"
          label="Omzet periode"
          value={formatRupiah(totals.revenue)}
          icon={Wallet}
          hint={<Growth value={totals.revenueGrowth} />}
        />
        <StatCard
          label="Rata-rata omzet / hari buka"
          value={formatRupiah(totals.avgDailyRevenue)}
          icon={CalendarDays}
          hint={`${totals.activeDays} hari ada penjualan`}
        />
        <StatCard label="Pesanan lunas" value={totals.paidOrders} icon={Receipt} />
        <StatCard
          label="Rata-rata transaksi"
          value={formatRupiah(totals.averageTransaction)}
          hint="Omzet ÷ pesanan lunas"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tren omzet harian</CardTitle>
          <CardDescription>Pesanan lunas yang tidak dibatalkan</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer
            config={{ revenue: { label: 'Omzet', color: 'var(--chart-1)' } }}
            className="aspect-[3/1] min-h-56"
          >
            <AreaChart data={daily} margin={{ left: 4, right: 8 }}>
              <defs>
                <linearGradient id="fillRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-revenue)" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="var(--color-revenue)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={56}
                tickFormatter={(v: number) => formatRupiahShort(v)}
              />
              <ChartTooltip
                content={<ChartTooltipContent valueFormatter={(v) => formatRupiah(v)} />}
              />
              <Area
                dataKey="revenue"
                type="monotone"
                stroke="var(--color-revenue)"
                strokeWidth={2}
                fill="url(#fillRevenue)"
              />
            </AreaChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Rincian harian</CardTitle>
          <CardDescription>Klik judul kolom untuk mengurutkan</CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={dailyColumns}
            data={data.daily}
            getRowId={(row) => row.date}
            initialSorting={[{ id: 'date', desc: true }]}
            pageSize={10}
            caption="Rincian penjualan harian"
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Omzet mingguan</CardTitle>
            <CardDescription>Senin–Minggu</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={{ revenue: { label: 'Omzet', color: 'var(--chart-1)' } }}
              className="aspect-[16/9]"
            >
              <BarChart data={weekly} margin={{ left: 4 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tickFormatter={(v: number) => formatRupiahShort(v)}
                />
                <ChartTooltip
                  content={<ChartTooltipContent valueFormatter={(v) => formatRupiah(v)} />}
                />
                <Bar dataKey="revenue" fill="var(--color-revenue)" radius={6} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Menu terlaris</CardTitle>
            <CardDescription>Berdasarkan pendapatan</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2.5">
              {data.topMenus.map((menu, index) => (
                <li key={menu.menuId} className="flex flex-col gap-1">
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="font-semibold">
                      <span className="mr-2 font-mono text-muted-foreground">{index + 1}</span>
                      {menu.menuName}
                    </span>
                    <span className="font-mono text-muted-foreground tabular">
                      {menu.quantity} porsi · {formatRupiahShort(menu.revenue)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{
                        width: `${(menu.revenue / (data.topMenus[0]?.revenue || 1)) * 100}%`,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Jam ramai</CardTitle>
            <CardDescription>Rata-rata pesanan per hari buka</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={{ avgOrdersPerDay: { label: 'Pesanan/hari', color: 'var(--chart-2)' } }}
              className="aspect-[4/3]"
            >
              <BarChart data={hours} margin={{ left: -20 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="avgOrdersPerDay" fill="var(--color-avgOrdersPerDay)" radius={6} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Hari ramai</CardTitle>
            <CardDescription>Rata-rata omzet per hari</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={{ avgRevenue: { label: 'Omzet/hari', color: 'var(--chart-3)' } }}
              className="aspect-[4/3]"
            >
              <BarChart data={weekdays} margin={{ left: 4 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tickFormatter={(v: number) => formatRupiahShort(v)}
                />
                <ChartTooltip
                  content={<ChartTooltipContent valueFormatter={(v) => formatRupiah(v)} />}
                />
                <Bar dataKey="avgRevenue" fill="var(--color-avgRevenue)" radius={6} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Kanal & jenis pesanan</CardTitle>
            <CardDescription>Porsi omzet</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {data.bySource
              .filter((row) => row.orders > 0)
              .map((row) => (
                <ShareRow
                  key={row.key}
                  label={ORDER_SOURCE_LABEL[row.key]}
                  value={row.revenue}
                  total={sourceTotal}
                />
              ))}
            <div className="my-1 border-t" />
            {data.byType
              .filter((row) => row.orders > 0)
              .map((row) => (
                <ShareRow
                  key={row.key}
                  label={ORDER_TYPE_LABEL[row.key]}
                  value={row.revenue}
                  total={sourceTotal}
                  muted
                />
              ))}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

function ShareRow({
  label,
  value,
  total,
  muted,
}: {
  label: string
  value: number
  total: number
  muted?: boolean
}) {
  const pct = total > 0 ? (value / total) * 100 : 0
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-sm">
        <span className="font-semibold">{label}</span>
        <span className="font-mono text-muted-foreground tabular">
          {pct.toFixed(0)}% · {formatRupiahShort(value)}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={cn('h-full rounded-full', muted ? 'bg-chart-5' : 'bg-primary')}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

export default function SalesDashboard() {
  return (
    <AppProviders>
      <Dashboard />
    </AppProviders>
  )
}
