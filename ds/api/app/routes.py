"""Daftar endpoint. Logika ada di `services/`; file ini hanya parameter + dokumentasi OpenAPI."""

from datetime import date
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Path, Query, Request
from fastapi.responses import JSONResponse, Response

from .auth import require_staff
from .db import Database
from .filters import Filters, get_db, get_filters
from .schemas import (
    Basket,
    Cancellations,
    Channels,
    Customers,
    ErrorResponse,
    Forecast,
    Health,
    Insights,
    LeadTime,
    MenuDetail,
    MenuMatrix,
    MenuPairs,
    MenuReport,
    Meta,
    Overview,
    PaymentIssues,
    Payments,
    PeakHours,
    Tables,
    Today,
    Trend,
)
from .services import (
    basket,
    channels,
    export,
    insights,
    menus,
    operations,
    payments,
    summary,
    trend,
)

Db = Annotated[Database, Depends(get_db)]
F = Annotated[Filters, Depends(get_filters)]

ERRORS: dict[int | str, dict] = {
    401: {
        "model": ErrorResponse,
        "description": "`UNAUTHORIZED` — belum login / token tidak berlaku",
    },
    403: {"model": ErrorResponse, "description": "`FORBIDDEN` — bukan owner"},
    422: {"model": ErrorResponse, "description": "`VALIDATION`, `INVALID_RANGE`, `RANGE_TOO_LONG`"},
    503: {"model": ErrorResponse, "description": "`DB_UNAVAILABLE`"},
}
NOT_FOUND = {404: {"model": ErrorResponse, "description": "`MENU_NOT_FOUND`"}}

system = APIRouter(tags=["Sistem"])
router = APIRouter(prefix="/v1/analytics", responses=ERRORS, dependencies=[Depends(require_staff)])


@system.get("/health", response_model=Health, operation_id="getHealth", summary="Cek API & DB")
def health(request: Request):
    ok = request.app.state.db.ping()
    body = Health(status="ok" if ok else "degraded", db=ok).model_dump(by_alias=True)
    return JSONResponse(status_code=200 if ok else 503, content=body)


# ---------------------------------------------------------------- Ringkasan


@router.get(
    "/meta",
    response_model=Meta,
    tags=["Ringkasan"],
    operation_id="getMeta",
    summary="Data pendukung filter: rentang data, menu, kanal, label",
    description="Panggil sekali saat dasbor dibuka untuk mengisi pilihan filter dan label.",
)
def get_meta(db: Db):
    return summary.meta(db)


@router.get(
    "/today",
    response_model=Today,
    tags=["Ringkasan"],
    operation_id="getToday",
    summary="Kondisi hari ini: omzet, antrean, jam ramai, dibanding minggu lalu",
    description="Cocok untuk layar yang dibuka saat warung buka (refresh tiap 30–60 detik). "
    "`date` opsional untuk melihat hari lain; default hari ini (WIB).",
)
def get_today(
    db: Db,
    day: Annotated[
        date | None, Query(alias="date", description="Tanggal bisnis, default hari ini (WIB)")
    ] = None,
):
    return summary.today(db, day)


@router.get(
    "/overview",
    response_model=Overview,
    tags=["Ringkasan"],
    operation_id="getOverview",
    summary="Kartu KPI periode + perbandingan dengan periode sebelumnya",
    description="Setiap KPI berisi nilai, nilai periode sebelumnya (panjang sama), persen "
    "perubahan, `status` (good/bad/neutral) untuk warna, dan `sparkline` harian.",
)
def get_overview(db: Db, f: F):
    return summary.overview(db, f)


@router.get(
    "/insights",
    response_model=Insights,
    tags=["Ringkasan"],
    operation_id="getInsights",
    summary="Insight otomatis dalam kalimat (peringatan, kabar baik, saran)",
    description="Dihitung dengan aturan sederhana dari endpoint lain. Urutan: warning, "
    "positive, info.",
)
def get_insights(db: Db, f: F):
    return insights.insights(db, f)


