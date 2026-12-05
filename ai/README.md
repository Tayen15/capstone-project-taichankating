# AI (`ai/`)

Layanan Gen AI Taichan Kating: klasifikasi intent chat dan ekstraksi pesanan dari chat untuk bot Telegram/WhatsApp (T25, T29, T30, T31, T35). FastAPI, Python 3.11+.

Kontrak: [`docs/api-contract.md#layanan-ai`](../docs/api-contract.md#layanan-ai-ai-t30t31). Skema Pydantic: `app/schemas.py`.

## Status

- **Preprocessing & Model Intent (T25 & T29)**: Sudah tersedia di `app/preprocess.py` dan `train.py` (membandingkan 3 model scikit-learn pada `data/intent_dataset.csv`, hasil perbandingan tersimpan di `artifacts/model_comparison.md`).
- **Serving FastAPI (T30)**: `app/models.py` memuat `SklearnIntent` (`artifacts/intent.joblib`) dan `RuleOrderExtractor` (`app/extractor.py`). `/health` mengembalikan `200` (`modelLoaded: true`).

## Struktur

```text
ai/
├── app/
│   ├── main.py       # FastAPI: /health, /v1/intent, /v1/extract-order
│   ├── schemas.py    # request/response (camelCase di JSON)
│   ├── preprocess.py # normalisasi teks chat Indonesia & slang
│   ├── extractor.py  # ekstraksi draf pesanan berbasis katalog MenuRef
│   └── models.py     # SklearnIntent, RuleOrderExtractor, load_models()
├── data/
│   └── intent_dataset.csv
├── artifacts/        # intent.joblib & model_comparison.md
├── tests/
├── train.py          # training & perbandingan model (T25 & T29)
├── Dockerfile
├── requirements.txt
└── requirements-dev.txt
```

## Menjalankan

```bash
cd ai
python -m venv .venv
. .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
python train.py               # latih & bandingkan model -> artifacts/
uvicorn app.main:app --reload --port 8000   # Swagger: http://localhost:8000/docs
pytest
ruff check . && ruff format --check .
```

Docker (dari root repo): `docker compose --profile full up ai`.

| Env | Default | Isi |
| --- | --- | --- |
| `AI_MODEL_DIR` | `ai/artifacts` | Folder artefak model |
| `AI_OOS_THRESHOLD` | `0.35` | Ambang confidence minimum sebelum dianggap `di_luar_konteks` |
| `PORT` | `8000` | Port (dipakai platform deploy) |
