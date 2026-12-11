"""Klien layanan AI (`ai/`): POST /v1/intent dan POST /v1/extract-order."""

from __future__ import annotations

from typing import Any, Protocol

import httpx


class AIError(Exception):
    pass


class AI(Protocol):
    def intent(self, text: str) -> dict: ...
    def extract_order(self, text: str, menus: list[dict]) -> dict: ...


class HttpAI:
    def __init__(self, base_url: str, timeout_s: float = 15, client: httpx.Client | None = None):
        self._http = client or httpx.Client(base_url=base_url.rstrip("/"), timeout=timeout_s)

    def _post(self, path: str, body: dict) -> Any:
        try:
            res = self._http.post(path, json=body)
            res.raise_for_status()
            return res.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise AIError(f"{path}: {exc}") from exc

    def intent(self, text: str) -> dict:
        return self._post("/v1/intent", {"text": text[:1000]})

    def extract_order(self, text: str, menus: list[dict]) -> dict:
        catalog = [{"id": m["id"], "name": m["name"], "category": m["category"]} for m in menus]
        return self._post("/v1/extract-order", {"text": text[:1000], "menus": catalog})
