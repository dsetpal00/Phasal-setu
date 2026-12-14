"""Offline research metrics. These functions do not produce field predictions."""

from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)


def _labels(y_true: list[str], y_pred: list[str], labels: list[str] | None) -> list[str]:
    if labels is not None:
        return list(labels)
    return sorted(set(y_true) | set(y_pred))


def classification_metrics(y_true: list[str], y_pred: list[str], labels: list[str] | None = None) -> dict:
    """Compute accuracy, macro averages, class-wise scores, and a confusion matrix."""
    if len(y_true) != len(y_pred) or not y_true:
        raise ValueError("y_true and y_pred must be non-empty and the same length.")
    chosen = _labels(y_true, y_pred, labels)
    matrix = confusion_matrix(y_true, y_pred, labels=chosen).tolist()
    per_precision = precision_score(y_true, y_pred, labels=chosen, average=None, zero_division=0)
    per_recall = recall_score(y_true, y_pred, labels=chosen, average=None, zero_division=0)
    per_f1 = f1_score(y_true, y_pred, labels=chosen, average=None, zero_division=0)
    class_metrics = {}
    for index, label in enumerate(chosen):
        class_metrics[label] = {
            "precision": round(float(per_precision[index]), 6),
            "recall": round(float(per_recall[index]), 6),
            "f1": round(float(per_f1[index]), 6),
            "support": int(sum(1 for value in y_true if value == label)),
        }
    return {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 6),
        "macro_precision": round(float(precision_score(y_true, y_pred, labels=chosen, average="macro", zero_division=0)), 6),
        "macro_recall": round(float(recall_score(y_true, y_pred, labels=chosen, average="macro", zero_division=0)), 6),
        "macro_f1": round(float(f1_score(y_true, y_pred, labels=chosen, average="macro", zero_division=0)), 6),
        "class_metrics": class_metrics,
        "confusion_matrix": {"labels": chosen, "matrix": matrix},
    }


def consecutive_consistency(predictions: list[str]) -> dict:
    """Measure how often consecutive predictions in one sequence share a class.

    This is prediction consistency, not disease progression.
    """
    if len(predictions) < 2:
        return {
            "status": "insufficient_evidence",
            "pairs": 0,
            "stable_pairs": 0,
            "consistency_ratio": None,
            "note": "At least two ordered predictions are required.",
        }
    stable = sum(1 for left, right in zip(predictions, predictions[1:]) if left == right)
    pairs = len(predictions) - 1
    return {
        "status": "computed",
        "pairs": pairs,
        "stable_pairs": stable,
        "consistency_ratio": round(stable / pairs, 6),
        "note": "Consistency is the fraction of consecutive predictions with the same class.",
    }


def compare_approaches(single_image: dict, other: dict, other_name: str) -> dict:
    """Place two computed metric dictionaries side by side without ranking progression."""
    return {
        "single_image": single_image,
        other_name: other,
        "note": (
            "Differences in these classification metrics do not by themselves show that "
            "a temporal method measures disease progression or severity."
        ),
    }
