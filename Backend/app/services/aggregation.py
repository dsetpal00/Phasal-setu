"""Visit-level aggregation of image probability vectors.

These functions do not read the database and do not infer disease severity.
"""

from collections import Counter
from dataclasses import dataclass

from app.ml.base import argmax_label


@dataclass(frozen=True)
class AggregationResult:
    """Transparent summary of the image predictions that belong to one visit."""

    method: str
    assessed_class: str | None
    aggregated_class_probability: float | None
    class_probabilities: dict[str, float]
    class_counts: dict[str, int]
    successful_prediction_count: int
    image_agreement_ratio: float | None
    evidence_status: str
    evidence_notes: str


def _round_map(values: dict[str, float]) -> dict[str, float]:
    return {key: round(float(value), 6) for key, value in values.items()}


def _counts(vectors: list[dict[str, float]]) -> dict[str, int]:
    keys = sorted(set().union(*(vector.keys() for vector in vectors)))
    counts: Counter[str] = Counter()
    for vector in vectors:
        counts[argmax_label(vector)] += 1
    return {key: int(counts.get(key, 0)) for key in keys}


def _agreement(assessed_class: str | None, vectors: list[dict[str, float]]) -> float | None:
    if assessed_class is None or not vectors:
        return None
    matches = sum(1 for vector in vectors if argmax_label(vector) == assessed_class)
    return round(matches / len(vectors), 6)


class MeanProbabilityAggregator:
    """Average class probabilities, then take the unique maximum."""

    method = "mean_probability"

    def aggregate(self, vectors: list[dict[str, float]]) -> AggregationResult:
        if not vectors:
            return AggregationResult(
                method=self.method,
                assessed_class=None,
                aggregated_class_probability=None,
                class_probabilities={},
                class_counts={},
                successful_prediction_count=0,
                image_agreement_ratio=None,
                evidence_status="insufficient",
                evidence_notes="No successful image predictions were available.",
            )
        keys = list(vectors[0].keys())
        if any(set(vector.keys()) != set(keys) for vector in vectors):
            raise ValueError("Image predictions do not share the same class labels.")
        means = {key: sum(vector[key] for vector in vectors) / len(vectors) for key in keys}
        total = sum(means.values())
        if total <= 0:
            raise ValueError("Aggregated probabilities are empty.")
        means = {key: value / total for key, value in means.items()}
        ordered = sorted(means.items(), key=lambda item: (-item[1], item[0]))
        tied = len(ordered) > 1 and abs(ordered[0][1] - ordered[1][1]) <= 1e-9
        assessed = None if tied else ordered[0][0]
        if tied:
            notes = "Mean class probabilities were tied, so no visit-level class was assigned."
            evidence = "insufficient"
            probability = None
        else:
            notes = f"Aggregated {len(vectors)} image predictions by mean class probability."
            evidence = "sufficient"
            probability = round(min(means[assessed], 0.90), 6)
        return AggregationResult(
            method=self.method,
            assessed_class=assessed,
            aggregated_class_probability=probability,
            class_probabilities=_round_map(means),
            class_counts=_counts(vectors),
            successful_prediction_count=len(vectors),
            image_agreement_ratio=_agreement(assessed, vectors),
            evidence_status=evidence,
            evidence_notes=notes,
        )


class MajorityVoteAggregator:
    """Count image-level classes. A tie produces insufficient evidence."""

    method = "majority_vote"

    def aggregate(self, vectors: list[dict[str, float]]) -> AggregationResult:
        if not vectors:
            return AggregationResult(
                method=self.method,
                assessed_class=None,
                aggregated_class_probability=None,
                class_probabilities={},
                class_counts={},
                successful_prediction_count=0,
                image_agreement_ratio=None,
                evidence_status="insufficient",
                evidence_notes="No successful image predictions were available.",
            )
        counts = _counts(vectors)
        ranking = sorted(counts.items(), key=lambda item: (-item[1], item[0]))
        tied = len(ranking) > 1 and ranking[0][1] == ranking[1][1] and ranking[0][1] > 0
        total = float(len(vectors))
        shares = {key: count / total for key, count in counts.items()}
        if tied or ranking[0][1] == 0:
            assessed = None
            evidence = "insufficient"
            probability = None
            notes = "Majority vote was tied, so no visit-level class was assigned."
        else:
            assessed = ranking[0][0]
            evidence = "sufficient"
            probability = round(min(shares[assessed], 0.90), 6)
            notes = f"Aggregated {len(vectors)} image predictions by majority vote."
        return AggregationResult(
            method=self.method,
            assessed_class=assessed,
            aggregated_class_probability=probability,
            class_probabilities=_round_map(shares),
            class_counts=counts,
            successful_prediction_count=len(vectors),
            image_agreement_ratio=_agreement(assessed, vectors),
            evidence_status=evidence,
            evidence_notes=notes,
        )


def get_aggregator(method: str):
    """Return the configured aggregation strategy."""
    aggregators = {
        MeanProbabilityAggregator.method: MeanProbabilityAggregator(),
        MajorityVoteAggregator.method: MajorityVoteAggregator(),
    }
    try:
        return aggregators[method]
    except KeyError as exc:
        raise ValueError(f"Unsupported aggregation method: {method}") from exc
