"""Layanan analytics Taichan Kating (FastAPI, read-only).

Membaca database hasil `taichan_kating_full.sql` untuk dasbor penjual.
Jalankan dari ds/api: uvicorn app.main:app --env-file ../.env --reload --port 8001
Docs interaktif: http://localhost:8001/docs (Swagger) dan /redoc
"""

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .auth import AuthSettings
from .db import Database
from .errors import install_error_handlers
from .routes import router, system

VERSION = "1.0.0"

DESCRIPTION = """
API analytics untuk dasbor penjual Taichan Kating. **Hanya membaca** database
(`taichan_kating`), tidak pernah mengubah data kasir.

**Filter umum** (hampir semua endpoint): `from`, `to` (tanggal bisnis WIB, `YYYY-MM-DD`),
`source` dan `type` (boleh diulang). Kalau `from`/`to` kosong: 30 hari terakhir yang punya data.

**Definisi angka**: transaksi = pesanan tidak batal yang punya pembayaran lunas dan tidak
di-refund. Omzet = jumlah nominal pembayaran transaksi. Sama dengan view `v_daily_sales`.

**Format**: JSON camelCase, uang integer rupiah, persen 0–100 (1 desimal), setiap kode disertai
label Bahasa Indonesia. Error: `{ "error": { "code", "message", "details"? } }`.

**Login**: semua endpoint `/v1/analytics/*` butuh `Authorization: Bearer <token>` dari
`POST /v1/auth/login` di API utama (role owner). `/health` dan `/docs` publik.

Panduan lengkap: `ds/api/README.md`.
"""

TAGS = [
    {"name": "Ringkasan", "description": "Kartu KPI, kondisi hari ini, insight otomatis"},
    {"name": "Tren", "description": "Tren omzet dan perkiraan"},
    {"name": "Menu", "description": "Menu terlaris, matriks menu, pasangan menu, keranjang"},
    {"name": "Waktu", "description": "Jam dan hari ramai"},
    {"name": "Kanal & Pelanggan", "description": "Kasir, WhatsApp, QR meja, pelanggan"},
    {"name": "Operasional", "description": "Waktu tunggu dapur dan pembatalan"},
    {"name": "Pembayaran", "description": "Metode bayar, gateway, refund"},
    {"name": "Ekspor", "description": "Unduh CSV"},
    {"name": "Sistem", "description": "Healthcheck"},
]


def _database_url() -> str:
    url = os.getenv("ANALYTICS_DATABASE_URL") or os.getenv("DATABASE_URL")
    if not url:
        raise RuntimeError("DATABASE_URL wajib diisi di ds/.env (lihat ds/.env.example)")
    return url


def create_app(db: Database | None = None, auth: AuthSettings | None = None) -> FastAPI:
    settings = auth or AuthSettings.from_env()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        owned = db is None
        if owned:
            settings.validate()
        app.state.db = db or Database(_database_url())
        if owned:
            app.state.db.open()
        yield
        if owned:
            app.state.db.close()

    app = FastAPI(
        title="Taichan Kating Analytics",
        version=VERSION,
        description=DESCRIPTION,
        openapi_tags=TAGS,
        lifespan=lifespan,
    )
    origins = [
        o.strip()
        for o in os.getenv("CORS_ORIGINS", "http://localhost:4321,http://localhost:5173").split(",")
        if o.strip()
    ]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_methods=["GET", "OPTIONS"],
        allow_headers=["*"],
        expose_headers=["Content-Disposition"],
    )
    app.state.auth = settings
    install_error_handlers(app)
    app.include_router(system)
    app.include_router(router)
    return app


app = create_app()
