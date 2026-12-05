"""Training dan perbandingan model klasifikasi intent Taichan Kating (T25 & T29).

Jalankan dari folder `ai/`:
    python train.py
"""

import csv
import time
from dataclasses import dataclass
from pathlib import Path

import joblib
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.naive_bayes import ComplementNB
from sklearn.pipeline import Pipeline
from sklearn.svm import LinearSVC

from app.preprocess import normalize_text

ROOT_DIR = Path(__file__).parent
DATA_PATH = ROOT_DIR / "data" / "intent_dataset.csv"
ARTIFACT_DIR = ROOT_DIR / "artifacts"
MODEL_PATH = ARTIFACT_DIR / "intent.joblib"
REPORT_PATH = ARTIFACT_DIR / "model_comparison.md"


@dataclass
class EvalResult:
    name: str
    pipeline: Pipeline
    cv_f1_macro: float
    test_accuracy: float
    test_f1_macro: float
    test_f1_weighted: float
    latency_ms: float


def load_dataset(path: Path = DATA_PATH) -> tuple[list[str], list[str]]:
    texts: list[str] = []
    labels: list[str] = []
    with path.open(encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            norm = normalize_text(row["text"])
            if norm:
                texts.append(norm)
                labels.append(row["intent"].strip())
    return texts, labels


def build_candidates() -> list[tuple[str, Pipeline]]:
    tfidf_args = {"ngram_range": (1, 2), "sublinear_tf": True, "min_df": 1}
    return [
        (
            "TF-IDF + LogisticRegression",
            Pipeline(
                [
                    ("tfidf", TfidfVectorizer(**tfidf_args)),
                    ("clf", LogisticRegression(max_iter=1000, C=2.0, class_weight="balanced")),
                ]
            ),
        ),
        (
            "TF-IDF + ComplementNB",
            Pipeline(
                [
                    ("tfidf", TfidfVectorizer(**tfidf_args)),
                    ("clf", ComplementNB(alpha=0.5)),
                ]
            ),
        ),
        (
            "TF-IDF + CalibratedLinearSVC",
            Pipeline(
                [
                    ("tfidf", TfidfVectorizer(**tfidf_args)),
                    (
                        "clf",
                        CalibratedClassifierCV(LinearSVC(C=1.0, class_weight="balanced"), cv=3),
                    ),
                ]
            ),
        ),
    ]


def evaluate_models(texts: list[str], labels: list[str]) -> list[EvalResult]:
    x_train, x_test, y_train, y_test = train_test_split(
        texts, labels, test_size=0.2, random_state=42, stratify=labels
    )
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    results: list[EvalResult] = []

    for name, pipe in build_candidates():
        cv_scores = cross_val_score(pipe, x_train, y_train, cv=cv, scoring="f1_macro")
        pipe.fit(x_train, y_train)

        t0 = time.perf_counter()
        preds = pipe.predict(x_test)
        elapsed_ms = ((time.perf_counter() - t0) * 1000) / max(len(x_test), 1)

        results.append(
            EvalResult(
                name=name,
                pipeline=pipe,
                cv_f1_macro=float(cv_scores.mean()),
                test_accuracy=float(accuracy_score(y_test, preds)),
                test_f1_macro=float(f1_score(y_test, preds, average="macro")),
                test_f1_weighted=float(f1_score(y_test, preds, average="weighted")),
                latency_ms=float(elapsed_ms),
            )
        )

    results.sort(key=lambda r: (r.test_f1_macro, r.cv_f1_macro), reverse=True)
    return results


def format_comparison_md(results: list[EvalResult], best_report: str, total_samples: int) -> str:
    lines = [
        "# Perbandingan Model Klasifikasi Intent (T25 & T29)",
        "",
        f"Total dataset: **{total_samples} sampel** "
        "(split 80% train / 20% test, 5-fold Stratified CV).",
        "",
        "| Model | CV F1-Macro | Test Accuracy | Test F1-Macro "
        "| Test F1-Weighted | Latency (ms/sample) |",
        "| --- | ---: | ---: | ---: | ---: | ---: |",
    ]
    for r in results:
        lines.append(
            f"| {r.name} | {r.cv_f1_macro:.4f} | {r.test_accuracy:.4f} | "
            f"{r.test_f1_macro:.4f} | {r.test_f1_weighted:.4f} | {r.latency_ms:.3f} |"
        )
    lines.extend(
        [
            "",
            f"Model terbaik: **{results[0].name}** "
            "(dilatih ulang pada 100% data dan disimpan ke `artifacts/intent.joblib`).",
            "",
            "## Classification Report (Model Terbaik pada Test Split)",
            "",
            "```text",
            best_report.strip(),
            "```",
            "",
        ]
    )
    return "\n".join(lines)


def main() -> None:
    texts, labels = load_dataset()
    results = evaluate_models(texts, labels)

    best = results[0]
    x_train, x_test, y_train, y_test = train_test_split(
        texts, labels, test_size=0.2, random_state=42, stratify=labels
    )
    best.pipeline.fit(x_train, y_train)
    best_report = classification_report(y_test, best.pipeline.predict(x_test))

    # Refit model terbaik pada seluruh dataset sebelum disimpan untuk production serving
    best.pipeline.fit(texts, labels)
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(best.pipeline, MODEL_PATH)

    md = format_comparison_md(results, best_report, len(texts))
    REPORT_PATH.write_text(md, encoding="utf-8")
    print(md)


if __name__ == "__main__":
    main()
