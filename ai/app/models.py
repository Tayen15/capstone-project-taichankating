"""Tempat memuat model hasil training tim Gen AI (T29).

Belum ada model, jadi registry kosong dan endpoint membalas 503 MODEL_NOT_READY.
Cara memasang model:

1. Simpan artefak di `ai/artifacts/` (atau folder di env `AI_MODEL_DIR`).
2. Buat kelas yang memenuhi `IntentModel` / `OrderExtractor` di bawah.
3. Muat di `load_models()`.

Sesuai Playbook: model utama dilatih sendiri dari data DS, bukan model siap pakai
atau API LLM pihak ketiga.
"""

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

from .schemas import ExtractResult, IntentResult, MenuRef

MODEL_DIR = Path(os.environ.get("AI_MODEL_DIR", Path(__file__).parent.parent / "artifacts"))


class IntentModel(Protocol):
    def predict(self, text: str) -> IntentResult: ...


class OrderExtractor(Protocol):
    def extract(self, text: str, menus: list[MenuRef]) -> ExtractResult: ...


@dataclass
class Registry:
    intent: IntentModel | None = None
    extractor: OrderExtractor | None = None

    @property
    def loaded(self) -> bool:
        return self.intent is not None and self.extractor is not None


def load_models(model_dir: Path = MODEL_DIR) -> Registry:
    registry = Registry()
    # Contoh setelah T29 selesai:
    #   if (model_dir / "intent.joblib").exists():
    #       registry.intent = SklearnIntent(model_dir / "intent.joblib")
    return registry
