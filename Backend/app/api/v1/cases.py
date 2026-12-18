
"""Case, history, and case-scoped read routes."""

from fastapi import APIRouter, Query, Response
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession
from app.db.models import TemporalComparison
from app.schemas.analytics import CaseAdvisoryResponse, CaseStatsResponse
from app.schemas.common import Page
from app.schemas.monitoring import (
    CaseCreate,
    CaseResponse,
    CaseUpdate,
    ComparisonResponse,
    HistoryResponse,
    TimelinePoint,
    TimelineResponse,
)
from app.services import advisory_service, analytics_service, case_service, visit_service
from app.services.access import get_owned_case
from app.services.presenters import case_schema, comparison_schema, visit_schema

router = APIRouter(tags=["Cases"])


@router.post("/cases", response_model=CaseResponse, status_code=201)
def create_case(payload: CaseCreate, user: CurrentUser, db: DbSession) -> CaseResponse:
    """Open a new longitudinal monitoring case."""
    case = case_service.create_case(
        db,
        user,
        payload.title.strip(),
        payload.description,
        payload.location_label,
        payload.variety,
    )
    return case_schema(case)


@router.get("/cases", response_model=Page[CaseResponse])
def list_cases(
    user: CurrentUser,
    db: DbSession,
    status: str | None = Query(default=None, pattern="^(active|archived)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> Page[CaseResponse]:
    """List cases owned by the authenticated user."""
    rows, total = case_service.list_cases(db, user, status, page, page_size)
    return Page(items=[case_schema(row) for row in rows], total=total, page=page, page_size=page_size)


@router.get("/cases/{case_id}", response_model=CaseResponse)
def get_case(case_id: str, user: CurrentUser, db: DbSession) -> CaseResponse:
    """Return one owned case."""
    return case_schema(get_owned_case(db, user, case_id))


@router.patch("/cases/{case_id}", response_model=CaseResponse)
def update_case(case_id: str, payload: CaseUpdate, user: CurrentUser, db: DbSession) -> CaseResponse:
    """Update descriptive case metadata."""
    case = case_service.update_case(
        db,
        user,
        case_id,
        payload.title.strip() if payload.title else payload.title,
        payload.description,
        payload.location_label,
        payload.variety,
        set(payload.model_fields_set),
    )
    return case_schema(case)


@router.post("/cases/{case_id}/archive", response_model=CaseResponse)
def archive_case(case_id: str, user: CurrentUser, db: DbSession) -> CaseResponse:
    """Archive a case. History remains readable and new visits are rejected."""
    return case_schema(case_service.archive_case(db, user, case_id))


@router.delete("/cases/{case_id}", status_code=204)
def delete_case(case_id: str, user: CurrentUser, db: DbSession) -> Response:
    """Permanently delete an owned case."""
    case_service.delete_case(db, user, case_id)
    return Response(status_code=204)


@router.get("/cases/{case_id}/history", response_model=HistoryResponse)
def case_history(case_id: str, user: CurrentUser, db: DbSession) -> HistoryResponse:
    """Return the case and every visit, including image predictions and comparisons."""
    case = get_owned_case(db, user, case_id)
    visits = visit_service.list_visits(db, user, case_id)
    return HistoryResponse(
        case=case_schema(case),
        visits=[visit_schema(visit, include_images=True) for visit in visits],
    )


@router.get("/cases/{case_id}/timeline", response_model=TimelineResponse)
def case_timeline(case_id: str, user: CurrentUser, db: DbSession) -> TimelineResponse:
    """Return a compact chronological series for charts."""
    visits = visit_service.list_visits(db, user, case_id)
    points: list[TimelinePoint] = []
    for visit in visits:
        assessment = visit.assessment
        comparison = visit.comparison
        points.append(
            TimelinePoint(
                visit_id=visit.id,
                visit_number=visit.visit_number,
                observed_at=visit.observed_at,
                evidence_status=None if assessment is None else assessment.evidence_status,
                assessed_class=None if assessment is None else assessment.assessed_class,
                aggregated_class_probability=None if assessment is None else assessment.aggregated_class_probability,
                prediction_consistency=None if comparison is None else comparison.prediction_consistency,
                probability_similarity=None if comparison is None else comparison.probability_similarity,
                progression_status=None if comparison is None else comparison.progression_status,
            )
        )
    return TimelineResponse(case_id=case_id, points=points)


@router.get("/cases/{case_id}/comparisons", response_model=list[ComparisonResponse])
def case_comparisons(case_id: str, user: CurrentUser, db: DbSession) -> list[ComparisonResponse]:
    """Return stored visit-to-visit comparisons for one case."""
    case = get_owned_case(db, user, case_id)
    rows = db.scalars(
        select(TemporalComparison)
        .where(TemporalComparison.case_id == case.id)
        .order_by(TemporalComparison.created_at.asc())
    ).all()
    return [comparison_schema(row) for row in rows]


@router.get("/cases/{case_id}/advisory", response_model=CaseAdvisoryResponse)
def case_advisory(case_id: str, user: CurrentUser, db: DbSession) -> CaseAdvisoryResponse:
    """Return general guidance for the latest sufficient visit assessment."""
    return advisory_service.case_advisory(db, user, case_id)


@router.get("/cases/{case_id}/stats", response_model=CaseStatsResponse)
def case_stats(case_id: str, user: CurrentUser, db: DbSession) -> CaseStatsResponse:
    """Return visit and image counts for one case."""
    return analytics_service.case_stats(db, user, case_id)
