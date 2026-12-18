
"""Map ORM rows to API schemas."""

from app.db.models import (
    Advisory,
    DiseaseCase,
    EvaluationRun,
    ImagePrediction,
    Inspection,
    LeafImage,
    TemporalComparison,
    User,
    Visit,
    VisitAssessment,
)
from app.schemas.analytics import (
    AdvisoryResponse,
    EvaluationRunResponse,
    SourceReference,
)
from app.schemas.auth import UserResponse
from app.schemas.monitoring import (
    AssessmentResponse,
    CaseResponse,
    ComparisonResponse,
    ImageResponse,
    InspectionResponse,
    PredictionResponse,
    VisitResponse,
)


def user_schema(user: User) -> UserResponse:
    return UserResponse.model_validate(user)


def case_schema(case: DiseaseCase) -> CaseResponse:
    return CaseResponse.model_validate(case)


def prediction_schema(prediction: ImagePrediction) -> PredictionResponse:
    return PredictionResponse(
        id=prediction.id,
        image_id=prediction.image_id,
        predicted_class=prediction.predicted_class,
        confidence=prediction.confidence,
        probabilities=prediction.probabilities,
        status=prediction.status,
        error_message=prediction.error_message,
        model_name=prediction.model.name,
        model_version=prediction.model.version,
        created_at=prediction.created_at,
    )


def image_schema(
    image: LeafImage,
    include_prediction: bool = True,
) -> ImageResponse:
    prediction = None

    if include_prediction and image.prediction is not None:
        prediction = prediction_schema(image.prediction)

    return ImageResponse(
        id=image.id,
        visit_id=image.visit_id,
        inspection_id=image.inspection_id,
        original_filename=image.original_filename,
        content_type=image.content_type,
        image_format=image.image_format,
        size_bytes=image.size_bytes,
        width=image.width,
        height=image.height,
        sha256=image.sha256,
        created_at=image.created_at,
        prediction=prediction,
    )


def inspection_schema(
    inspection: Inspection,
    include_images: bool = True,
) -> InspectionResponse:
    images = sorted(
        inspection.images,
        key=lambda image: (image.created_at, image.id),
    )

    return InspectionResponse(
        id=inspection.id,
        visit_id=inspection.visit_id,
        inspection_date=inspection.inspection_date,
        notes=inspection.notes,
        created_at=inspection.created_at,
        updated_at=inspection.updated_at,
        image_count=len(images),
        images=(
            [image_schema(image) for image in images]
            if include_images
            else []
        ),
    )


def assessment_schema(assessment: VisitAssessment) -> AssessmentResponse:
    model = assessment.model

    return AssessmentResponse(
        id=assessment.id,
        visit_id=assessment.visit_id,
        aggregation_method=assessment.aggregation_method,
        assessed_class=assessment.assessed_class,
        aggregated_class_probability=assessment.aggregated_class_probability,
        class_probabilities=assessment.class_probabilities,
        class_counts=assessment.class_counts,
        image_count=assessment.image_count,
        successful_prediction_count=assessment.successful_prediction_count,
        image_agreement_ratio=assessment.image_agreement_ratio,
        evidence_status=assessment.evidence_status,
        evidence_notes=assessment.evidence_notes,
        model_name=None if model is None else model.name,
        model_version=None if model is None else model.version,
        created_at=assessment.created_at,
    )


def comparison_schema(comparison: TemporalComparison) -> ComparisonResponse:
    details = comparison.details or {}

    return ComparisonResponse(
        id=comparison.id,
        case_id=comparison.case_id,
        from_visit_id=comparison.from_visit_id,
        to_visit_id=comparison.to_visit_id,
        previous_visit_number=details.get("previous_visit_number"),
        current_visit_number=details.get("current_visit_number"),
        prediction_consistency=comparison.prediction_consistency,
        probability_similarity=comparison.probability_similarity,
        previous_class=comparison.previous_class,
        current_class=comparison.current_class,
        progression_status=comparison.progression_status,
        progression_supported=comparison.progression_supported,
        methodology=comparison.methodology,
        details=details,
        created_at=comparison.created_at,
    )


def visit_schema(
    visit: Visit,
    include_images: bool,
) -> VisitResponse:
    images = sorted(
        visit.images,
        key=lambda image: (image.created_at, image.id),
    )

    inspections = sorted(
        visit.inspections,
        key=lambda inspection: (
            inspection.inspection_date,
            inspection.created_at,
            inspection.id,
        ),
    )

    return VisitResponse(
        id=visit.id,
        case_id=visit.case_id,
        visit_number=visit.visit_number,
        observed_at=visit.observed_at,
        notes=visit.notes,
        status=visit.status,
        created_at=visit.created_at,
        updated_at=visit.updated_at,
        image_count=len(images),
        assessment=(
            None
            if visit.assessment is None
            else assessment_schema(visit.assessment)
        ),
        comparison=(
            None
            if visit.comparison is None
            else comparison_schema(visit.comparison)
        ),
        inspections=[
            inspection_schema(
                inspection,
                include_images=include_images,
            )
            for inspection in inspections
        ],
        images=(
            [image_schema(image) for image in images]
            if include_images
            else None
        ),
    )


def advisory_schema(advisory: Advisory) -> AdvisoryResponse:
    return AdvisoryResponse(
        id=advisory.id,
        disease_class=advisory.disease_class,
        title=advisory.title,
        summary=advisory.summary,
        management_guidance=advisory.management_guidance,
        limitations=advisory.limitations,
        sources=[
            SourceReference.model_validate(source)
            for source in advisory.sources
        ],
        is_active=advisory.is_active,
        created_at=advisory.created_at,
        updated_at=advisory.updated_at,
    )


def evaluation_schema(run: EvaluationRun) -> EvaluationRunResponse:
    return EvaluationRunResponse(
        id=run.id,
        name=run.name,
        approach=run.approach,
        split_strategy=run.split_strategy,
        metrics=run.metrics,
        class_metrics=run.class_metrics,
        confusion_matrix=run.confusion_matrix,
        consistency=run.consistency,
        notes=run.notes,
        created_at=run.created_at,
    )
