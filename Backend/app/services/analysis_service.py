"""Run image inference, store predictions, aggregate the visit, and compare history."""

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import AppError, ModelUnavailableError
from app.core.ids import utcnow
from app.db.models import (
    ImagePrediction,
    LeafImage,
    MlModel,
    TemporalComparison,
    User,
    Visit,
    VisitAssessment,
)
from app.ml.preprocess import preprocess_file
from app.services.access import get_owned_visit, require_active_case
from app.services.aggregation import get_aggregator
from app.services.fallback_service import refine_outcomes
from app.services.paths import storage_file
from app.services.temporal import AssessmentSnapshot, build_temporal_analyzer


def _model_row(db: Session, status) -> MlModel:
    existing = db.scalar(select(MlModel).where(MlModel.name == status.name, MlModel.version == status.version))
    if existing is not None:
        existing.class_labels = status.class_labels
        existing.architecture = status.architecture
        existing.preprocessing = status.preprocessing
        existing.input_size = status.input_size
        existing.status = "available" if status.available else "unavailable"
        return existing
    created = MlModel(
        name=status.name,
        version=status.version,
        architecture=status.architecture,
        framework=status.framework,
        class_labels=status.class_labels,
        input_size=status.input_size,
        preprocessing=status.preprocessing,
        status="available" if status.available else "unavailable",
    )
    db.add(created)
    db.flush()
    return created


def _snapshot(assessment: VisitAssessment) -> AssessmentSnapshot:
    return AssessmentSnapshot(
        evidence_status=assessment.evidence_status,
        assessed_class=assessment.assessed_class,
        class_probabilities=assessment.class_probabilities,
        aggregation_method=assessment.aggregation_method,
    )


