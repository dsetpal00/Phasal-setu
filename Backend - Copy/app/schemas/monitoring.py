
"""Case, visit, inspection, image, assessment, and comparison schemas.

confidence and aggregated_class_probability are classification probabilities.
They are not disease severity and they are not progression scores.
"""

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class CaseCreate(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    location_label: str | None = Field(default=None, max_length=160)
    variety: str | None = Field(default=None, max_length=80)


class CaseUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    location_label: str | None = Field(default=None, max_length=160)
    variety: str | None = Field(default=None, max_length=80)


class CaseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    case_code: str
    title: str
    description: str | None
    location_label: str | None
    crop: str
    variety: str | None
    status: str
    created_at: datetime
    updated_at: datetime
    archived_at: datetime | None


class VisitCreate(BaseModel):
    observed_at: datetime | None = None
    notes: str | None = Field(default=None, max_length=2000)


class InspectionCreate(BaseModel):
    inspection_date: date
    notes: str | None = Field(default=None, max_length=2000)


class PredictionResponse(BaseModel):
    id: str
    image_id: str
    predicted_class: str | None
    confidence: float | None = Field(
        description="Probability of the predicted class. Not a severity score."
    )
    probabilities: dict[str, float] | None
    status: str
    error_message: str | None
    model_name: str
    model_version: str
    created_at: datetime


class ImageResponse(BaseModel):
    id: str
    visit_id: str
    inspection_id: str
    original_filename: str
    content_type: str
    image_format: str
    size_bytes: int
    width: int
    height: int
    sha256: str
    created_at: datetime
    prediction: PredictionResponse | None = None


class RejectedUpload(BaseModel):
    filename: str
    reason: str


class UploadResponse(BaseModel):
    accepted: list[ImageResponse]
    rejected: list[RejectedUpload]


class InspectionResponse(BaseModel):
    id: str
    visit_id: str
    inspection_date: date
    notes: str | None
    created_at: datetime
    updated_at: datetime
    image_count: int = 0
    images: list[ImageResponse] = Field(default_factory=list)


class AssessmentResponse(BaseModel):
    id: str
    visit_id: str
    aggregation_method: str
    assessed_class: str | None
    aggregated_class_probability: float | None = Field(
        description="Probability of the aggregated class. Not disease severity."
    )
    class_probabilities: dict[str, float] | None
    class_counts: dict[str, int] | None
    image_count: int
    successful_prediction_count: int
    image_agreement_ratio: float | None = Field(
        description="Share of successful images whose class matches the visit class."
    )
    evidence_status: str
    evidence_notes: str
    model_name: str | None
    model_version: str | None
    created_at: datetime


class ComparisonResponse(BaseModel):
    id: str
    case_id: str
    from_visit_id: str
    to_visit_id: str
    previous_visit_number: int | None
    current_visit_number: int | None
    prediction_consistency: str = Field(
        description="stable, changed, or insufficient_evidence. Not progression."
    )
    probability_similarity: float | None = Field(
        description="Cosine similarity of aggregated probability vectors. Not severity."
    )
    previous_class: str | None
    current_class: str | None
    progression_status: str
    progression_supported: bool
    methodology: str
    details: dict
    created_at: datetime


class VisitResponse(BaseModel):
    id: str
    case_id: str
    visit_number: int
    observed_at: datetime
    notes: str | None
    status: str
    created_at: datetime
    updated_at: datetime
    image_count: int = 0
    assessment: AssessmentResponse | None = None
    comparison: ComparisonResponse | None = None
    inspections: list[InspectionResponse] = Field(default_factory=list)
    images: list[ImageResponse] | None = None


class AnalysisResponse(BaseModel):
    visit: VisitResponse
    assessment: AssessmentResponse
    comparison: ComparisonResponse | None
    predictions: list[PredictionResponse]


class TimelinePoint(BaseModel):
    visit_id: str
    visit_number: int
    observed_at: datetime
    evidence_status: str | None
    assessed_class: str | None
    aggregated_class_probability: float | None
    prediction_consistency: str | None
    probability_similarity: float | None
    progression_status: str | None


class TimelineResponse(BaseModel):
    case_id: str
    points: list[TimelinePoint]


class HistoryResponse(BaseModel):
    case: CaseResponse
    visits: list[VisitResponse]
