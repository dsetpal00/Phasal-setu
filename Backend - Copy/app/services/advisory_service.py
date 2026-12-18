"""Advisory storage and lookup."""

import json

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import not_found
from app.core.ids import utcnow
from app.db.models import Advisory, Visit, VisitAssessment
from app.schemas.analytics import CaseAdvisoryResponse
from app.services.access import get_owned_case
from app.services.paths import normalize_class_key
from app.services.presenters import advisory_schema
from app.db.models import User


def seed_advisories(db: Session) -> int:
    """Insert or update advisory records from the configured JSON file."""
    path = get_settings().advisory_file
    if not path.is_file():
        return 0
    records = json.loads(path.read_text(encoding="utf-8"))
    count = 0
    for record in records:
        disease_class = normalize_class_key(record["disease_class"])
        existing = db.scalar(select(Advisory).where(Advisory.disease_class == disease_class))
        if existing is None:
            existing = Advisory(disease_class=disease_class, title=record["title"], summary="", management_guidance="", limitations="", sources=[])
            db.add(existing)
        existing.title = record["title"]
        existing.summary = record["summary"]
        existing.management_guidance = record["management_guidance"]
        existing.limitations = record["limitations"]
        existing.sources = record["sources"]
        existing.is_active = True
        existing.updated_at = utcnow()
        count += 1
    db.commit()
    return count


def list_advisories(db: Session, disease_class: str | None, page: int, page_size: int) -> tuple[list[Advisory], int]:
    """List active advisories, optionally filtered by a normalized disease class."""
    filters = [Advisory.is_active.is_(True)]
    if disease_class:
        filters.append(Advisory.disease_class == normalize_class_key(disease_class))
    total = db.scalar(select(func.count()).select_from(Advisory).where(*filters)) or 0
    rows = db.scalars(
        select(Advisory).where(*filters).order_by(Advisory.disease_class.asc()).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return list(rows), int(total)


def get_advisory(db: Session, advisory_id: str) -> Advisory:
    advisory = db.scalar(select(Advisory).where(Advisory.id == advisory_id, Advisory.is_active.is_(True)))
    if advisory is None:
        raise not_found("Advisory")
    return advisory


def get_advisory_by_class(db: Session, disease_class: str) -> Advisory | None:
    return db.scalar(
        select(Advisory).where(
            Advisory.disease_class == normalize_class_key(disease_class),
            Advisory.is_active.is_(True),
        )
    )


def case_advisory(db: Session, user: User, case_id: str) -> CaseAdvisoryResponse:
    """Return guidance for the latest sufficient visit assessment on a case."""
    case = get_owned_case(db, user, case_id)
    rows = db.execute(
        select(VisitAssessment, Visit.visit_number)
        .join(Visit, VisitAssessment.visit_id == Visit.id)
        .where(Visit.case_id == case.id)
        .order_by(Visit.visit_number.desc())
    ).all()
    for assessment, _number in rows:
        if assessment.evidence_status == "sufficient" and assessment.assessed_class:
            advisory = get_advisory_by_class(db, assessment.assessed_class)
            if advisory is None:
                return CaseAdvisoryResponse(
                    available=False,
                    disease_class=assessment.assessed_class,
                    reason="No advisory is configured for the latest assessed class.",
                )
            return CaseAdvisoryResponse(
                available=True,
                disease_class=assessment.assessed_class,
                advisory=advisory_schema(advisory),
            )
    return CaseAdvisoryResponse(
        available=False,
        reason="No visit assessment with sufficient evidence is available for this case.",
    )
