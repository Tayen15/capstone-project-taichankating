"""Skema respons. JSON memakai camelCase (sama dengan API utama); field Python snake_case.

Konvensi angka:
- Uang = integer rupiah.
- Persen = 0–100, satu desimal (`35.2` artinya 35,2%). `None` kalau pembaginya 0.
- Menit = satu desimal.
- Setiap kode (kanal, jenis, metode, hari) disertai label Bahasa Indonesia.
"""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from .labels import OrderType, PaymentMethod, Source

Pct = float | None


class Schema(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


# ---------------------------------------------------------------- umum


class Range(Schema):
    from_: date = Field(alias="from", examples=["2026-10-25"])
    to: date = Field(examples=["2026-11-23"])
    days: int = Field(description="Jumlah hari kalender di rentang")


class DateRange(Schema):
    from_: date = Field(alias="from")
    to: date


class AppliedFilters(Schema):
    sources: list[Source] | None = Field(description="Kanal yang disaring, null = semua")
    types: list[OrderType] | None = Field(description="Jenis pesanan yang disaring, null = semua")


class Report(Schema):
    range: Range
    filters: AppliedFilters


class CodeLabel(Schema):
    code: str
    label: str


class ErrorBody(Schema):
    code: str = Field(examples=["INVALID_RANGE"])
    message: str = Field(examples=["Tanggal `from` harus sebelum atau sama dengan tanggal `to`"])
    details: object | None = None


class ErrorResponse(Schema):
    error: ErrorBody


class Health(Schema):
    status: Literal["ok", "degraded"]
    db: bool


# ---------------------------------------------------------------- ringkasan


class MenuInfo(Schema):
    menu_id: str
    name: str
    category: str
    price: int
    active: bool


class CategoryInfo(Schema):
    name: str
    sort_order: int
    menu_count: int


class TableInfo(Schema):
    table_code: str
    seats: int
    active: bool


class Definition(Schema):
    term: str
    meaning: str


class Meta(Schema):
    data_range: DateRange | None = Field(
        description="Tanggal pertama & terakhir yang punya transaksi"
    )
    default_range: Range = Field(description="Rentang yang dipakai kalau `from`/`to` kosong")
    sources: list[CodeLabel]
    types: list[CodeLabel]
    payment_methods: list[CodeLabel]
    weekdays: list[CodeLabel]
    open_hours: list[int]
    categories: list[CategoryInfo]
    menus: list[MenuInfo]
    tables: list[TableInfo]
    definitions: list[Definition]
    generated_at: datetime


class DayTotals(Schema):
    revenue: int
    transactions: int
    avg_transaction: int
    items_sold: int
    cancelled_orders: int
    avg_lead_minutes: float | None = Field(description="Rata-rata menit dari antre sampai siap")


class TodayHour(Schema):
    hour: int
    label: str
    transactions: int
    revenue: int
    last_week_transactions: int


class QueueStatus(Schema):
    waiting_payment: int = Field(description="Pesanan QR yang belum dibayar")
    waiting: int = Field(description="Sudah antre, belum dimasak")
    processing: int
    ready: int = Field(description="Siap, belum diserahkan")
    completed: int
    cancelled: int


class MenuMini(Schema):
    menu_id: str
    menu_name: str
    quantity: int
    revenue: int


class Today(Schema):
    date: date
    weekday: int
    weekday_label: str
    is_today: bool = Field(description="True kalau `date` = hari ini (WIB)")
    compare_date: date = Field(description="Hari yang sama minggu lalu")
    totals: DayTotals
    last_week: DayTotals
    revenue_change: Pct
    transactions_change: Pct
    hourly: list[TodayHour]
    queue: QueueStatus
    top_menus: list[MenuMini]
    last_order_at: datetime | None


class Kpi(Schema):
    key: str = Field(examples=["revenue"])
    label: str = Field(examples=["Omzet"])
    value: int | float | None
    previous: int | float | None
    change: Pct = Field(description="Persen perubahan vs periode sebelumnya")
    unit: Literal["rupiah", "count", "percent", "minutes", "days"]
    better: Literal["up", "down"] = Field(description="Arah yang dianggap baik")
    status: Literal["good", "bad", "neutral"] = Field(
        description="Siap dipakai untuk warna: hijau/merah/abu"
    )
    sparkline: list[int | float | None] | None = Field(description="Nilai harian di periode ini")


class Overview(Report):
    previous_range: Range
    kpis: list[Kpi]


class Insight(Schema):
    id: str = Field(examples=["busiest_weekday"])
    type: Literal["positive", "warning", "info"]
    category: Literal["penjualan", "menu", "waktu", "operasional", "kanal", "pembayaran"]
    title: str
    message: str
    value: float | None = None
    unit: str | None = None


class Insights(Report):
    items: list[Insight]


# ---------------------------------------------------------------- tren


class TrendPoint(Schema):
    period: date = Field(description="Awal periode (hari / Senin / tanggal 1)")
    label: str = Field(examples=["5 Okt"])
    partial: bool = Field(description="Periode terpotong rentang filter")
    transactions: int
    revenue: int
    avg_transaction: int
    items_sold: int
    cancelled_orders: int
    moving_avg_revenue: float | None = Field(
        description="Rata-rata omzet 7 hari terakhir (hanya granularity=day)"
    )


class Trend(Report):
    granularity: Literal["day", "week", "month"]
    points: list[TrendPoint]


class ForecastPoint(Schema):
    date: date
    label: str
    weekday: int
    weekday_label: str
    revenue: int
    revenue_low: int
    revenue_high: int
    transactions: int


class ForecastTotal(Schema):
    revenue: int
    revenue_low: int
    revenue_high: int
    transactions: int


class Forecast(Schema):
    basis: DateRange = Field(description="Data historis yang dipakai")
    filters: AppliedFilters
    method: str
    weekly_growth: float = Field(description="Pertumbuhan omzet per minggu (persen) yang dipakai")
    points: list[ForecastPoint]
    total: ForecastTotal


# ---------------------------------------------------------------- menu


class MenuPerformance(Schema):
    rank: int
    menu_id: str
    menu_name: str
    category: str
    price: int
    active: bool
    quantity: int = Field(description="Porsi terjual")
    revenue: int
    revenue_share: Pct
    quantity_share: Pct
    order_share: Pct = Field(description="Persen transaksi yang memuat menu ini")
    avg_per_day: float = Field(description="Porsi per hari buka")
    previous_quantity: int
    previous_revenue: int
    quantity_change: Pct
    revenue_change: Pct


class CategorySales(Schema):
    category: str
    quantity: int
    revenue: int
    revenue_share: Pct


class MenuTotals(Schema):
    quantity: int
    revenue: int
    transactions: int


class MenuReport(Report):
    sort: Literal["revenue", "quantity", "growth"]
    totals: MenuTotals
    items: list[MenuPerformance]
    by_category: list[CategorySales]


class PairMenu(Schema):
    menu_id: str
    menu_name: str
    category: str
    transactions: int


class MenuPair(Schema):
    menu_a: PairMenu
    menu_b: PairMenu
    transactions: int = Field(description="Transaksi yang memuat keduanya")
    support: float = Field(description="Persen semua transaksi yang memuat keduanya")
    confidence_a_to_b: float = Field(description="Persen transaksi A yang juga memuat B")
    confidence_b_to_a: float
    lift: float = Field(description=">1 = lebih sering dibeli bersama daripada kebetulan")
    message: str


class MenuPairs(Report):
    total_transactions: int
    min_support: float
    sort: Literal["lift", "count"]
    items: list[MenuPair]


class DayQuantity(Schema):
    date: date
    label: str
    quantity: int
    revenue: int


class HourQuantity(Schema):
    hour: int
    label: str
    quantity: int


class WeekdayQuantity(Schema):
    weekday: int
    label: str
    quantity: int


class GroupQuantity(Schema):
    code: str
    label: str
    quantity: int
    share: Pct


class MenuDetail(Report):
    menu: MenuPerformance
    daily: list[DayQuantity]
    by_hour: list[HourQuantity]
    by_weekday: list[WeekdayQuantity]
    by_source: list[GroupQuantity]
    pairs: list[MenuPair]


Quadrant = Literal["star", "plowhorse", "puzzle", "dog"]


class QuadrantInfo(Schema):
    code: Quadrant
    label: str
    description: str


class MatrixCategory(Schema):
    category: str
    menu_count: int
    popularity_threshold: float = Field(description="Batas persen porsi dalam kategori")
    unit_revenue_threshold: int = Field(description="Rata-rata omzet per porsi di kategori")


class MatrixItem(Schema):
    menu_id: str
    menu_name: str
    category: str
    quantity: int
    revenue: int
    popularity_share: float = Field(description="Persen porsi menu ini di kategorinya")
    unit_revenue: int = Field(description="Omzet per porsi")
    quadrant: Quadrant
    quadrant_label: str
    recommendation: str


class MenuMatrix(Report):
    method: str
    quadrants: list[QuadrantInfo]
    categories: list[MatrixCategory]
    items: list[MatrixItem]


# ---------------------------------------------------------------- keranjang


class CategoryAttach(Schema):
    category: str
    transactions: int
    attach_rate: Pct = Field(description="Persen transaksi yang memuat kategori ini")
    avg_quantity: float = Field(description="Porsi per transaksi (semua transaksi)")
    avg_quantity_when_present: float | None


class Bucket(Schema):
    label: str
    min: int
    max: int | None
    transactions: int
    share: Pct


class Basket(Report):
    transactions: int
    avg_items: float | None = Field(description="Porsi per transaksi")
    avg_lines: float | None = Field(description="Jenis menu berbeda per transaksi")
    avg_transaction: int
    median_transaction: int
    p90_transaction: int
    single_category_share: Pct = Field(description="Persen transaksi yang hanya 1 kategori")
    by_category: list[CategoryAttach]
    value_distribution: list[Bucket]
    size_distribution: list[Bucket]


# ---------------------------------------------------------------- waktu


class HourStat(Schema):
    hour: int
    label: str
    transactions: int
    revenue: int
    share: Pct
    avg_per_day: float


class WeekdayStat(Schema):
    weekday: int
    label: str
    active_days: int
    transactions: int
    revenue: int
    avg_transactions_per_day: float | None
    avg_revenue_per_day: int | None


class HeatCell(Schema):
    weekday: int
    hour: int
    transactions: int
    avg_per_day: float | None


class PeakHours(Report):
    active_days: int
    by_hour: list[HourStat]
    by_weekday: list[WeekdayStat]
    heatmap: list[HeatCell]
    busiest_hour: HourStat | None
    busiest_weekday: WeekdayStat | None


# ---------------------------------------------------------------- kanal & pelanggan


class ChannelStat(Schema):
    code: str
    label: str
    transactions: int
    revenue: int
    share: Pct
    revenue_share: Pct
    avg_transaction: int | None


class ChannelCell(Schema):
    source: Source
    source_label: str
    type: OrderType
    type_label: str
    transactions: int
    revenue: int
    share: Pct
    avg_transaction: int | None


class ChannelShare(Schema):
    code: str
    label: str
    transactions: int
    share: Pct


class WeeklyChannels(Schema):
    week_start: date
    label: str
    transactions: int
    sources: list[ChannelShare]


class Channels(Report):
    by_source: list[ChannelStat]
    by_type: list[ChannelStat]
    matrix: list[ChannelCell]
    weekly: list[WeeklyChannels]


class CustomerTotals(Schema):
    customers: int
    new_customers: int = Field(description="Transaksi pertamanya jatuh di rentang ini")
    returning_customers: int = Field(description="Sudah pernah bertransaksi sebelum rentang ini")
    repeat_customers: int = Field(description="Bertransaksi >= 2 kali di rentang ini")
    repeat_rate: Pct
    identified_transactions: int
    coverage: Pct = Field(description="Persen transaksi yang pembelinya bisa dikenali")


class CustomerKind(Schema):
    kind: Literal["whatsapp", "qr_device"]
    label: str
    customers: int
    transactions: int


class TopCustomer(Schema):
    customer_key: str = Field(description="Nomor WA disamarkan / ID perangkat QR singkat")
    kind: Literal["whatsapp", "qr_device"]
    kind_label: str
    name: str | None
    transactions: int
    revenue: int
    avg_transaction: int
    first_order_date: date
    last_order_date: date
    favorite_menu: str | None


class FrequencyBucket(Schema):
    label: str
    min: int
    max: int | None
    customers: int
    share: Pct


class Customers(Report):
    note: str
    totals: CustomerTotals
    by_kind: list[CustomerKind]
    frequency: list[FrequencyBucket]
    top: list[TopCustomer]


class TableStat(Schema):
    table_code: str
    seats: int
    active: bool
    transactions: int
    revenue: int
    share: Pct
    avg_transaction: int | None
    avg_per_day: float
    avg_visit_minutes: float | None = Field(description="Menit dari pesan sampai diserahkan")


class Tables(Report):
    qr_transactions: int
    qr_share: Pct = Field(description="Persen transaksi lewat QR meja")
    items: list[TableStat]


# ---------------------------------------------------------------- operasional


class StageStat(Schema):
    key: str
    label: str
    orders: int
    avg_minutes: float | None
    median_minutes: float | None
    p90_minutes: float | None


class LeadGroup(Schema):
    code: str
    label: str
    orders: int
    avg_minutes: float | None
    p90_minutes: float | None
    within_target_rate: Pct


class LeadDay(Schema):
    date: date
    label: str
    orders: int
    avg_minutes: float | None


class LeadTime(Report):
    target_minutes: int
    orders: int
    within_target_rate: Pct = Field(description="Persen pesanan siap <= target sejak antre")
    stages: list[StageStat]
    by_hour: list[LeadGroup]
    by_source: list[LeadGroup]
    by_type: list[LeadGroup]
    daily: list[LeadDay]


class ReasonStat(Schema):
    reason: str
    count: int
    share: Pct


class CancelGroup(Schema):
    code: str
    label: str
    orders: int
    cancelled: int
    rate: Pct


class Cancellations(Report):
    orders: int = Field(description="Semua pesanan yang dibuat di rentang ini")
    cancelled: int
    cancel_rate: Pct
    lost_revenue: int = Field(description="Total nilai pesanan yang batal")
    before_payment: int = Field(description="Batal sebelum masuk antrean (QR tidak dibayar)")
    after_queue: int
    by_reason: list[ReasonStat]
    by_source: list[CancelGroup]
    by_type: list[CancelGroup]
    by_hour: list[CancelGroup]
    daily: list[CancelGroup]


# ---------------------------------------------------------------- pembayaran


class MethodStat(Schema):
    method: PaymentMethod
    label: str
    transactions: int
    revenue: int
    share: Pct
    revenue_share: Pct


class AttemptStat(Schema):
    method: PaymentMethod
    label: str
    attempts: int
    paid: int
    expired: int
    failed: int
    cancelled: int
    success_rate: Pct
    avg_minutes_to_pay: float | None


class RefundStat(Schema):
    required: int
    refunded: int
    outstanding: int
    outstanding_amount: int


class Payments(Report):
    by_method: list[MethodStat]
    attempts: list[AttemptStat]
    refunds: RefundStat


class PaymentIssue(Schema):
    issue: str
    label: str
    payment_id: str | None
    order_id: str | None
    gateway_ref: str | None
    amount: int | None
    reported_amount: int | None
    occurred_at: datetime
    note: str | None


class PaymentIssues(Schema):
    count: int
    items: list[PaymentIssue]
