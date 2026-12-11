"""Akses database: pool koneksi psycopg, selalu read-only.

Layanan ini hanya membaca. Setiap koneksi di-set `read_only`, jadi query yang tidak
sengaja menulis akan ditolak Postgres, bukan diam-diam mengubah data kasir.
"""

import os
from typing import Any

from psycopg import Connection
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

Row = dict[str, Any]


def _configure(conn: Connection) -> None:
    conn.autocommit = True
    conn.execute("SET statement_timeout = '15s'")
    conn.autocommit = False
    conn.read_only = True


class Database:
    def __init__(self, url: str, *, max_size: int | None = None, prepare: bool | None = None):
        if prepare is None:
            prepare = os.getenv("DB_PREPARE", "true") != "false"
        kwargs: dict[str, Any] = {"row_factory": dict_row}
        if not prepare:
            # Pooler mode transaction (Neon/Supabase) tidak mendukung prepared statement.
            kwargs["prepare_threshold"] = None
        self.pool = ConnectionPool(
            url,
            min_size=1,
            max_size=max_size or int(os.getenv("DB_POOL_MAX", "5")),
            kwargs=kwargs,
            configure=_configure,
            open=False,
        )

    def open(self) -> None:
        self.pool.open(wait=True, timeout=10)

    def close(self) -> None:
        self.pool.close()

    def fetch(self, query: str, params: dict[str, Any] | None = None) -> list[Row]:
        with self.pool.connection() as conn:
            return conn.execute(query, params).fetchall()  # type: ignore[return-value]

    def fetch_one(self, query: str, params: dict[str, Any] | None = None) -> Row:
        rows = self.fetch(query, params)
        return rows[0] if rows else {}

    def ping(self) -> bool:
        try:
            self.fetch("SELECT 1 AS ok")
            return True
        except Exception:
            return False
