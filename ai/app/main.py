"""Layanan Gen AI Taichan Kating (FastAPI).

Jalankan: uvicorn app.main:app --reload --port 8000
Swagger: http://localhost:8000/docs
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .models import Registry, load_models
from .schemas import ChatText, ErrorResponse, ExtractRequest, ExtractResult, Health, IntentResult


class AppError(Exception):
    def __init__(self, status: int, code: str, message: str, details: object | None = None):
        self.status, self.code, self.message, self.details = status, code, message, details


def _error(status: int, code: str, message: str, details: object | None = None) -> JSONResponse:
    body: dict = {"code": code, "message": message}
    if details is not None:
        body["details"] = details
    return JSONResponse(status_code=status, content={"error": body})


MODEL_NOT_READY = {503: {"model": ErrorResponse, "description": "Model belum dimuat"}}


def create_app(registry: Registry | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.registry = registry if registry is not None else load_models()
        yield

    app = FastAPI(
        title="Taichan Kating AI",
        version="0.1.0",
        description="Klasifikasi intent dan ekstraksi pesanan dari chat. "
        "Kontrak: docs/api-contract.md#layanan-ai",
        lifespan=lifespan,
    )

    @app.exception_handler(AppError)
    async def _app_error(_: Request, exc: AppError):
        return _error(exc.status, exc.code, exc.message, exc.details)

    @app.exception_handler(RequestValidationError)
    async def _validation(_: Request, exc: RequestValidationError):
        details = [
            {"path": "/" + "/".join(str(p) for p in e["loc"][1:]), "message": e["msg"]}
            for e in exc.errors()
        ]
        return _error(422, "VALIDATION", "Data yang dikirim tidak valid", details)

    def models(request: Request) -> Registry:
        reg: Registry = request.app.state.registry
        if not reg.loaded:
            raise AppError(503, "MODEL_NOT_READY", "Model belum tersedia")
        return reg

    @app.get("/health", response_model=Health, response_model_by_alias=True, tags=["Sistem"])
    async def health(request: Request):
        loaded = request.app.state.registry.loaded
        payload = Health(status="ok" if loaded else "degraded", model_loaded=loaded)
        return JSONResponse(
            status_code=200 if loaded else 503, content=payload.model_dump(by_alias=True)
        )

    @app.post(
        "/v1/intent",
        response_model=IntentResult,
        responses=MODEL_NOT_READY,
        operation_id="classifyIntent",
        tags=["Chat"],
    )
    async def classify_intent(body: ChatText, request: Request):
        return models(request).intent.predict(body.text)  # type: ignore[union-attr]

    @app.post(
        "/v1/extract-order",
        response_model=ExtractResult,
        responses=MODEL_NOT_READY,
        operation_id="extractOrder",
        tags=["Chat"],
    )
    async def extract_order(body: ExtractRequest, request: Request):
        return models(request).extractor.extract(body.text, body.menus)  # type: ignore[union-attr]

    return app


app = create_app()
