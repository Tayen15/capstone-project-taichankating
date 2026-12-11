"""Insight otomatis dalam kalimat Bahasa Indonesia untuk penjual.

Aturannya sederhana dan bisa dijelaskan (bukan model). Setiap aturan berdiri sendiri: kalau
datanya kurang, aturan itu dilewati. Urutan hasil: peringatan, lalu kabar baik, lalu info.
"""

from ..db import Database
from ..filters import Filters
from ..labels import number, percent, rupiah
from ..schemas import Insight, Insights
from ..stats import header
from .basket import basket, peak_hours
from .channels import channels
from .menus import menu_matrix, menu_pairs, menu_report
from .operations import cancellations, lead_time
from .payments import payment_issues
from .summary import overview

GROWTH_THRESHOLD = 5.0  # persen perubahan omzet yang dianggap berarti
MENU_CHANGE_THRESHOLD = 15.0
MENU_MIN_QTY = 10
TARGET_MINUTES = 15
CANCEL_WARNING = 5.0
LOW_ATTACH = 60.0


def _revenue(f: Filters, db: Database) -> list[Insight]:
    kpis = {k.key: k for k in overview(db, f).kpis}
    rev = kpis["revenue"]
    if rev.change is None:
        return []
    if rev.change >= GROWTH_THRESHOLD:
        return [
            Insight(
                id="revenue_up",
                type="positive",
                category="penjualan",
                title="Omzet naik",
                message=f"Omzet {rupiah(rev.value or 0)}, naik {percent(rev.change, 1)} "
                f"dibanding periode sebelumnya ({rupiah(rev.previous or 0)}).",
                value=rev.change,
                unit="percent",
            )
        ]
    if rev.change <= -GROWTH_THRESHOLD:
        return [
            Insight(
                id="revenue_down",
                type="warning",
                category="penjualan",
                title="Omzet turun",
                message=f"Omzet {rupiah(rev.value or 0)}, turun {percent(-rev.change, 1)} "
                f"dibanding periode sebelumnya ({rupiah(rev.previous or 0)}).",
                value=rev.change,
                unit="percent",
            )
        ]
    return [
        Insight(
            id="revenue_stable",
            type="info",
            category="penjualan",
            title="Omzet stabil",
            message=f"Omzet {rupiah(rev.value or 0)}, hampir sama dengan periode sebelumnya "
            f"({percent(rev.change, 1)}).",
            value=rev.change,
            unit="percent",
        )
    ]


def _time(f: Filters, db: Database) -> list[Insight]:
    ph = peak_hours(db, f)
    out = []
    days = [w for w in ph.by_weekday if w.avg_revenue_per_day is not None]
    if len(days) >= 2 and ph.busiest_weekday:
        overall = sum(w.revenue for w in days) / sum(w.active_days for w in days)
        best = ph.busiest_weekday
        above = ((best.avg_revenue_per_day or 0) - overall) / overall * 100 if overall else 0
        out.append(
            Insight(
                id="busiest_weekday",
                type="info",
                category="waktu",
                title=f"{best.label} paling ramai",
                message=f"Rata-rata omzet hari {best.label} "
                f"{rupiah(best.avg_revenue_per_day or 0)}, "
                f"{percent(above)} di atas rata-rata harian. Siapkan bahan dan tenaga lebih.",
                value=round(above, 1),
                unit="percent",
            )
        )
    if ph.busiest_hour and ph.busiest_hour.transactions:
        h = ph.busiest_hour
        out.append(
            Insight(
                id="peak_hour",
                type="info",
                category="waktu",
                title=f"Jam tersibuk {h.label}",
                message=f"Rata-rata {number(h.avg_per_day)} transaksi per hari di jam "
                f"{h.label} ({percent(h.share or 0)} dari semua transaksi).",
                value=h.avg_per_day,
                unit="transactions",
            )
        )
    return out


def _menus(f: Filters, db: Database) -> list[Insight]:
    report = menu_report(db, f, "revenue", None)
    out = []
    if report.items and report.items[0].revenue:
        top = report.items[0]
        out.append(
            Insight(
                id="top_menu",
                type="positive",
                category="menu",
                title=f"{top.menu_name} paling laku",
                message=f"{top.menu_name} menyumbang {percent(top.revenue_share or 0)} omzet "
                f"({top.quantity} porsi).",
                value=top.revenue_share,
                unit="percent",
            )
        )
    movers = [
        m for m in report.items if m.revenue_change is not None and m.quantity >= MENU_MIN_QTY
    ]
    if movers:
        up = max(movers, key=lambda m: m.revenue_change or 0)
        if (up.revenue_change or 0) >= MENU_CHANGE_THRESHOLD:
            out.append(
                Insight(
                    id="menu_rising",
                    type="positive",
                    category="menu",
                    title=f"{up.menu_name} sedang naik",
                    message=f"Omzet {up.menu_name} naik {percent(up.revenue_change or 0)} "
                    "dibanding periode sebelumnya.",
                    value=up.revenue_change,
                    unit="percent",
                )
            )
        down = min(movers, key=lambda m: m.revenue_change or 0)
        if (down.revenue_change or 0) <= -MENU_CHANGE_THRESHOLD:
            out.append(
                Insight(
                    id="menu_falling",
                    type="warning",
                    category="menu",
                    title=f"{down.menu_name} menurun",
                    message=f"Omzet {down.menu_name} turun {percent(-(down.revenue_change or 0))} "
                    "dibanding periode sebelumnya. Cek rasa, stok, atau tampilannya di menu.",
                    value=down.revenue_change,
                    unit="percent",
                )
            )
    dogs = [i.menu_name for i in menu_matrix(db, f).items if i.quadrant == "dog" and i.quantity]
    if dogs:
        out.append(
            Insight(
                id="menu_evaluate",
                type="info",
                category="menu",
                title=f"{len(dogs)} menu perlu dievaluasi",
                message="Jarang dipesan dan omzet per porsinya rendah di kategorinya: "
                + ", ".join(dogs)
                + ".",
                value=len(dogs),
                unit="menus",
            )
        )
    pairs = menu_pairs(db, f, menu_id=None, min_support=2.0, sort="lift", limit=20).items
    good = [p for p in pairs if p.lift > 1 and max(p.confidence_a_to_b, p.confidence_b_to_a) >= 30]
    if good:
        p = good[0]
        out.append(
            Insight(
                id="menu_pair",
                type="info",
                category="menu",
                title="Peluang paket",
                message=f"{p.message}. Coba tawarkan sebagai paket.",
                value=p.lift,
                unit="lift",
            )
        )
    return out


