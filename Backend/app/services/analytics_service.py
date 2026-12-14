"""Farmer-facing counts and separately labeled research metrics."""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models import (
    DiseaseCase,
    EvaluationRun,
    ImagePrediction,
    LeafImage,
    User,
    Visit,
    VisitAssessment,
)
from app.schemas.analytics import (
    ActivityItem,
    CaseStatsResponse,
    DistributionResponse,
    ModelPerformanceResponse,
    SummaryResponse,
)
from app.services.access import get_owned_case
from app.services.presenters import evaluation_schema


def summary(db: Session, user: User) -> SummaryResponse:
    """Count the authenticated user's monitoring activity."""
    case_count = db.scalar(select(func.count()).select_from(DiseaseCase).where(DiseaseCase.owner_id == user.id)) or 0
    active_count = db.scalar(
        select(func.count()).select_from(DiseaseCase).where(DiseaseCase.owner_id == user.id, DiseaseCase.status == "active")
    ) or 0
    visit_count = db.scalar(
        select(func.count())
        .select_from(Visit)
        .join(DiseaseCase, Visit.case_id == DiseaseCase.id)
        .where(DiseaseCase.owner_id == user.id)
    ) or 0
    analyzed = db.scalar(
        select(func.count())
        .select_from(Visit)
        .join(DiseaseCase, Visit.case_id == DiseaseCase.id)
        .where(DiseaseCase.owner_id == user.id, Visit.status == "analyzed")
    ) or 0
    image_count = db.scalar(
        select(func.count())
        .select_from(LeafImage)
        .join(Visit, LeafImage.visit_id == Visit.id)
        .join(DiseaseCase, Visit.case_id == DiseaseCase.id)
        .where(DiseaseCase.owner_id == user.id)
    ) or 0
    return SummaryResponse(
        case_count=int(case_count),
        active_case_count=int(active_count),
        visit_count=int(visit_count),
        image_count=int(image_count),
        analyzed_visit_count=int(analyzed),
    )


def distribution(db: Session, user: User) -> DistributionResponse:
    """Separate latest-case, visit, and image class counts."""
    assessment_rows = db.execute(
        select(DiseaseCase.id, Visit.visit_number, VisitAssessment.assessed_class, VisitAssessment.evidence_status)
        .join(Visit, Visit.case_id == DiseaseCase.id)
        .join(VisitAssessment, VisitAssessment.visit_id == Visit.id)
        .where(DiseaseCase.owner_id == user.id)
        .order_by(DiseaseCase.id, Visit.visit_number)
    ).all()
    latest: dict[str, tuple[str | None, str]] = {}
    visit_counts: dict[str, int] = {}
    for case_id, _number, assessed_class, evidence in assessment_rows:
        latest[case_id] = (assessed_class, evidence)
        if evidence != "sufficient" or not assessed_class:
            key = "insufficient_evidence"
        else:
            key = assessed_class
        visit_counts[key] = visit_counts.get(key, 0) + 1
    case_counts: dict[str, int] = {}
    for assessed_class, evidence in latest.values():
        key = assessed_class if evidence == "sufficient" and assessed_class else "insufficient_evidence"
        case_counts[key] = case_counts.get(key, 0) + 1
    cases_without = db.scalar(
        select(func.count()).select_from(DiseaseCase).where(DiseaseCase.owner_id == user.id)
    ) or 0
    missing = int(cases_without) - len(latest)
    if missing > 0:
        case_counts["no_assessment"] = missing

    prediction_rows = db.execute(
        select(ImagePrediction.predicted_class)
        .join(LeafImage, ImagePrediction.image_id == LeafImage.id)
        .join(Visit, LeafImage.visit_id == Visit.id)
        .join(DiseaseCase, Visit.case_id == DiseaseCase.id)
        .where(DiseaseCase.owner_id == user.id, ImagePrediction.status == "success")
    ).all()
    image_counts: dict[str, int] = {}
    for (predicted_class,) in prediction_rows:
        key = predicted_class or "unassigned"
        image_counts[key] = image_counts.get(key, 0) + 1
    return DistributionResponse(
        cases_by_latest_assessment=case_counts,
        visit_assessments_by_class=visit_counts,
        image_predictions_by_class=image_counts,
    )


def activity(db: Session, user: User, page: int, page_size: int) -> tuple[list[ActivityItem], int]:
    """Return recent visits for the authenticated user."""
    filters = [DiseaseCase.owner_id == user.id]
    total = db.scalar(
        select(func.count()).select_from(Visit).join(DiseaseCase, Visit.case_id == DiseaseCase.id).where(*filters)
    ) or 0
    rows = db.execute(
        select(Visit, DiseaseCase, VisitAssessment)
        .join(DiseaseCase, Visit.case_id == DiseaseCase.id)
        .outerjoin(VisitAssessment, VisitAssessment.visit_id == Visit.id)
        .where(*filters)
        .order_by(Visit.observed_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    items = [
        ActivityItem(
            visit_id=visit.id,
            case_id=case.id,
            case_code=case.case_code,
            case_title=case.title,
            visit_number=visit.visit_number,
            observed_at=visit.observed_at,
            visit_status=visit.status,
            assessed_class=None if assessment is None else assessment.assessed_class,
            evidence_status=None if assessment is None else assessment.evidence_status,
        )
        for visit, case, assessment in rows
    ]
    return items, int(total)


def case_stats(db: Session, user: User, case_id: str) -> CaseStatsResponse:
    """Summarize one owned case."""
    case = get_owned_case(db, user, case_id)
    visits = list(db.scalars(select(Visit).where(Visit.case_id == case.id).order_by(Visit.visit_number.asc())).all())
    image_count = db.scalar(
        select(func.count()).select_from(LeafImage).join(Visit, LeafImage.visit_id == Visit.id).where(Visit.case_id == case.id)
    ) or 0
    latest_class = None
    latest_evidence = None
    latest_consistency = None
    for visit in visits:
        if visit.assessment is not None:
            latest_class = visit.assessment.assessed_class
            latest_evidence = visit.assessment.evidence_status
        if visit.comparison is not None:
            latest_consistency = visit.comparison.prediction_consistency
    return CaseStatsResponse(
        case_id=case.id,
        visit_count=len(visits),
        image_count=int(image_count),
        analyzed_visit_count=sum(1 for visit in visits if visit.status == "analyzed"),
        latest_assessed_class=latest_class,
        latest_evidence_status=latest_evidence,
        latest_prediction_consistency=latest_consistency,
    )


def model_performance(db: Session) -> ModelPerformanceResponse:
    """Return the latest stored offline evaluation for each approach, if any exist."""
    runs = list(db.scalars(select(EvaluationRun).order_by(EvaluationRun.created_at.desc())).all())
    latest = {}
    for run in runs:
        if run.approach not in latest:
            latest[run.approach] = evaluation_schema(run)
    if not latest:
        return ModelPerformanceResponse(
            available=False,
            message="No offline evaluation results have been recorded.",
        )
    return ModelPerformanceResponse(
        available=True,
        message="These figures come from offline research runs. They are not live predictions.",
        latest_by_approach=latest,
    )
