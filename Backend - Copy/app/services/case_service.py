
"""Disease case lifecycle."""

from uuid import uuid4

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import AppError
from app.core.ids import utcnow
from app.db.models import DiseaseCase, User
from app.services.access import get_owned_case


def _case_code() -> str:
    return "WDM-" + uuid4().hex[:8].upper()


def create_case(
    db: Session,
    user: User,
    title: str,
    description: str | None,
    location_label: str | None,
    variety: str | None,
) -> DiseaseCase:
    """Create a monitoring case with a unique public code."""
    for _attempt in range(3):
        case = DiseaseCase(
            case_code=_case_code(),
            owner_id=user.id,
            title=title,
            description=description,
            location_label=location_label,
            variety=variety,
            crop="wheat",
            status="active",
        )
        db.add(case)
        try:
            db.flush()
            return case
        except IntegrityError:
            db.rollback()

    raise AppError(
        "Could not allocate a case identifier.",
        status_code=409,
        code="conflict",
    )


def list_cases(
    db: Session,
    user: User,
    status: str | None,
    page: int,
    page_size: int,
) -> tuple[list[DiseaseCase], int]:
    """List the current user's cases, newest first."""
    filters = [DiseaseCase.owner_id == user.id]

    if status is not None:
        filters.append(DiseaseCase.status == status)

    total = db.scalar(
        select(func.count()).select_from(DiseaseCase).where(*filters)
    ) or 0

    rows = db.scalars(
        select(DiseaseCase)
        .where(*filters)
        .order_by(DiseaseCase.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return list(rows), int(total)


def update_case(
    db: Session,
    user: User,
    case_id: str,
    title: str | None,
    description: str | None,
    location_label: str | None,
    variety: str | None,
    fields_set: set[str],
) -> DiseaseCase:
    """Update descriptive metadata. Status changes go through archive."""
    case = get_owned_case(db, user, case_id)

    if "title" in fields_set:
        if title is None or not title.strip():
            raise AppError(
                "Case title cannot be empty.",
                status_code=422,
                code="validation_error",
            )
        case.title = title.strip()

    if "description" in fields_set:
        case.description = description

    if "location_label" in fields_set:
        case.location_label = location_label

    if "variety" in fields_set:
        case.variety = variety

    case.updated_at = utcnow()
    db.flush()
    return case


def archive_case(
    db: Session,
    user: User,
    case_id: str,
) -> DiseaseCase:
    """Deactivate a case. Existing history remains readable."""
    case = get_owned_case(db, user, case_id)
    case.status = "archived"
    case.archived_at = utcnow()
    case.updated_at = case.archived_at
    db.flush()
    return case


def delete_case(
    db: Session,
    user: User,
    case_id: str,
) -> None:
    """Permanently delete a case belonging to the current user."""
    case = get_owned_case(db, user, case_id)
    db.delete(case)
    db.flush()