# ---------------------------------------------------------------- Tren


@router.get(
    "/trend",
    response_model=Trend,
    tags=["Tren"],
    operation_id="getTrend",
    summary="Tren omzet & transaksi per hari / minggu / bulan",
    description="Hari tanpa transaksi tetap muncul dengan nilai 0. `partial` = periode "
    "terpotong rentang filter. Harian juga berisi rata-rata bergerak 7 hari.",
)
def get_trend(
    db: Db,
    f: F,
    granularity: Annotated[Literal["day", "week", "month"], Query()] = "day",
):
    return trend.trend(db, f, granularity)


@router.get(
    "/forecast",
    response_model=Forecast,
    tags=["Tren"],
    operation_id="getForecast",
    summary="Perkiraan omzet beberapa hari setelah `to`",
    description="Memakai 8 minggu data sebelum `to`. `from` diabaikan.",
)
def get_forecast(db: Db, f: F, days: Annotated[int, Query(ge=1, le=30)] = 7):
    return trend.forecast(db, f, days)


# ---------------------------------------------------------------- Menu


@router.get(
    "/menus",
    response_model=MenuReport,
    tags=["Menu"],
    operation_id="getMenus",
    summary="Performa semua menu + per kategori",
    description="Menu aktif yang tidak terjual tetap muncul (porsi 0). `rank` selalu "
    "berdasarkan omzet; `sort` hanya mengubah urutan daftar.",
)
def get_menus(
    db: Db,
    f: F,
    sort: Annotated[Literal["revenue", "quantity", "growth"], Query()] = "revenue",
    category: Annotated[str | None, Query(description="Nama kategori, mis. `Minuman`")] = None,
):
    return menus.menu_report(db, f, sort, category)


@router.get(
    "/menus/matrix",
    response_model=MenuMatrix,
    tags=["Menu"],
    operation_id="getMenuMatrix",
    summary="Matriks menu: Andalan, Laris, Potensial, Evaluasi",
    description="Pengelompokan menu per kategori berdasarkan popularitas dan omzet per porsi, "
    "lengkap dengan saran tindakan.",
)
def get_menu_matrix(db: Db, f: F):
    return menus.menu_matrix(db, f)


@router.get(
    "/menus/pairs",
    response_model=MenuPairs,
    tags=["Menu"],
    operation_id="getMenuPairs",
    summary="Menu yang sering dibeli bersama (bahan ide paket)",
    description="`support` = persen semua transaksi yang memuat keduanya; `confidence` = persen "
    "transaksi menu A yang juga memuat B; `lift` > 1 = lebih sering bersama daripada kebetulan.",
)
def get_menu_pairs(
    db: Db,
    f: F,
    menu_id: Annotated[
        UUID | None, Query(alias="menuId", description="Hanya pasangan menu ini")
    ] = None,
    min_support: Annotated[float, Query(alias="minSupport", ge=0, le=100)] = 1.0,
    sort: Annotated[Literal["lift", "count"], Query()] = "lift",
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
):
    return menus.menu_pairs(
        db,
        f,
        menu_id=str(menu_id) if menu_id else None,
        min_support=min_support,
        sort=sort,
        limit=limit,
    )


@router.get(
    "/menus/{menu_id}",
    response_model=MenuDetail,
    tags=["Menu"],
    operation_id="getMenuDetail",
    summary="Detail satu menu: tren harian, jam & hari laku, kanal, pasangan",
    responses=NOT_FOUND,
)
def get_menu_detail(db: Db, f: F, menu_id: UUID):
    return menus.menu_detail(db, f, str(menu_id))


@router.get(
    "/basket",
    response_model=Basket,
    tags=["Menu"],
    operation_id="getBasket",
    summary="Isi keranjang: porsi per transaksi, tambahan minuman/karbo, sebaran nilai",
)
def get_basket(db: Db, f: F):
    return basket.basket(db, f)


# ---------------------------------------------------------------- Waktu


