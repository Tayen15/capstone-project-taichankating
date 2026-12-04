import { Elysia, t } from 'elysia'
import { IsoDate, Rupiah } from '../../lib/schema.ts'
import { MenuCategory } from '../menus/model.ts'
import { OrderSource, OrderType, PaymentMethod } from '../orders/model.ts'

const Count = t.Integer({ minimum: 0 })

export const MenuSales = t.Object({
  menuId: t.String(),
  menuName: t.String(),
  category: MenuCategory,
  quantity: Count,
  revenue: Rupiah,
  revenueShare: t.Number({ description: 'Persen dari omzet periode (0-100)' }),
})

export const Breakdown = <T extends ReturnType<typeof t.UnionEnum>>(key: T) =>
  t.Object({ key, orders: Count, revenue: Rupiah })

export const HourBucket = t.Object({
  hour: t.Integer({ minimum: 0, maximum: 23 }),
  orders: Count,
  revenue: Rupiah,
  avgOrdersPerDay: t.Number(),
})

export const Totals = t.Object(
  {
    revenue: Rupiah,
    paidOrders: Count,
    averageTransaction: t.Integer({ description: 'Omzet / pesanan lunas, dibulatkan' }),
    unpaidOrders: Count,
    cancelledOrders: Count,
  },
  {
    description:
      'Omzet = jumlah total_price pesanan lunas yang tidak dibatalkan. Rata-rata transaksi = omzet / pesanan lunas. Sama dengan definisi notebook DS (pesanan selesai).',
  },
)

export const DailyReport = t.Object({
  date: IsoDate,
  totals: Totals,
  byMenu: t.Array(MenuSales),
  byType: t.Array(Breakdown(OrderType)),
  bySource: t.Array(Breakdown(OrderSource)),
  byPaymentMethod: t.Array(Breakdown(PaymentMethod)),
  byHour: t.Array(HourBucket),
})

export const DayPoint = t.Object({
  date: IsoDate,
  revenue: Rupiah,
  paidOrders: Count,
  averageTransaction: t.Integer(),
})

export const WeekdayBucket = t.Object({
  weekday: t.Integer({ minimum: 1, maximum: 7, description: 'ISO: 1 = Senin, 7 = Minggu' }),
  avgOrders: t.Number(),
  avgRevenue: t.Number(),
})

export const SalesSummary = t.Object({
  range: t.Object({ from: IsoDate, to: IsoDate, days: Count }),
  dataRange: t.Nullable(
    t.Object(
      { from: IsoDate, to: IsoDate },
      { description: 'Tanggal pertama & terakhir yang punya pesanan' },
    ),
  ),
  totals: t.Composite([
    t.Omit(Totals, ['unpaidOrders', 'cancelledOrders']),
    t.Object({
      activeDays: Count,
      avgDailyRevenue: t.Integer(),
      previousRevenue: Rupiah,
      revenueGrowth: t.Nullable(
        t.Number({ description: 'Persen vs periode sebelumnya dengan panjang sama' }),
      ),
    }),
  ]),
  daily: t.Array(DayPoint),
  weekly: t.Array(t.Object({ weekStart: IsoDate, revenue: Rupiah, paidOrders: Count })),
  topMenus: t.Array(MenuSales),
  byHour: t.Array(HourBucket),
  byWeekday: t.Array(WeekdayBucket),
  bySource: t.Array(Breakdown(OrderSource)),
  byType: t.Array(Breakdown(OrderType)),
})

export const SummaryQuery = t.Object({
  from: t.Optional(IsoDate),
  to: t.Optional(IsoDate),
})

export const reportModel = new Elysia({ name: 'model.report' }).model({
  DailyReport,
  SalesSummary,
})

export type DailyReportDto = typeof DailyReport.static
export type SalesSummaryDto = typeof SalesSummary.static
