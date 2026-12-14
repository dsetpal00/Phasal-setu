"""Advisory, analytics, model status, and stored evaluation routes."""

from fastapi import APIRouter, Query, Request
from sqlalchemy import func, select

from app.api.deps import CurrentUser, DbSession
from app.db.models import EvaluationRun
from app.schemas.analytics import (
    AdvisoryResponse,
    DistributionResponse,
    ModelInfoResponse,
    ModelPerformanceResponse,
    SummaryResponse,
)
from app.schemas.analytics import ActivityItem as ActivitySchema
from app.schemas.analytics import EvaluationRunResponse
from app.schemas.common import Page
from app.services import advisory_service, analytics_service
from app.services.presenters import advisory_schema, evaluation_schema

router = APIRouter(tags=["Advisory and analytics"])


@router.get("/advisories", response_model=Page[AdvisoryResponse])
def list_advisories(
    db: DbSession,
    user: CurrentUser,
    disease_class: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> Page[AdvisoryResponse]:
    """List general, source-backed disease guidance."""
    rows, total = advisory_service.list_advisories(db, disease_class, page, page_size)
    return Page(items=[advisory_schema(row) for row in rows], total=total, page=page, page_size=page_size)


@router.get("/advisories/{advisory_id}", response_model=AdvisoryResponse)
def get_advisory(advisory_id: str, db: DbSession, user: CurrentUser) -> AdvisoryResponse:
    """Return one advisory record."""
    return advisory_schema(advisory_service.get_advisory(db, advisory_id))


@router.get("/analytics/summary", response_model=SummaryResponse)
def analytics_summary(user: CurrentUser, db: DbSession) -> SummaryResponse:
    """Count the current user's cases, visits, and images."""
    return analytics_service.summary(db, user)


@router.get("/analytics/disease-distribution", response_model=DistributionResponse)
def disease_distribution(user: CurrentUser, db: DbSession) -> DistributionResponse:
    """Return separate case, visit, and image class distributions."""
    return analytics_service.distribution(db, user)


@router.get("/analytics/activity", response_model=Page[ActivitySchema])
def recent_activity(
    user: CurrentUser,
    db: DbSession,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
) -> Page[ActivitySchema]:
    """Return recent visits for the current user."""
    items, total = analytics_service.activity(db, user, page, page_size)
    return Page(items=items, total=total, page=page, page_size=page_size)


@router.get("/analytics/model-performance", response_model=ModelPerformanceResponse)
def model_performance(user: CurrentUser, db: DbSession) -> ModelPerformanceResponse:
    """Return offline research metrics when a researcher has stored them."""
    return analytics_service.model_performance(db)


@router.get("/models/current", response_model=ModelInfoResponse)
def current_model(request: Request, user: CurrentUser) -> ModelInfoResponse:
    """Describe the configured classifier. Unavailable does not invent classes."""
    status = request.app.state.inference.status()
    return ModelInfoResponse(
        available=status.available,
        name=status.name,
        version=status.version,
        architecture=status.architecture,
        framework=status.framework,
        class_labels=status.class_labels,
        input_size=status.input_size,
        preprocessing=status.preprocessing,
        detail=status.detail,
    )


@router.get("/evaluation/runs", response_model=Page[EvaluationRunResponse])
def evaluation_runs(
    user: CurrentUser,
    db: DbSession,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> Page[EvaluationRunResponse]:
    """List offline evaluation runs. This endpoint does not accept new metrics."""
    total = db.scalar(select(func.count()).select_from(EvaluationRun)) or 0
    rows = db.scalars(
        select(EvaluationRun).order_by(EvaluationRun.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return Page(
        items=[evaluation_schema(row) for row in rows],
        total=int(total),
        page=page,
        page_size=page_size,
    )
