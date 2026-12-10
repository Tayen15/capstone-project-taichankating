"""Helper angka kecil: persen, perubahan, kuantil. Semua aman terhadap pembagi 0."""

from collections.abc import Iterable, Sequence

from .filters import Filters
from .schemas import AppliedFilters, Range


def pct(part: float, whole: float, digits: int = 1) -> float | None:
    return round(part / whole * 100, digits) if whole else None


def change(current: float | None, previous: float | None) -> float | None:
    """Persen perubahan; None kalau periode sebelumnya 0 / kosong."""
    if current is None or not previous:
        return None
    return round((current - previous) / previous * 100, 1)


def r1(value: float | None) -> float | None:
    return None if value is None else round(float(value), 1)


def div(a: float, b: float) -> float | None:
    return a / b if b else None


def mean(values: Iterable[float | None]) -> float | None:
    data = [float(v) for v in values if v is not None]
    return sum(data) / len(data) if data else None


def quantile(values: Sequence[float | None], q: float) -> float | None:
    data = sorted(float(v) for v in values if v is not None)
    if not data:
        return None
    pos = (len(data) - 1) * q
    lo = int(pos)
    hi = min(lo + 1, len(data) - 1)
    return data[lo] + (data[hi] - data[lo]) * (pos - lo)


def header(f: Filters) -> dict:
    """Field `range` & `filters` untuk setiap laporan."""
    return {
        "range": Range(from_=f.period.start, to=f.period.end, days=f.period.days),
        "filters": AppliedFilters(
            sources=list(f.sources) if f.sources else None,  # type: ignore[arg-type]
            types=list(f.types) if f.types else None,  # type: ignore[arg-type]
        ),
    }
