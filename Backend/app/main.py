"""FastAPI application factory."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import inspect, text
from sqlalchemy.exc import IntegrityError
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.router import api_router
from app.core.config import get_settings
from app.core.exceptions import AppError
from app.db.session import init_engine, session_factory
from app.ml.factory import build_inference_backend
from app.services.advisory_service import seed_advisories

logger = logging.getLogger("app")

_UNSAFE_SECRETS = {"", "change-me", "replace-me", "replace-with-a-long-random-string"}


def _error(status_code: int, code: str, message: str, details=None) -> JSONResponse:
    body = {"error": {"code": code, "message": message}}
    if details is not None:
        body["error"]["details"] = details
    return JSONResponse(status_code=status_code, content=body)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Prepare storage, seed reference advisories, and load the model once."""
    settings = get_settings()
    if len(settings.secret_key) < 16 or settings.secret_key in _UNSAFE_SECRETS:
        raise RuntimeError("Set a unique SECRET_KEY of at least 16 characters before starting the API.")
    engine = init_engine()
    settings.storage_path.mkdir(parents=True, exist_ok=True)
    if "users" in inspect(engine).get_table_names():
        db = session_factory()()
        try:
            seed_advisories(db)
        finally:
            db.close()
    else:
        logger.warning("Database tables are missing. Run: alembic upgrade head")
    app.state.inference = build_inference_backend(settings)
    if app.state.inference.status().available:
        logger.info("Disease model loaded")
    else:
        logger.warning("Disease model unavailable: %s", app.state.inference.status().detail)
    yield


def create_app() -> FastAPI:
    """Build the API, including documentation at /docs."""
    settings = get_settings()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description=(
            "Longitudinal wheat disease monitoring API. "
            "Image predictions, visit-level assessments, and case-level temporal comparisons "
            "are separate results. Classification probability is not disease severity, and "
            "a label change is not treated as biological progression."
        ),
        lifespan=lifespan,
        docs_url="/docs",
        redoc_url="/redoc",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def access_log(request: Request, call_next):
        response = await call_next(request)
        logger.info("%s %s %s", request.method, request.url.path, response.status_code)
        return response

    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError) -> JSONResponse:
        return _error(exc.status_code, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def handle_validation(_request: Request, exc: RequestValidationError) -> JSONResponse:
        details = []
        for item in exc.errors():
            cleaned = {key: value for key, value in item.items() if key != "input"}
            if "ctx" in cleaned:
                cleaned["ctx"] = {key: str(value) for key, value in cleaned["ctx"].items()}
            details.append(cleaned)
        return _error(422, "validation_error", "Request validation failed.", details)

    @app.exception_handler(StarletteHTTPException)
    async def handle_http(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
        return _error(exc.status_code, "http_error", str(exc.detail))

    @app.exception_handler(IntegrityError)
    async def handle_integrity(_request: Request, exc: IntegrityError) -> JSONResponse:
        logger.exception("Database integrity error")
        return _error(409, "conflict", "The request conflicts with existing data.")

    @app.exception_handler(Exception)
    async def handle_unexpected(_request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled error")
        return _error(500, "internal_error", "An unexpected error occurred.")

    @app.get("/", tags=["Health"])
    def root() -> dict:
        return {"service": settings.app_name, "docs": "/docs", "health": "/health"}

    @app.get("/health", tags=["Health"])
    def health() -> JSONResponse:
        database = "ok"
        status_code = 200
        try:
            engine = init_engine()
            with engine.connect() as connection:
                connection.execute(text("SELECT 1"))
        except Exception:
            logger.exception("Health check database failure")
            database = "error"
            status_code = 503
        inference = getattr(app.state, "inference", None)
        model_available = bool(inference and inference.status().available)
        body = {"status": "ok" if database == "ok" else "degraded", "database": database, "model_available": model_available}
        return JSONResponse(status_code=status_code, content=body)

    app.include_router(api_router, prefix="/api/v1")
    return app


app = create_app()
