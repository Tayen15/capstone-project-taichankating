/**
 * T36 — Rekap penjualan harian untuk owner.
 * Definisi angka mengikuti notebook DS (lihat docs/api-contract.md#definisi-angka).
 */
import {
  MENU_CATEGORY_LABEL,
  ORDER_SOURCE_LABEL,
  ORDER_TYPE_LABEL,
  PAYMENT_METHOD_LABEL,
  formatLongDate,
  formatRupiah,
  toBusinessDate,
} from '@taichan/shared'
import { Ban, Clock, Download, Receipt, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { AppProviders } from '@/components/app/app-providers'
import { StatCard } from '@/components/app/stat-card'
import { EmptyState, ErrorState, GridSkeleton } from '@/components/app/states'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { downloadCsv } from '@/lib/csv'
import { type DailyReport, useDailyReport } from '@/lib/queries'
import { addDays } from '@/lib/dates'

function Breakdown({
  title,
  rows,
  label,
}: {
  title: string
  rows: { key: string; orders: number; revenue: number }[]
  label: (key: string) => string
}) {
  const total = rows.reduce((sum, row) => sum + row.revenue, 0)
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {rows.map((row) => {
          const pct = total > 0 ? (row.revenue / total) * 100 : 0
          return (
            <div key={row.key} className="flex flex-col gap-1">
              <div className="flex justify-between text-sm">
                <span className="font-semibold">{label(row.key)}</span>
                <span className="font-mono text-muted-foreground tabular">
                  {row.orders} pesanan · {formatRupiah(row.revenue)}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}

function exportRecap(report: DailyReport) {
  downloadCsv(
    `rekap-${report.date}.csv`,
    report.byMenu.map((m) => ({
      tanggal: report.date,
      menu: m.menuName,
      kategori: MENU_CATEGORY_LABEL[m.category],
      porsi: m.quantity,
      penjualan: m.revenue,
    })),
  )
}

function Recap() {
  const today = toBusinessDate()
  const [date, setDate] = useState(today)
  const report = useDailyReport(date)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">Rekap penjualan harian</h1>
          <p className="text-sm text-muted-foreground">{formatLongDate(date)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={date === today ? 'dark' : 'outline'}
            onClick={() => setDate(today)}
          >
            Hari ini
          </Button>
          <Button
            size="sm"
            variant={date === addDays(today, -1) ? 'dark' : 'outline'}
            onClick={() => setDate(addDays(today, -1))}
          >
            Kemarin
          </Button>
          <Input
            type="date"
            value={date}
            max={today}
            onChange={(event) => event.target.value && setDate(event.target.value)}
            className="w-auto"
            aria-label="Pilih tanggal"
          />
          <Button
            size="sm"
            variant="outline"
            disabled={!report.data || report.data.byMenu.length === 0}
            onClick={() => report.data && exportRecap(report.data)}
          >
            <Download /> CSV
          </Button>
        </div>
      </div>

      {report.isPending ? (
        <GridSkeleton count={4} className="lg:grid-cols-4" />
      ) : report.isError ? (
        <ErrorState error={report.error} onRetry={() => report.refetch()} />
      ) : (
        <RecapBody report={report.data} />
      )}
    </div>
  )
}

function RecapBody({ report }: { report: DailyReport }) {
  const { totals } = report
  const hours = Array.from({ length: 6 }, (_, i) => 18 + i).map((hour) => {
    const bucket = report.byHour.find((b) => b.hour === hour)
    return { jam: `${hour}.00`, pesanan: bucket?.orders ?? 0, omzet: bucket?.revenue ?? 0 }
  })
  const extraHours = report.byHour.filter((b) => b.hour < 18)

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          tone="primary"
          label="Omzet (lunas)"
          value={formatRupiah(totals.revenue)}
          icon={Wallet}
          hint="Pesanan lunas, tidak termasuk batal"
        />
        <StatCard label="Pesanan lunas" value={totals.paidOrders} icon={Receipt} />
        <StatCard
          label="Rata-rata transaksi"
          value={formatRupiah(totals.averageTransaction)}
          hint="Omzet ÷ pesanan lunas"
        />
        <StatCard
          label="Belum bayar / batal"
          value={`${totals.unpaidOrders} / ${totals.cancelledOrders}`}
          icon={totals.unpaidOrders > 0 ? Clock : Ban}
          hint="Tidak dihitung di omzet"
        />
      </div>

      {totals.paidOrders === 0 ? (
        <EmptyState
          title="Belum ada penjualan lunas di tanggal ini"
          description="Pilih tanggal lain, atau catat pembayaran di layar dapur."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <Card>
              <CardHeader>
                <CardTitle>Penjualan per menu</CardTitle>
                <CardDescription>Urut dari pendapatan terbesar</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Menu</TableHead>
                      <TableHead className="text-right">Porsi</TableHead>
                      <TableHead className="text-right">Penjualan</TableHead>
                      <TableHead className="text-right">%</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.byMenu.map((m) => (
                      <TableRow key={m.menuId}>
                        <TableCell className="font-semibold">{m.menuName}</TableCell>
                        <TableCell className="text-right font-mono tabular">{m.quantity}</TableCell>
                        <TableCell className="text-right font-mono tabular">
                          {formatRupiah(m.revenue)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-muted-foreground tabular">
                          {m.revenueShare.toFixed(1)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell>Total</TableCell>
                      <TableCell className="text-right font-mono tabular">
                        {report.byMenu.reduce((s, m) => s + m.quantity, 0)}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular">
                        {formatRupiah(totals.revenue)}
                      </TableCell>
                      <TableCell />
                    </TableRow>
                  </TableFooter>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Pesanan per jam</CardTitle>
                <CardDescription>Jam buka 18.00–23.59 WIB</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={{ pesanan: { label: 'Pesanan', color: 'var(--chart-1)' } }}
                  className="aspect-[4/3]"
                >
                  <BarChart data={hours} margin={{ left: -20 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="jam" tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar dataKey="pesanan" fill="var(--color-pesanan)" radius={6} />
                  </BarChart>
                </ChartContainer>
                {extraHours.length > 0 && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {extraHours.reduce((s, b) => s + b.orders, 0)} pesanan di luar jam buka.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Breakdown
              title="Jenis pesanan"
              rows={report.byType}
              label={(k) => ORDER_TYPE_LABEL[k as keyof typeof ORDER_TYPE_LABEL]}
            />
            <Breakdown
              title="Kanal"
              rows={report.bySource}
              label={(k) => ORDER_SOURCE_LABEL[k as keyof typeof ORDER_SOURCE_LABEL]}
            />
            <Breakdown
              title="Metode bayar"
              rows={report.byPaymentMethod}
              label={(k) => PAYMENT_METHOD_LABEL[k as keyof typeof PAYMENT_METHOD_LABEL]}
            />
          </div>
        </>
      )}
    </>
  )
}

export default function DailyRecap() {
  return (
    <AppProviders>
      <Recap />
    </AppProviders>
  )
}
