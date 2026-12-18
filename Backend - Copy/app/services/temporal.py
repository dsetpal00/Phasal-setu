"""Cross-visit comparison.

Stable or changed refers only to the visit-level predicted class.
Probability similarity is cosine similarity in probability space.
Neither value is a severity score, and this module does not claim progression.
"""

from dataclasses import dataclass, field

import numpy as np

METHODOLOGY = (
    "Prediction consistency compares the visit-level class labels from the configured "
    "aggregation method. Probability similarity is the cosine similarity of the two "
    "aggregated class-probability vectors. These quantities describe prediction "
    "consistency only. They are not disease severity, and a change in label or "
    "probability does not establish that symptoms worsened or improved. No validated "
    "temporal progression model is configured, so progression_status is insufficient_evidence."
)


@dataclass
class AssessmentSnapshot:
    """The few assessment fields needed for a comparison."""

    evidence_status: str
    assessed_class: str | None
    class_probabilities: dict[str, float] | None
    aggregation_method: str


@dataclass
class TemporalResult:
    """Case-level comparison of two visit assessments."""

    prediction_consistency: str
    probability_similarity: float | None
    previous_class: str | None
    current_class: str | None
    progression_status: str
    progression_supported: bool
    methodology: str
    details: dict = field(default_factory=dict)


def cosine_similarity(left: dict[str, float], right: dict[str, float]) -> float | None:
    """Cosine similarity for two non-negative probability maps with the same labels."""
    if set(left) != set(right) or not left:
        return None
    keys = sorted(left)
    left_vector = np.array([left[key] for key in keys], dtype=np.float64)
    right_vector = np.array([right[key] for key in keys], dtype=np.float64)
    denominator = float(np.linalg.norm(left_vector) * np.linalg.norm(right_vector))
    if denominator == 0.0:
        return 0.0
    value = float(np.dot(left_vector, right_vector) / denominator)
    return round(min(1.0, max(0.0, value)), 6)


def compare_assessments(previous: AssessmentSnapshot, current: AssessmentSnapshot) -> TemporalResult:
    """Compare two visit assessments without inferring biological progression."""
    if previous.evidence_status != "sufficient" or current.evidence_status != "sufficient":
        return TemporalResult(
            prediction_consistency="insufficient_evidence",
            probability_similarity=None,
            previous_class=previous.assessed_class,
            current_class=current.assessed_class,
            progression_status="insufficient_evidence",
            progression_supported=False,
            methodology=METHODOLOGY,
            details={"reason": "One or both visits lack sufficient aggregated evidence."},
        )
    if previous.assessed_class is None or current.assessed_class is None:
        consistency = "insufficient_evidence"
    elif previous.assessed_class == current.assessed_class:
        consistency = "stable"
    else:
        consistency = "changed"
    similarity = None
    label_mismatch = False
    if previous.class_probabilities and current.class_probabilities:
        similarity = cosine_similarity(previous.class_probabilities, current.class_probabilities)
        label_mismatch = similarity is None
    return TemporalResult(
        prediction_consistency=consistency,
        probability_similarity=similarity,
        previous_class=previous.assessed_class,
        current_class=current.assessed_class,
        progression_status="insufficient_evidence",
        progression_supported=False,
        methodology=METHODOLOGY,
        details={
            "reason": "Visit-level class labels were compared.",
            "label_set_mismatch": label_mismatch,
            "previous_aggregation_method": previous.aggregation_method,
            "current_aggregation_method": current.aggregation_method,
        },
    )


class ConsistencyTemporalAnalyzer:
    """Current temporal implementation. A future validated model can replace this object."""

    validated_progression = False

    def compare(self, previous: AssessmentSnapshot, current: AssessmentSnapshot) -> TemporalResult:
        result = compare_assessments(previous, current)
        if result.progression_supported or result.progression_status != "insufficient_evidence":
            raise RuntimeError("This analyzer is not allowed to report disease progression.")
        return result


def build_temporal_analyzer(settings) -> ConsistencyTemporalAnalyzer:
    """Return the temporal analyzer. A configured path is not treated as a trained model."""
    if settings.temporal_model_path.strip():
        # The interface is ready for a later model. Until one is registered, do not invent progression.
        import logging

        logging.getLogger(__name__).warning(
            "TEMPORAL_MODEL_PATH is set, but no validated temporal model is registered. "
            "Comparisons report prediction consistency only."
        )
    return ConsistencyTemporalAnalyzer()
