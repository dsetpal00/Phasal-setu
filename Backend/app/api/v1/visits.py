"""Visit routes."""

from fastapi import APIRouter

from app.api.deps import CurrentUser, DbSession
from app.schemas.monitoring import AssessmentResponse, ComparisonResponse, VisitCreate, VisitResponse
from app.services import visit_service
from app.services.access import get_owned_visit
from app.services.presenters import assessment_schema, comparison_schema, visit_schema

router = APIRouter(tags=["Visits"])


@router.post("/cases/{case_id}/visits", response_model=VisitResponse, status_code=201)
def create_visit(case_id: str, payload: VisitCreate, user: CurrentUser, db: DbSession) -> VisitResponse:
    """Create the next visit number for a case."""
    visit = visit_service.create_visit(db, user, case_id, payload.observed_at, payload.notes)
    return visit_schema(visit, include_images=False)


@router.get("/cases/{case_id}/visits", response_model=list[VisitResponse])
def list_visits(case_id: str, user: CurrentUser, db: DbSession) -> list[VisitResponse]:
    """List visits in chronological order. The list is complete, not paginated."""
    visits = visit_service.list_visits(db, user, case_id)
    return [visit_schema(visit, include_images=False) for visit in visits]


@router.get("/visits/{visit_id}", response_model=VisitResponse)
def get_visit(visit_id: str, user: CurrentUser, db: DbSession) -> VisitResponse:
    """Return one visit, its images, and any stored assessment."""
    visit = get_owned_visit(db, user, visit_id)
    return visit_schema(visit, include_images=True)


@router.get("/visits/{visit_id}/assessment", response_model=AssessmentResponse)
def get_assessment(visit_id: str, user: CurrentUser, db: DbSession) -> AssessmentResponse:
    """Return the visit-level assessment. This is not an image prediction."""
    from app.core.exceptions import not_found

    visit = get_owned_visit(db, user, visit_id)
    if visit.assessment is None:
        raise not_found("Visit assessment")
    return assessment_schema(visit.assessment)


@router.get("/visits/{visit_id}/comparison", response_model=ComparisonResponse)
def get_comparison(visit_id: str, user: CurrentUser, db: DbSession) -> ComparisonResponse:
    """Return the comparison between this visit and the previous analyzed visit."""
    from app.core.exceptions import not_found

    visit = get_owned_visit(db, user, visit_id)
    if visit.comparison is None:
        raise not_found("Temporal comparison")
    return comparison_schema(visit.comparison)