def analyze_visit(db: Session, user: User, visit_id: str, inference) -> dict:
    """Analyze every stored image, then write the visit assessment and optional comparison.

    The model is called before any prediction rows are written. A missing model
    leaves the visit unchanged and raises model_unavailable.
    """
    visit = get_owned_visit(db, user, visit_id)
    require_active_case(visit.case)
    images = list(
        db.scalars(select(LeafImage).where(LeafImage.visit_id == visit.id).order_by(LeafImage.created_at.asc(), LeafImage.id.asc())).all()
    )
    if not images:
        raise AppError("Upload at least one image before analysis.", status_code=422, code="validation_error")

    status = inference.status()
    if not status.available:
        raise ModelUnavailableError(status.detail)

    prepared: list[tuple[LeafImage, object]] = []
    preprocess_errors: dict[str, str] = {}
    for image in images:
        path = storage_file(image.relative_path)
        if not path.is_file():
            raise AppError("A stored image file is missing.", status_code=409, code="missing_file")
        try:
            prepared.append((image, preprocess_file(path, status.input_size, status.preprocessing)))
        except (ValueError, OSError) as exc:
            preprocess_errors[image.id] = str(exc)

    outcomes_by_image: dict[str, object] = {}
    if prepared:
        try:
            outcomes = inference.predict_batch([array for _image, array in prepared])
        except ModelUnavailableError:
            raise
        except Exception as exc:
            raise AppError(
                "Image inference failed and no predictions were stored.",
                status_code=502,
                code="inference_failed",
            ) from exc
        if len(outcomes) != len(prepared):
            raise AppError("Inference did not return one result per image.", status_code=502, code="inference_failed")
        # Low-confidence images get a second opinion from Kindwise (backend only, never shown to the client).
        outcomes = refine_outcomes(
            get_settings(),
            outcomes,
            [storage_file(image.relative_path) for image, _array in prepared],
            status.class_labels,
        )
        for (image, _array), outcome in zip(prepared, outcomes, strict=True):
            outcomes_by_image[image.id] = outcome

    settings = get_settings()
    image_ids = [image.id for image in images]
    db.execute(delete(ImagePrediction).where(ImagePrediction.image_id.in_(image_ids)))
    db.execute(delete(VisitAssessment).where(VisitAssessment.visit_id == visit.id))
    db.execute(delete(TemporalComparison).where(TemporalComparison.to_visit_id == visit.id))
    db.flush()

    model = _model_row(db, status)
    vectors: list[dict[str, float]] = []
    for image in images:
        if image.id in preprocess_errors:
            db.add(
                ImagePrediction(
                    image_id=image.id,
                    model_id=model.id,
                    predicted_class=None,
                    confidence=None,
                    probabilities=None,
                    status="failed",
                    error_message=preprocess_errors[image.id],
                )
            )
            continue
        outcome = outcomes_by_image[image.id]
        if outcome.status != "success" or not outcome.probabilities or not outcome.predicted_class:
            db.add(
                ImagePrediction(
                    image_id=image.id,
                    model_id=model.id,
                    predicted_class=None,
                    confidence=None,
                    probabilities=outcome.probabilities,
                    status="failed",
                    error_message=outcome.error_message or "Inference failed for this image.",
                )
            )
            continue
        capped = min(outcome.confidence, 0.90) if outcome.confidence is not None else None
        db.add(
            ImagePrediction(
                image_id=image.id,
                model_id=model.id,
                predicted_class=outcome.predicted_class,
                confidence=capped,
                probabilities=outcome.probabilities,
                status="success",
                error_message=None,
            )
        )
        vectors.append(outcome.probabilities)

    aggregated = get_aggregator(settings.aggregation_method).aggregate(vectors)
    notes = aggregated.evidence_notes
    if preprocess_errors:
        notes = f"{notes} {len(preprocess_errors)} image(s) could not be preprocessed."
    assessment = VisitAssessment(
        visit_id=visit.id,
        model_id=model.id,
        aggregation_method=aggregated.method,
        assessed_class=aggregated.assessed_class,
        aggregated_class_probability=aggregated.aggregated_class_probability,
        class_probabilities=aggregated.class_probabilities,
        class_counts=aggregated.class_counts,
        image_count=len(images),
        successful_prediction_count=aggregated.successful_prediction_count,
        image_agreement_ratio=aggregated.image_agreement_ratio,
        evidence_status=aggregated.evidence_status,
        evidence_notes=notes.strip(),
    )
    db.add(assessment)
    visit.status = "analyzed"
    visit.updated_at = utcnow()

    previous = db.scalar(
        select(Visit)
        .where(
            Visit.case_id == visit.case_id,
            Visit.visit_number < visit.visit_number,
            Visit.status == "analyzed",
            Visit.id != visit.id,
        )
        .order_by(Visit.visit_number.desc())
    )
    previous_assessment = None
    if previous is not None:
        previous_assessment = db.scalar(
            select(VisitAssessment).where(VisitAssessment.visit_id == previous.id)
        )
    comparison = None
    if previous is not None and previous_assessment is not None:
        result = build_temporal_analyzer(settings).compare(_snapshot(previous_assessment), _snapshot(assessment))
        result.details["previous_visit_number"] = previous.visit_number
        result.details["current_visit_number"] = visit.visit_number
        comparison = TemporalComparison(
            case_id=visit.case_id,
            from_visit_id=previous.id,
            to_visit_id=visit.id,
            model_id=model.id,
            prediction_consistency=result.prediction_consistency,
            probability_similarity=result.probability_similarity,
            previous_class=result.previous_class,
            current_class=result.current_class,
            progression_status=result.progression_status,
            progression_supported=result.progression_supported,
            methodology=result.methodology,
            details=result.details,
        )
        db.add(comparison)

    db.commit()
    db.refresh(assessment)
    if comparison is not None:
        db.refresh(comparison)
    predictions = list(
        db.scalars(
            select(ImagePrediction)
            .where(ImagePrediction.image_id.in_(image_ids))
            .order_by(ImagePrediction.created_at.asc())
        ).all()
    )
    return {"visit": visit, "assessment": assessment, "comparison": comparison, "predictions": predictions}
