"""Operasional dapur (waktu tunggu) dan pembatalan pesanan."""

from collections.abc import Callable

from ..db import Database, Row
from ..filters import Filters
from ..labels import OPEN_HOURS, ORDER_TYPES, SOURCES, date_label, hour_label
from ..schemas import (
    CancelGroup,
    Cancellations,
    LeadDay,
    LeadGroup,
    LeadTime,
    ReasonStat,
    StageStat,
)
from ..sql import ORDER_FILTER
from ..stats import header, mean, pct, quantile, r1

STAGES = [
    ("awaitingPayment", "Menunggu bayar (QR meja)", "await_pay"),
    ("waitToCook", "Antre sampai mulai dimasak", "wait_cook"),
    ("cooking", "Dimasak sampai siap", "cook"),
    ("pickup", "Siap sampai diserahkan", "pickup"),
    ("queueToReady", "Total tunggu: antre sampai siap", "total"),
]


def lead_time(db: Database, f: Filters, target: int) -> LeadTime:
    rows = db.fetch(
        f"""SELECT o.business_date, o.order_source, o.order_type,
                   extract(hour FROM o.created_at AT TIME ZONE 'Asia/Jakarta')::int AS hour,
                   CASE WHEN o.order_source = 'qr_table'
                        THEN extract(epoch FROM o.queued_at - o.created_at) / 60 END AS await_pay,
                   extract(epoch FROM o.processing_at - o.queued_at) / 60 AS wait_cook,
                   extract(epoch FROM o.ready_at - o.processing_at) / 60 AS cook,
                   extract(epoch FROM o.completed_at - o.ready_at) / 60 AS pickup,
                   extract(epoch FROM o.ready_at - o.queued_at) / 60 AS total
            FROM orders o
            WHERE o.cancelled_at IS NULL AND o.queued_at IS NOT NULL AND {ORDER_FILTER}""",
        f.params(),
    )
    for r in rows:
        for k in ("await_pay", "wait_cook", "cook", "pickup", "total"):
            r[k] = None if r[k] is None else float(r[k])
    done = [r for r in rows if r["total"] is not None]

    def within(sel: list[Row]) -> float | None:
        return pct(sum(1 for r in sel if r["total"] <= target), len(sel))

    def group(sel: list[Row], code: str, label: str) -> LeadGroup:
        totals = [r["total"] for r in sel]
        return LeadGroup(
            code=code,
            label=label,
            orders=len(sel),
            avg_minutes=r1(mean(totals)),
            p90_minutes=r1(quantile(totals, 0.9)),
            within_target_rate=within(sel),
        )

    def by(key: str, items: list[tuple], label_fn: Callable = str) -> list[LeadGroup]:
        return [
            group(
                [r for r in done if r[key] == code],
                str(code),
                label_fn(code) if label is None else label,
            )
            for code, label in items
        ]

    stages = []
    for key, label, col in STAGES:
        values = [r[col] for r in rows if r[col] is not None]
        stages.append(
            StageStat(
                key=key,
                label=label,
                orders=len(values),
                avg_minutes=r1(mean(values)),
                median_minutes=r1(quantile(values, 0.5)),
                p90_minutes=r1(quantile(values, 0.9)),
            )
        )

    hours = sorted(set(OPEN_HOURS) | {r["hour"] for r in done})
    daily = []
    for d in f.period.dates():
        sel = [r["total"] for r in done if r["business_date"] == d]
        daily.append(
            LeadDay(date=d, label=date_label(d), orders=len(sel), avg_minutes=r1(mean(sel)))
        )

    return LeadTime(
        **header(f),
        target_minutes=target,
        orders=len(done),
        within_target_rate=within(done),
        stages=stages,
        by_hour=by("hour", [(h, None) for h in hours], hour_label),
        by_source=by("order_source", list(SOURCES.items())),
        by_type=by("order_type", list(ORDER_TYPES.items())),
        daily=daily,
    )


# ---------------------------------------------------------------- /operations/cancellations


def cancellations(db: Database, f: Filters) -> Cancellations:
    rows = db.fetch(
        f"""SELECT o.business_date, o.order_source, o.order_type, o.total_amount,
                   extract(hour FROM o.created_at AT TIME ZONE 'Asia/Jakarta')::int AS hour,
                   o.cancelled_at IS NOT NULL AS cancelled,
                   o.cancelled_at IS NOT NULL AND o.queued_at IS NULL AS before_payment,
                   coalesce(nullif(trim(o.cancel_reason), ''), 'Tanpa alasan') AS reason
            FROM orders o WHERE {ORDER_FILTER}""",
        f.params(),
    )
    cancelled = [r for r in rows if r["cancelled"]]

    def group(key: str, code: object, label: str) -> CancelGroup:
        sel = [r for r in rows if r[key] == code]
        c = sum(1 for r in sel if r["cancelled"])
        return CancelGroup(
            code=str(code), label=label, orders=len(sel), cancelled=c, rate=pct(c, len(sel))
        )

    reasons: dict[str, int] = {}
    for r in cancelled:
        reasons[r["reason"]] = reasons.get(r["reason"], 0) + 1

    hours = sorted(set(OPEN_HOURS) | {r["hour"] for r in rows})
    return Cancellations(
        **header(f),
        orders=len(rows),
        cancelled=len(cancelled),
        cancel_rate=pct(len(cancelled), len(rows)),
        lost_revenue=sum(r["total_amount"] for r in cancelled),
        before_payment=sum(1 for r in cancelled if r["before_payment"]),
        after_queue=sum(1 for r in cancelled if not r["before_payment"]),
        by_reason=[
            ReasonStat(reason=k, count=v, share=pct(v, len(cancelled)))
            for k, v in sorted(reasons.items(), key=lambda kv: (-kv[1], kv[0]))
        ],
        by_source=[group("order_source", c, label) for c, label in SOURCES.items()],
        by_type=[group("order_type", c, label) for c, label in ORDER_TYPES.items()],
        by_hour=[group("hour", h, hour_label(h)) for h in hours],
        daily=[group("business_date", d, date_label(d)) for d in f.period.dates()],
    )
