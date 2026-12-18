
"""Ownership checks. Missing and forbidden resources both surface as not found."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import not_found
from app.db.models import (
    DiseaseCase,
    Inspection,
    LeafImage,
    User,
    Visit,
)


def get_owned_case(db: Session, user: User, case_id: str) -> DiseaseCase:
    """Return a case owned by the user."""
    case = db.scalar(
        select(DiseaseCase).where(
            DiseaseCase.id == case_id,
            DiseaseCase.owner_id == user.id,
        )
    )
    if case is None:
        raise not_found("Case")
    return case


def get_owned_visit(db: Session, user: User, visit_id: str) -> Visit:
    """Return a visit whose case is owned by the user."""
    visit = db.scalar(
        select(Visit)
        .join(DiseaseCase, Visit.case_id == DiseaseCase.id)
        .where(
            Visit.id == visit_id,
            DiseaseCase.owner_id == user.id,
        )
    )
    if visit is None:
        raise not_found("Visit")
    return visit


def get_owned_inspection(
    db: Session,
    user: User,
    inspection_id: str,
) -> Inspection:
    """Return an inspection whose visit belongs to the user's case."""
    inspection = db.scalar(
        select(Inspection)
        .join(Visit, Inspection.visit_id == Visit.id)
        .join(DiseaseCase, Visit.case_id == DiseaseCase.id)
        .where(
            Inspection.id == inspection_id,
            DiseaseCase.owner_id == user.id,
        )
    )
    if inspection is None:
        raise not_found("Inspection")
    return inspection


def get_owned_image(db: Session, user: User, image_id: str) -> LeafImage:
    """Return an image whose case is owned by the user."""
    image = db.scalar(
        select(LeafImage)
        .join(Visit, LeafImage.visit_id == Visit.id)
        .join(DiseaseCase, Visit.case_id == DiseaseCase.id)
        .where(
            LeafImage.id == image_id,
            DiseaseCase.owner_id == user.id,
        )
    )
    if image is None:
        raise not_found("Image")
    return image


def require_active_case(case: DiseaseCase) -> None:
    """Block new observations on an archived case."""
    from app.core.exceptions import AppError

    if case.status != "active":
        raise AppError(
            "This case is archived.",
            status_code=409,
            code="case_archived",
        )
