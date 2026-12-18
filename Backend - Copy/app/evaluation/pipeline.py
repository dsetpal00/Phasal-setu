"""Group supplied predictions for offline evaluation. No predictions are invented."""

import pandas as pd

from app.evaluation.metrics import classification_metrics, consecutive_consistency
from app.ml.base import argmax_label
from app.services.aggregation import get_aggregator


def _require_columns(frame: pd.DataFrame, columns: list[str]) -> None:
    missing = [column for column in columns if column not in frame.columns]
    if missing:
        raise ValueError(f"Missing columns: {', '.join(missing)}")


def evaluate_single_image(frame: pd.DataFrame, labels: list[str] | None = None) -> dict:
    """Evaluate one prediction per row."""
    _require_columns(frame, ["y_true", "y_pred"])
    metrics = classification_metrics(frame["y_true"].astype(str).tolist(), frame["y_pred"].astype(str).tolist(), labels)
    return {"approach": "single_image", "split_strategy": "not_applicable", **metrics, "consistency": None}


def evaluate_visit_aggregation(frame: pd.DataFrame, method: str = "mean_probability") -> dict:
    """Aggregate rows that share group_id, then score the aggregated class against y_true."""
    _require_columns(frame, ["group_id", "y_true"])
    probability_columns = [column for column in frame.columns if column.startswith("p_")]
    y_true: list[str] = []
    y_pred: list[str] = []
    aggregator = get_aggregator(method)
    for _group_id, group in frame.groupby("group_id", sort=False):
        truths = group["y_true"].astype(str).unique().tolist()
        if len(truths) != 1:
            raise ValueError("Each group_id must have one visit-level y_true value.")
        if probability_columns:
            vectors = []
            for _index, row in group.iterrows():
                vectors.append({column[2:]: float(row[column]) for column in probability_columns})
            result = aggregator.aggregate(vectors)
            if result.assessed_class is None:
                continue
            predicted = result.assessed_class
        else:
            _require_columns(group, ["y_pred"])
            counts: dict[str, int] = {}
            for label in group["y_pred"].astype(str):
                counts[label] = counts.get(label, 0) + 1
            ranking = sorted(counts.items(), key=lambda item: (-item[1], item[0]))
            if len(ranking) > 1 and ranking[0][1] == ranking[1][1]:
                continue
            predicted = ranking[0][0]
        y_true.append(truths[0])
        y_pred.append(predicted)
    if not y_true:
        raise ValueError("No group produced an unambiguous aggregated class.")
    metrics = classification_metrics(y_true, y_pred)
    return {
        "approach": "visit_aggregation",
        "split_strategy": "group_id",
        "aggregation_method": method,
        **metrics,
        "consistency": None,
        "groups_scored": len(y_true),
    }


def evaluate_temporal(frame: pd.DataFrame) -> dict:
    """Score row predictions and compute consecutive consistency inside each sequence."""
    _require_columns(frame, ["sequence_id", "visit_index", "y_true", "y_pred"])
    ordered = frame.sort_values(["sequence_id", "visit_index"])
    metrics = classification_metrics(ordered["y_true"].astype(str).tolist(), ordered["y_pred"].astype(str).tolist())
    per_sequence = []
    ratios = []
    for sequence_id, group in ordered.groupby("sequence_id", sort=False):
        result = consecutive_consistency(group["y_pred"].astype(str).tolist())
        result["sequence_id"] = str(sequence_id)
        per_sequence.append(result)
        if result["consistency_ratio"] is not None:
            ratios.append(result["consistency_ratio"])
    overall = None if not ratios else round(sum(ratios) / len(ratios), 6)
    return {
        "approach": "temporal",
        "split_strategy": "sequence_id",
        **metrics,
        "consistency": {
            "mean_consecutive_consistency": overall,
            "sequences": per_sequence,
            "note": "Consecutive consistency is not a progression or severity measure.",
        },
    }


def probability_argmax_frame(frame: pd.DataFrame) -> pd.DataFrame:
    """Add y_pred from p_* columns when a caller has probabilities but no class column."""
    columns = [column for column in frame.columns if column.startswith("p_")]
    if not columns:
        return frame
    predictions = []
    for _index, row in frame.iterrows():
        predictions.append(argmax_label({column[2:]: float(row[column]) for column in columns}))
    updated = frame.copy()
    updated["y_pred"] = predictions
    return updated
