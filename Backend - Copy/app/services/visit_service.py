
"""Visit creation and retrieval."""

from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import AppError
from app.core.ids import utcnow
from app.db.models import Inspection, User, Visit
from app.services.access import (
    get_owned_case,
    get_owned_visit,
    require_active_case,
)


def _validate_observed_at(observed_at: datetime | None) -> datetime:
    """Validate and normalize the visit date and time."""
    if observed_at is None:
        return utcnow()

    if observed_at.tzinfo is None:
        observed_at = observed_at.replace(tzinfo=timezone.utc)

    observed_at = observed_at.astimezone(timezone.utc)

    if observed_at > utcnow() + timedelta(days=1):
        raise AppError(
            "Visit time cannot be more than one day in the future.",
            status_code=422,
            code="validation_error",
        )

    return observed_at


def create_visit(
    db: Session,
    user: User,
    case_id: str,
    observed_at: datetime | None,
    notes: str | None,
) -> Visit:
    """Create the next sequential visit and its first inspection."""
    case = get_owned_case(db, user, case_id)
    require_active_case(case)

    when = _validate_observed_at(observed_at)

    for _attempt in range(3):
        current = db.scalar(
            select(func.max(Visit.visit_number)).where(
                Visit.case_id == case.id
            )
        )

        visit = Visit(
            case_id=case.id,
            visit_number=int(current or 0) + 1,
            observed_at=when,
            notes=notes,
            status="open",
        )

        db.add(visit)

        try:
            db.flush()

            first_inspection = Inspection(
                visit_id=visit.id,
                inspection_date=when.date(),
                notes=None,
            )

            db.add(first_inspection)
            db.flush()

            return visit

        except IntegrityError:
            db.rollback()

            case = get_owned_case(db, user, case_id)
            require_active_case(case)

    raise AppError(
        "Could not allocate a visit number.",
        status_code=409,
        code="conflict",
    )


def list_visits(
    db: Session,
    user: User,
    case_id: str,
) -> list[Visit]:
    """Return every visit of a case in chronological order."""
    case = get_owned_case(db, user, case_id)

    rows = db.scalars(
        select(Visit)
        .where(Visit.case_id == case.id)
        .order_by(Visit.visit_number.asc())
    ).all()

    return list(rows)


def get_visit(
    db: Session,
    user: User,
    visit_id: str,
) -> Visit:
    """Return one owned visit."""
    return get_owned_visit(db, user, visit_id)