@router.get(
    "/peak-hours",
    response_model=PeakHours,
    tags=["Waktu"],
    operation_id="getPeakHours",
    summary="Jam & hari ramai, heatmap hari x jam",
    description="Rata-rata per hari dihitung dari hari buka (hari yang punya transaksi).",
)
def get_peak_hours(db: Db, f: F):
    return basket.peak_hours(db, f)


# ---------------------------------------------------------------- Kanal & pelanggan


@router.get(
    "/channels",
    response_model=Channels,
    tags=["Kanal & Pelanggan"],
    operation_id="getChannels",
    summary="Kasir vs WhatsApp vs QR meja, jenis pesanan, tren porsi mingguan",
)
def get_channels(db: Db, f: F):
    return channels.channels(db, f)


@router.get(
    "/customers",
    response_model=Customers,
    tags=["Kanal & Pelanggan"],
    operation_id="getCustomers",
    summary="Pelanggan baru vs kembali, frekuensi, pelanggan teratas",
    description="Pembeli dikenali dari nomor WhatsApp atau perangkat QR. Nomor disamarkan.",
)
def get_customers(db: Db, f: F, limit: Annotated[int, Query(ge=1, le=50)] = 10):
    return channels.customers(db, f, limit)


@router.get(
    "/tables",
    response_model=Tables,
    tags=["Kanal & Pelanggan"],
    operation_id="getTables",
    summary="Pemakaian QR per meja",
)
def get_tables(db: Db, f: F):
    return channels.tables(db, f)


# ---------------------------------------------------------------- Operasional


@router.get(
    "/operations/lead-time",
    response_model=LeadTime,
    tags=["Operasional"],
    operation_id="getLeadTime",
    summary="Waktu tunggu per tahap, per jam, per kanal; persen siap tepat waktu",
)
def get_lead_time(
    db: Db,
    f: F,
    target: Annotated[int, Query(ge=1, le=120, description="Target menit antre sampai siap")] = 15,
):
    return operations.lead_time(db, f, target)


@router.get(
    "/operations/cancellations",
    response_model=Cancellations,
    tags=["Operasional"],
    operation_id="getCancellations",
    summary="Pesanan batal: tingkat, alasan, kanal, jam, harian",
)
def get_cancellations(db: Db, f: F):
    return operations.cancellations(db, f)


# ---------------------------------------------------------------- Pembayaran


@router.get(
    "/payments",
    response_model=Payments,
    tags=["Pembayaran"],
    operation_id="getPayments",
    summary="Metode bayar, keberhasilan payment gateway, refund",
)
def get_payments(db: Db, f: F):
    return payments.payments(db, f)


@router.get(
    "/payments/issues",
    response_model=PaymentIssues,
    tags=["Pembayaran"],
    operation_id="getPaymentIssues",
    summary="Masalah pembayaran yang belum selesai (dari view v_payment_issues)",
    description="Tidak memakai filter tanggal: semua masalah yang masih terbuka.",
)
def get_payment_issues(db: Db, limit: Annotated[int, Query(ge=1, le=200)] = 50):
    return payments.payment_issues(db, limit)


# ---------------------------------------------------------------- Ekspor


@router.get(
    "/export/{report}.csv",
    tags=["Ekspor"],
    operation_id="exportCsv",
    summary="Unduh laporan CSV (Excel / Google Sheets)",
    description="`daily` rekap harian, `menus` per menu, `hourly` per jam, `transactions` daftar "
    "transaksi. Pakai `delimiter=semicolon` untuk Excel berbahasa Indonesia.",
    response_class=Response,
    responses={200: {"content": {"text/csv": {}}, "description": "File CSV (UTF-8 dengan BOM)"}},
)
def get_export(
    db: Db,
    f: F,
    report: Annotated[Literal["daily", "menus", "hourly", "transactions"], Path()],
    delimiter: Annotated[Literal["comma", "semicolon"], Query()] = "comma",
):
    body = export.export_csv(db, f, report, delimiter)
    name = f"taichan-{report}-{f.period.start}_{f.period.end}.csv"
    return Response(
        content=body,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{name}"'},
    )
