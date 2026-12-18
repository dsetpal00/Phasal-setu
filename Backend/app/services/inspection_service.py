
"""Inspection creation and retrieval."""

from datetime import date

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import AppError
from app.db.models import Inspection, User
from app.services.access import get_owned_visit, require_active_case


def create_inspection(
    db: Session,
    user: User,
    visit_id: str,
    inspection_date: date,
    notes: str | None = None,
) -> Inspection:
    """Create an inspection or reuse one for the same date within a visit."""

    visit = get_owned_visit(db, user, visit_id)
    require_active_case(visit.case)

    if visit.status != "open":
        raise AppError(
            "Inspections can be added only before the visit is analyzed.",
            status_code=409,
            code="visit_closed",
        )

    existing = db.scalar(
        select(Inspection).where(
            Inspection.visit_id == visit.id,
            Inspection.inspection_date == inspection_date,
        )
    )

    if existing is not None:
        if notes is not None:
            existing.notes = notes
            db.commit()
            db.refresh(existing)
        return existing

    inspection = Inspection(
        visit_id=visit.id,
        inspection_date=inspection_date,
        notes=notes,
    )

    try:
        db.add(inspection)
        db.commit()
        db.refresh(inspection)
        return inspection

    except IntegrityError:
        db.rollback()

        # Another request may have created the same dated inspection.
        existing = db.scalar(
            select(Inspection).where(
                Inspection.visit_id == visit.id,
                Inspection.inspection_date == inspection_date,
            )
        )

        if existing is not None:
            return existing

        raise


def list_inspections(
    db: Session,
    user: User,
    visit_id: str,
) -> list[Inspection]:
    """Return all inspections belonging to an owned visit."""

    visit = get_owned_visit(db, user, visit_id)

    return list(
        db.scalars(
            select(Inspection)
            .where(Inspection.visit_id == visit.id)
            .order_by(
                Inspection.inspection_date.asc(),
                Inspection.created_at.asc(),
            )
        ).all()
    )
