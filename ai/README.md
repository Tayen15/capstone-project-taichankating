# AI (`ai/`)

Layanan Gen AI Taichan Kating: klasifikasi intent chat dan ekstraksi pesanan dari chat untuk bot Telegram/WhatsApp (T29–T31, T35). FastAPI, Python 3.11+.

Kontrak: [`docs/api-contract.md#layanan-ai`](../docs/api-contract.md#layanan-ai-ai-t30t31--usulan). Skema Pydantic: `app/schemas.py`.

## Status

Kerangka layanan, validasi, format error, dan test sudah jadi. **Model belum ada**, jadi `/v1/intent` dan `/v1/extract-order` membalas `503 MODEL_NOT_READY`, dan `/health` membalas `503` dengan `modelLoaded: false`. Tidak ada model palsu.

## Struktur

```text
ai/
├── app/
│   ├── main.py       # FastAPI: /health, /v1/intent, /v1/extract-order
│   ├── schemas.py    # request/response (camelCase di JSON)
│   └── models.py     # tempat memuat model (Protocol IntentModel, OrderExtractor)
├── artifacts/        # simpan model hasil training di sini (AI_MODEL_DIR)
├── tests/
├── Dockerfile
├── requirements.txt
└── requirements-dev.txt
```

Notebook training dan dataset intent (T24–T29) taruh di `ai/notebooks/` dan `ai/data/`.

## Menjalankan

```bash
cd ai
python -m venv .venv
. .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000   # Swagger: http://localhost:8000/docs
pytest
ruff check . && ruff format .
```

Docker (dari root repo): `docker compose --profile full up ai`.

## Memasang model

1. Latih model dari dataset DS (Playbook: model utama dilatih sendiri, bukan model siap pakai atau API ChatGPT/LLM pihak ketiga).
2. Simpan artefak ke `artifacts/` (mis. `intent.joblib`). Artefak besar (>50 MB) jangan di-commit; unduh saat build atau simpan di storage.
3. Buat kelas yang memenuhi `IntentModel.predict(text)` dan `OrderExtractor.extract(text, menus)` di `app/models.py`, lalu muat di `load_models()`.
4. Tambah test di `tests/` dengan contoh chat nyata, termasuk minimal 10 pertanyaan di luar konteks yang harus ditolak (`outOfScope: true`).

| Env | Default | Isi |
|---|---|---|
| `AI_MODEL_DIR` | `ai/artifacts` | Folder artefak model |
| `PORT` | `8000` | Port (dipakai platform deploy) |
