"""Tren omzet (harian/mingguan/bulanan) dan perkiraan omzet beberapa hari ke depan."""

import statistics
from datetime import date, timedelta

from ..db import Database
from ..filters import Filters, Period
from ..labels import WEEKDAYS, date_label, month_label
from ..schemas import DateRange, Forecast, ForecastPoint, ForecastTotal, Trend, TrendPoint
from ..stats import header
from .summary import daily_stats


def _bucket_start(d: date, granularity: str) -> date:
    if granularity == "week":
        return d - timedelta(days=d.isoweekday() - 1)
    if granularity == "month":
        return d.replace(day=1)
    return d


def _bucket_end(start: date, granularity: str) -> date:
    if granularity == "week":
        return start + timedelta(days=6)
    if granularity == "month":
        nxt = (start.replace(day=28) + timedelta(days=4)).replace(day=1)
        return nxt - timedelta(days=1)
    return start


def _label(start: date, granularity: str) -> str:
    if granularity == "week":
        return f"Mgg {date_label(start)}"
    if granularity == "month":
        return month_label(start)
    return date_label(start)


def trend(db: Database, f: Filters, granularity: str) -> Trend:
    rows = daily_stats(db, f)
    buckets: dict[date, dict] = {}
    for r in rows:
        key = _bucket_start(r["day"], granularity)
        b = buckets.setdefault(key, {"transactions": 0, "revenue": 0, "items": 0, "cancelled": 0})
        b["transactions"] += r["transactions"]
        b["revenue"] += r["revenue"]
        b["items"] += r["items"]
        b["cancelled"] += r["cancelled"]

    revenues = [r["revenue"] for r in rows]
    points = []
    for i, (start, b) in enumerate(sorted(buckets.items())):
        ma = None
        if granularity == "day" and i >= 6:
            ma = round(sum(revenues[i - 6 : i + 1]) / 7, 1)
        points.append(
            TrendPoint(
                period=start,
                label=_label(start, granularity),
                partial=start < f.period.start or _bucket_end(start, granularity) > f.period.end,
                transactions=b["transactions"],
                revenue=int(b["revenue"]),
                avg_transaction=round(b["revenue"] / b["transactions"]) if b["transactions"] else 0,
                items_sold=b["items"],
                cancelled_orders=b["cancelled"],
                moving_avg_revenue=ma,
            )
        )
    return Trend(**header(f), granularity=granularity, points=points)


# ---------------------------------------------------------------- /forecast

HISTORY_WEEKS = 8
MAX_WEEKLY_GROWTH = 0.10
Z80 = 1.2816  # interval 80%

FORECAST_METHOD = (
    "Rata-rata per hari dalam seminggu dari 8 minggu terakhir (hanya hari buka), dikali "
    "pertumbuhan mingguan dari garis tren omzet mingguan (dibatasi ±10%/minggu). "
    "Rentang bawah–atas = ±1,28 simpangan baku hari yang sama (perkiraan 80%)."
)


def _weekly_growth(weekly: list[float]) -> float:
    """Kemiringan regresi linear omzet mingguan ÷ rata-rata, dibatasi ±10%."""
    n = len(weekly)
    if n < 3 or not any(weekly):
        return 0.0
    xs = range(n)
    mx, my = (n - 1) / 2, sum(weekly) / n
    sxx = sum((x - mx) ** 2 for x in xs)
    slope = sum((x - mx) * (y - my) for x, y in zip(xs, weekly, strict=True)) / sxx
    growth = slope / my if my else 0.0
    return max(-MAX_WEEKLY_GROWTH, min(MAX_WEEKLY_GROWTH, growth))


def forecast(db: Database, f: Filters, days: int) -> Forecast:
    end = f.period.end
    start = end - timedelta(days=HISTORY_WEEKS * 7 - 1)
    hist_f = f.with_period(Period(start, end))
    rows = daily_stats(db, hist_f)

    weekly = [sum(r["revenue"] for r in rows[i : i + 7]) for i in range(0, len(rows), 7)]
    growth = _weekly_growth(weekly)

    open_rows = [r for r in rows if r["transactions"] > 0]
    by_wd: dict[int, list[dict]] = {}
    for r in open_rows:
        by_wd.setdefault(r["day"].isoweekday(), []).append(r)
    overall_rev = [r["revenue"] for r in open_rows]
    overall_trx = [r["transactions"] for r in open_rows]

    def stats(values: list[float], fallback: list[float]) -> tuple[float, float]:
        data = values if values else fallback
        if not data:
            return 0.0, 0.0
        sd = statistics.stdev(data) if len(data) >= 2 else 0.0
        return statistics.fmean(data), sd

    midpoint = start + (end - start) / 2
    points = []
    for i in range(1, days + 1):
        d = end + timedelta(days=i)
        wd = d.isoweekday()
        group = by_wd.get(wd, [])
        rev_mean, rev_sd = stats([r["revenue"] for r in group], overall_rev)
        trx_mean, _ = stats([r["transactions"] for r in group], overall_trx)
        factor = (1 + growth) ** ((d - midpoint).days / 7)
        rev = rev_mean * factor
        spread = Z80 * rev_sd * factor
        points.append(
            ForecastPoint(
                date=d,
                label=date_label(d),
                weekday=wd,
                weekday_label=WEEKDAYS[wd],
                revenue=round(rev),
                revenue_low=max(0, round(rev - spread)),
                revenue_high=round(rev + spread),
                transactions=round(trx_mean * factor),
            )
        )
    return Forecast(
        basis=DateRange(from_=start, to=end),
        filters=header(f)["filters"],
        method=FORECAST_METHOD,
        weekly_growth=round(growth * 100, 1),
        points=points,
        total=ForecastTotal(
            revenue=sum(p.revenue for p in points),
            revenue_low=sum(p.revenue_low for p in points),
            revenue_high=sum(p.revenue_high for p in points),
            transactions=sum(p.transactions for p in points),
        ),
    )
