"""Metode bayar, keberhasilan payment gateway, refund, dan masalah pembayaran terbuka."""

from ..db import Database
from ..filters import Filters
from ..labels import PAYMENT_ISSUES, PAYMENT_METHODS
from ..schemas import (
    AttemptStat,
    MethodStat,
    PaymentIssue,
    PaymentIssues,
    Payments,
    RefundStat,
)
from ..sql import ORDER_FILTER, TRX_CTE
from ..stats import header, pct, r1


def payments(db: Database, f: Filters) -> Payments:
    rows = db.fetch(
        f"""WITH {TRX_CTE}
            SELECT method, count(*)::int AS n, sum(amount)::bigint AS revenue
            FROM trx GROUP BY 1""",
        f.params(),
    )
    attempts = db.fetch(
        f"""SELECT p.method,
                   count(*)::int AS attempts,
                   count(*) FILTER (WHERE p.paid_at IS NOT NULL)::int AS paid,
                   count(*) FILTER (WHERE p.expired_at IS NOT NULL)::int AS expired,
                   count(*) FILTER (WHERE p.failed_at IS NOT NULL)::int AS failed,
                   count(*) FILTER (WHERE p.cancelled_at IS NOT NULL)::int AS cancelled,
                   avg(extract(epoch FROM p.paid_at - p.created_at) / 60)
                       FILTER (WHERE p.paid_at IS NOT NULL)::float AS minutes_to_pay,
                   count(*) FILTER (WHERE p.refund_required_at IS NOT NULL)::int AS refund_required,
                   count(*) FILTER (WHERE p.refunded_at IS NOT NULL)::int AS refunded,
                   coalesce(sum(p.amount) FILTER (WHERE p.refund_required_at IS NOT NULL
                                                  AND p.refunded_at IS NULL), 0)::bigint
                       AS outstanding_amount
            FROM payments p JOIN orders o ON o.order_id = p.order_id
            WHERE {ORDER_FILTER}
            GROUP BY 1""",
        f.params(),
    )
    total_n = sum(r["n"] for r in rows)
    total_rev = sum(r["revenue"] for r in rows)
    by_m = {r["method"]: r for r in rows}
    att = {r["method"]: r for r in attempts}
    empty = {"n": 0, "revenue": 0}

    by_method = [
        MethodStat(
            method=m,  # type: ignore[arg-type]
            label=label,
            transactions=by_m.get(m, empty)["n"],
            revenue=int(by_m.get(m, empty)["revenue"]),
            share=pct(by_m.get(m, empty)["n"], total_n),
            revenue_share=pct(by_m.get(m, empty)["revenue"], total_rev),
        )
        for m, label in PAYMENT_METHODS.items()
    ]
    attempt_stats = []
    for m, label in PAYMENT_METHODS.items():
        a = att.get(m)
        if not a:
            attempt_stats.append(
                AttemptStat(
                    method=m,
                    label=label,
                    attempts=0,
                    paid=0,
                    expired=0,
                    failed=0,  # type: ignore[arg-type]
                    cancelled=0,
                    success_rate=None,
                    avg_minutes_to_pay=None,
                )
            )
            continue
        attempt_stats.append(
            AttemptStat(
                method=m,  # type: ignore[arg-type]
                label=label,
                attempts=a["attempts"],
                paid=a["paid"],
                expired=a["expired"],
                failed=a["failed"],
                cancelled=a["cancelled"],
                success_rate=pct(a["paid"], a["attempts"]),
                avg_minutes_to_pay=r1(a["minutes_to_pay"]),
            )
        )
    required = sum(a["refund_required"] for a in attempts)
    refunded = sum(a["refunded"] for a in attempts)
    return Payments(
        **header(f),
        by_method=by_method,
        attempts=attempt_stats,
        refunds=RefundStat(
            required=required,
            refunded=refunded,
            outstanding=required - refunded,
            outstanding_amount=int(sum(a["outstanding_amount"] for a in attempts)),
        ),
    )


def payment_issues(db: Database, limit: int) -> PaymentIssues:
    count = db.fetch_one("SELECT count(*)::int AS n FROM v_payment_issues")["n"]
    rows = db.fetch(
        """SELECT issue, payment_id::text, order_id::text, gateway_ref, amount, reported_amount,
                  occurred_at, note
           FROM v_payment_issues ORDER BY occurred_at DESC LIMIT %(limit)s""",
        {"limit": limit},
    )
    return PaymentIssues(
        count=count,
        items=[PaymentIssue(**r, label=PAYMENT_ISSUES.get(r["issue"], r["issue"])) for r in rows],
    )
