"""Filter umum semua laporan: rentang tanggal bisnis (WIB), kanal, dan jenis pesanan."""

from dataclasses import dataclass, replace
from datetime import date, datetime, timedelta
from typing import Annotated, Any
from zoneinfo import ZoneInfo

from fastapi import Query, Request

from .db import Database
from .errors import AppError
from .labels import TIMEZONE, OrderType, Source
from .sql import last_data_date

DEFAULT_DAYS = 30
MAX_DAYS = 366


def today_wib() -> date:
    return datetime.now(ZoneInfo(TIMEZONE)).date()


@dataclass(frozen=True)
class Period:
    start: date
    end: date

    @property
    def days(self) -> int:
        return (self.end - self.start).days + 1

    def previous(self) -> "Period":
        """Periode sebelumnya dengan panjang sama, tepat sebelum `start`."""
        end = self.start - timedelta(days=1)
        return Period(end - timedelta(days=self.days - 1), end)

    def dates(self) -> list[date]:
        return [self.start + timedelta(days=i) for i in range(self.days)]


@dataclass(frozen=True)
class Filters:
    period: Period
    sources: tuple[str, ...] | None = None
    types: tuple[str, ...] | None = None

    def params(self, **extra: Any) -> dict[str, Any]:
        return {
            "from": self.period.start,
            "to": self.period.end,
            "sources": list(self.sources) if self.sources else None,
            "types": list(self.types) if self.types else None,
            **extra,
        }

    def with_period(self, period: Period) -> "Filters":
        return replace(self, period=period)

    def previous(self) -> "Filters":
        return self.with_period(self.period.previous())


def get_db(request: Request) -> Database:
    return request.app.state.db


def resolve_period(db: Database, start: date | None, end: date | None) -> Period:
    if start is None and end is None:
        end = last_data_date(db) or today_wib()
    if end is None:
        assert start is not None
        end = start + timedelta(days=DEFAULT_DAYS - 1)
    if start is None:
        start = end - timedelta(days=DEFAULT_DAYS - 1)
    if start > end:
        raise AppError(
            422, "INVALID_RANGE", "Tanggal `from` harus sebelum atau sama dengan tanggal `to`"
        )
    period = Period(start, end)
    if period.days > MAX_DAYS:
        raise AppError(422, "RANGE_TOO_LONG", f"Rentang maksimal {MAX_DAYS} hari")
    return period


FromQuery = Annotated[
    date | None,
    Query(
        alias="from",
        description="Tanggal bisnis awal (WIB), YYYY-MM-DD. Kosong = 30 hari sebelum `to`.",
        examples=["2026-10-25"],
    ),
]
ToQuery = Annotated[
    date | None,
    Query(
        description="Tanggal bisnis akhir (WIB), YYYY-MM-DD. Kosong = tanggal terakhir yang punya "
        "transaksi.",
        examples=["2026-11-23"],
    ),
]
SourceQuery = Annotated[
    list[Source] | None,
    Query(
        alias="source",
        description="Saring kanal. Boleh diulang: `?source=cashier&source=whatsapp`.",
    ),
]
TypeQuery = Annotated[
    list[OrderType] | None,
    Query(alias="type", description="Saring jenis pesanan. Boleh diulang."),
]


def get_filters(
    request: Request,
    from_: FromQuery = None,
    to: ToQuery = None,
    sources: SourceQuery = None,
    types: TypeQuery = None,
) -> Filters:
    period = resolve_period(get_db(request), from_, to)
    return Filters(
        period=period,
        sources=tuple(dict.fromkeys(sources)) if sources else None,
        types=tuple(dict.fromkeys(types)) if types else None,
    )