def _basket(f: Filters, db: Database) -> list[Insight]:
    b = basket(db, f)
    if not b.transactions:
        return []
    rates = [c for c in b.by_category if c.attach_rate is not None]
    if len(rates) < 2:
        return []
    main = max(rates, key=lambda c: c.attach_rate or 0)
    low = [c for c in rates if c is not main and (c.attach_rate or 0) < LOW_ATTACH]
    if not low:
        return []
    c = max(low, key=lambda c: c.attach_rate or 0)  # kategori pendamping utama yang masih rendah
    return [
        Insight(
            id="attach_low",
            type="info",
            category="menu",
            title=f"Tawarkan {c.category.lower()}",
            message=f"Baru {percent(c.attach_rate or 0)} transaksi yang menambah "
            f"{c.category.lower()}. Kasir bisa menawarkannya di setiap pesanan.",
            value=c.attach_rate,
            unit="percent",
        )
    ]


def _operations(f: Filters, db: Database) -> list[Insight]:
    out = []
    lt = lead_time(db, f, TARGET_MINUTES)
    slow = [h for h in lt.by_hour if h.orders and h.avg_minutes is not None]
    if slow:
        worst = max(slow, key=lambda h: h.avg_minutes or 0)
        if (worst.avg_minutes or 0) > TARGET_MINUTES:
            out.append(
                Insight(
                    id="slow_hour",
                    type="warning",
                    category="operasional",
                    title=f"Antrean lambat jam {worst.label}",
                    message=f"Rata-rata pesanan siap {number(worst.avg_minutes or 0)} menit "
                    f"setelah antre (target {TARGET_MINUTES} menit). Tambah tenaga atau "
                    "siapkan bahan sebelum jam ramai.",
                    value=worst.avg_minutes,
                    unit="minutes",
                )
            )
        elif lt.within_target_rate is not None:
            out.append(
                Insight(
                    id="fast_service",
                    type="positive",
                    category="operasional",
                    title="Pelayanan cepat",
                    message=f"{percent(lt.within_target_rate)} pesanan siap dalam "
                    f"{TARGET_MINUTES} menit.",
                    value=lt.within_target_rate,
                    unit="percent",
                )
            )
    c = cancellations(db, f)
    if c.cancel_rate is not None and c.cancelled:
        reason = c.by_reason[0].reason if c.by_reason else "-"
        if c.cancel_rate >= CANCEL_WARNING:
            out.append(
                Insight(
                    id="cancel_high",
                    type="warning",
                    category="operasional",
                    title="Banyak pesanan batal",
                    message=f"{percent(c.cancel_rate, 1)} pesanan batal ({c.cancelled} pesanan, "
                    f"{rupiah(c.lost_revenue)}). Alasan terbanyak: {reason}.",
                    value=c.cancel_rate,
                    unit="percent",
                )
            )
    return out


def _channels(f: Filters, db: Database) -> list[Insight]:
    cur = {s.code: s for s in channels(db, f).by_source}
    prev = {s.code: s for s in channels(db, f.previous()).by_source}
    out = []
    for code in ("whatsapp", "qr_table"):
        a, b = cur[code].share, prev[code].share
        if a is None or b is None:
            continue
        diff = a - b
        if abs(diff) >= 3:
            arah = "naik" if diff > 0 else "turun"
            out.append(
                Insight(
                    id=f"channel_{code}",
                    type="info",
                    category="kanal",
                    title=f"Pesanan {cur[code].label} {arah}",
                    message=f"Porsi transaksi lewat {cur[code].label} {arah} dari "
                    f"{percent(b)} ke {percent(a)}.",
                    value=round(diff, 1),
                    unit="points",
                )
            )
    return out


def _payments(db: Database) -> list[Insight]:
    issues = payment_issues(db, 1)
    if not issues.count:
        return []
    return [
        Insight(
            id="payment_issues",
            type="warning",
            category="pembayaran",
            title="Ada masalah pembayaran",
            message=f"{issues.count} masalah pembayaran belum selesai (refund / nominal tidak "
            "cocok). Cek menu Pembayaran.",
            value=issues.count,
            unit="issues",
        )
    ]


ORDER = {"warning": 0, "positive": 1, "info": 2}


def insights(db: Database, f: Filters) -> Insights:
    items: list[Insight] = []
    for rule in (_revenue, _menus, _basket, _time, _operations, _channels):
        items.extend(rule(f, db))
    items.extend(_payments(db))
    if not items:
        items.append(
            Insight(
                id="no_data",
                type="info",
                category="penjualan",
                title="Belum ada transaksi",
                message="Belum ada transaksi di rentang ini. Coba pilih tanggal lain.",
            )
        )
    items.sort(key=lambda i: ORDER[i.type])
    return Insights(**header(f), items=items)
