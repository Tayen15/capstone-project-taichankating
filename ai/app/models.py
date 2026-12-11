"""Tempat memuat model hasil training tim Gen AI (T29 & T30).

Cara memasang model:
1. Latih model lewat `python train.py` -> menghasilkan `ai/artifacts/intent.joblib`.
2. `load_models()` memuat `SklearnIntent` dan ekstraktor pesanan:
   - `GEMINI_API_KEY` diisi -> `FallbackExtractor(Gemini, RuleOrderExtractor)` (T31).
   - tidak diisi -> `RuleOrderExtractor` saja.
"""

import logging
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

import joblib

from .extractor import RuleOrderExtractor
from .gemini import GeminiError, GeminiOrderExtractor
from .preprocess import normalize_text
from .schemas import ExtractResult, Intent, IntentResult, MenuRef

log = logging.getLogger(__name__)

MODEL_DIR = Path(os.environ.get("AI_MODEL_DIR", Path(__file__).parent.parent / "artifacts"))
OUT_OF_SCOPE_THRESHOLD = float(os.environ.get("AI_OOS_THRESHOLD", "0.35"))


class IntentModel(Protocol):
    def predict(self, text: str) -> IntentResult: ...


class OrderExtractor(Protocol):
    def extract(self, text: str, menus: list[MenuRef]) -> ExtractResult: ...


class SklearnIntent:
    """Wrapper model klasifikasi intent scikit-learn (TF-IDF + Classifier)."""

    def __init__(self, model_path: Path, oos_threshold: float = OUT_OF_SCOPE_THRESHOLD):
        self.pipeline = joblib.load(model_path)
        self.oos_threshold = oos_threshold

    def predict(self, text: str) -> IntentResult:
        norm = normalize_text(text)
        if not norm:
            return IntentResult(intent="di_luar_konteks", confidence=1.0, out_of_scope=True)

        proba = self.pipeline.predict_proba([norm])[0]
        classes = self.pipeline.classes_
        best_idx = int(proba.argmax())
        predicted: Intent = classes[best_idx]
        confidence = round(float(proba[best_idx]), 4)

        out_of_scope = predicted == "di_luar_konteks" or confidence < self.oos_threshold
        if out_of_scope and predicted != "di_luar_konteks":
            predicted = "di_luar_konteks"

        return IntentResult(
            intent=predicted,
            confidence=confidence,
            out_of_scope=out_of_scope,
        )


class FallbackExtractor:
    """Pakai `primary` (Gemini); kalau gagal/kuota habis/timeout, pakai `fallback` (aturan).

    Pesanan pembeli tidak hilang walau layanan generatif bermasalah (risiko di Project Plan).
    """

    def __init__(self, primary: OrderExtractor, fallback: OrderExtractor):
        self.primary, self.fallback = primary, fallback

    def extract(self, text: str, menus: list[MenuRef]) -> ExtractResult:
        try:
            return self.primary.extract(text, menus)
        except GeminiError as exc:
            log.warning("Ekstraksi Gemini gagal, pakai aturan: %s", exc)
            return self.fallback.extract(text, menus)


def build_extractor() -> OrderExtractor:
    rules = RuleOrderExtractor()
    gemini = GeminiOrderExtractor.from_env()
    return FallbackExtractor(gemini, rules) if gemini else rules


@dataclass
class Registry:
    intent: IntentModel | None = None
    extractor: OrderExtractor | None = None

    @property
    def loaded(self) -> bool:
        return self.intent is not None and self.extractor is not None


def load_models(model_dir: Path = MODEL_DIR) -> Registry:
    registry = Registry()
    intent_path = model_dir / "intent.joblib"
    if intent_path.exists():
        registry.intent = SklearnIntent(intent_path)
        registry.extractor = build_extractor()
    return registry
