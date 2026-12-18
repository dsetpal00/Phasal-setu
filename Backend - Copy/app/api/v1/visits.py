
"""Visit and inspection routes."""

from fastapi import APIRouter

from app.api.deps import CurrentUser, DbSession
from app.core.exceptions import not_found
from app.schemas.monitoring import (
    AssessmentResponse,
    ComparisonResponse,
    InspectionCreate,
    InspectionResponse,
    VisitCreate,
    VisitResponse,
)
from app.services import inspection_service, visit_service
from app.services.access import get_owned_visit
from app.services.presenters import (
    assessment_schema,
    comparison_schema,
    inspection_schema,
    visit_schema,
)

router = APIRouter(tags=["Visits"])


@router.post(
    "/cases/{case_id}/visits",
    response_model=VisitResponse,
    status_code=201,
)
def create_visit(
    case_id: str,
    payload: VisitCreate,
    user: CurrentUser,
    db: DbSession,
) -> VisitResponse:
    """Create a visit and its first inspection."""
    visit = visit_service.create_visit(
        db, user, case_id, payload.observed_at, payload.notes
    )
    return visit_schema(visit, include_images=False)


@router.get(
    "/cases/{case_id}/visits",
    response_model=list[VisitResponse],
)
def list_visits(
    case_id: str,
    user: CurrentUser,
    db: DbSession,
) -> list[VisitResponse]:
    """List all visits belonging to a case."""
    visits = visit_service.list_visits(db, user, case_id)
    return [
        visit_schema(visit, include_images=False)
        for visit in visits
    ]


@router.get("/visits/{visit_id}", response_model=VisitResponse)
def get_visit(
    visit_id: str,
    user: CurrentUser,
    db: DbSession,
) -> VisitResponse:
    """Return a visit with its inspections and images."""
    visit = get_owned_visit(db, user, visit_id)
    return visit_schema(visit, include_images=True)


@router.post(
    "/visits/{visit_id}/inspections",
    response_model=InspectionResponse,
    status_code=201,
)
def create_inspection(
    visit_id: str,
    payload: InspectionCreate,
    user: CurrentUser,
    db: DbSession,
) -> InspectionResponse:
    """Create or reuse an inspection for the selected date."""
    inspection = inspection_service.create_inspection(
        db=db,
        user=user,
        visit_id=visit_id,
        inspection_date=payload.inspection_date,
        notes=payload.notes,
    )
    return inspection_schema(inspection, include_images=True)


@router.get(
    "/visits/{visit_id}/inspections",
    response_model=list[InspectionResponse],
)
def list_inspections(
    visit_id: str,
    user: CurrentUser,
    db: DbSession,
) -> list[InspectionResponse]:
    """List all inspections belonging to a visit."""
    inspections = inspection_service.list_inspections(
        db, user, visit_id
    )
    return [
        inspection_schema(inspection, include_images=True)
        for inspection in inspections
    ]


@router.get(
    "/visits/{visit_id}/assessment",
    response_model=AssessmentResponse,
)
def get_assessment(
    visit_id: str,
    user: CurrentUser,
    db: DbSession,
) -> AssessmentResponse:
    """Return the visit-level assessment."""
    visit = get_owned_visit(db, user, visit_id)
    if visit.assessment is None:
        raise not_found("Visit assessment")
    return assessment_schema(visit.assessment)


@router.get(
    "/visits/{visit_id}/comparison",
    response_model=ComparisonResponse,
)
def get_comparison(
    visit_id: str,
    user: CurrentUser,
    db: DbSession,
) -> ComparisonResponse:
    """Return the comparison with the previous analyzed visit."""
    visit = get_owned_visit(db, user, visit_id)
    if visit.comparison is None:
        raise not_found("Temporal comparison")
    return comparison_schema(visit.comparison)
