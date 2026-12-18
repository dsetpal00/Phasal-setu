"""Advisory and analytics schemas."""

from datetime import datetime

from pydantic import BaseModel, Field


class SourceReference(BaseModel):
    name: str
    url: str
    citation: str


class AdvisoryResponse(BaseModel):
    id: str
    disease_class: str
    title: str
    summary: str
    management_guidance: str
    limitations: str
    sources: list[SourceReference]
    is_active: bool
    created_at: datetime
    updated_at: datetime


class CaseAdvisoryResponse(BaseModel):
    available: bool
    reason: str | None = None
    disease_class: str | None = None
    advisory: AdvisoryResponse | None = None


class SummaryResponse(BaseModel):
    case_count: int
    active_case_count: int
    visit_count: int
    image_count: int
    analyzed_visit_count: int


class DistributionResponse(BaseModel):
    cases_by_latest_assessment: dict[str, int]
    visit_assessments_by_class: dict[str, int]
    image_predictions_by_class: dict[str, int]


class ActivityItem(BaseModel):
    visit_id: str
    case_id: str
    case_code: str
    case_title: str
    visit_number: int
    observed_at: datetime
    visit_status: str
    assessed_class: str | None
    evidence_status: str | None


class CaseStatsResponse(BaseModel):
    case_id: str
    visit_count: int
    image_count: int
    analyzed_visit_count: int
    latest_assessed_class: str | None
    latest_evidence_status: str | None
    latest_prediction_consistency: str | None


class ModelInfoResponse(BaseModel):
    available: bool
    name: str
    version: str
    architecture: str
    framework: str
    class_labels: list[str]
    input_size: int
    preprocessing: str
    detail: str


class EvaluationRunResponse(BaseModel):
    id: str
    name: str
    approach: str
    split_strategy: str
    metrics: dict
    class_metrics: dict
    confusion_matrix: dict
    consistency: dict | None
    notes: str | None
    created_at: datetime


class ModelPerformanceResponse(BaseModel):
    available: bool
    message: str
    latest_by_approach: dict[str, EvaluationRunResponse] = Field(default_factory=dict)
