"""Pure tests for aggregation, temporal rules, preprocessing, and evaluation."""

from io import BytesIO
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from PIL import Image

from app.evaluation.metrics import classification_metrics, compare_approaches, consecutive_consistency
from app.evaluation.pipeline import evaluate_temporal, evaluate_visit_aggregation
from app.evaluation.splitting import assert_no_sequence_leakage, split_sequences
from app.ml.preprocess import preprocess_array
from app.services.aggregation import get_aggregator
from app.services.temporal import AssessmentSnapshot, compare_assessments


def test_mean_aggregation_and_majority_tie():
    mean = get_aggregator("mean_probability").aggregate(
        [
            {"leaf_rust": 0.8, "healthy": 0.2},
            {"leaf_rust": 0.7, "healthy": 0.3},
            {"leaf_rust": 0.1, "healthy": 0.9},
        ]
    )
    assert mean.assessed_class == "leaf_rust"
    assert mean.evidence_status == "sufficient"
    assert mean.image_agreement_ratio == round(2 / 3, 6)
    assert mean.class_probabilities["leaf_rust"] == round((0.8 + 0.7 + 0.1) / 3, 6)

    tie = get_aggregator("mean_probability").aggregate([{"leaf_rust": 0.5, "healthy": 0.5}])
    assert tie.assessed_class is None
    assert tie.evidence_status == "insufficient"

    vote = get_aggregator("majority_vote").aggregate(
        [{"a": 0.9, "b": 0.1}, {"a": 0.2, "b": 0.8}]
    )
    assert vote.evidence_status == "insufficient"
    assert vote.assessed_class is None


def test_temporal_comparison_never_reports_progression():
    previous = AssessmentSnapshot("sufficient", "leaf_rust", {"leaf_rust": 0.8, "healthy": 0.2}, "mean_probability")
    same = AssessmentSnapshot("sufficient", "leaf_rust", {"leaf_rust": 0.6, "healthy": 0.4}, "mean_probability")
    stable = compare_assessments(previous, same)
    assert stable.prediction_consistency == "stable"
    assert stable.progression_status == "insufficient_evidence"
    assert stable.progression_supported is False
    assert stable.probability_similarity is not None

    changed = compare_assessments(
        previous,
        AssessmentSnapshot("sufficient", "healthy", {"leaf_rust": 0.2, "healthy": 0.8}, "mean_probability"),
    )
    assert changed.prediction_consistency == "changed"
    assert changed.progression_status == "insufficient_evidence"

    missing = compare_assessments(
        previous,
        AssessmentSnapshot("insufficient", None, None, "mean_probability"),
    )
    assert missing.prediction_consistency == "insufficient_evidence"
    assert "severity" in missing.methodology.lower()


def test_preprocess_scales_and_resizes(tmp_path: Path):
    image = Image.new("RGB", (16, 20), (255, 0, 0))
    array = np.asarray(image)
    scaled = preprocess_array(array, 8, "rescale_01")
    assert scaled.shape == (8, 8, 3)
    assert scaled.dtype == np.float32
    assert float(scaled.max()) <= 1.0
    centered = preprocess_array(array, 8, "mobilenet_v2")
    assert float(centered.min()) >= -1.0
    assert float(centered.max()) <= 1.0
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    assert buffer.getvalue()[:8] == b"\x89PNG\r\n\x1a\n"


def test_sequence_split_has_no_leakage_and_metrics_are_computed():
    sequence_ids = ["leaf-1"] * 3 + ["leaf-2"] * 2 + ["leaf-3"] * 4 + ["leaf-4"] * 1
    train_ids, test_ids = split_sequences(sequence_ids, test_size=0.25, seed=7)
    assert_no_sequence_leakage(train_ids, test_ids)
    assert train_ids | test_ids == {"leaf-1", "leaf-2", "leaf-3", "leaf-4"}
    with pytest.raises(ValueError):
        assert_no_sequence_leakage({"leaf-1"}, {"leaf-1"})

    metrics = classification_metrics(["a", "a", "b", "b"], ["a", "b", "b", "b"], ["a", "b"])
    assert metrics["accuracy"] == 0.75
    assert metrics["confusion_matrix"]["labels"] == ["a", "b"]
    assert len(metrics["confusion_matrix"]["matrix"]) == 2
    consistency = consecutive_consistency(["a", "a", "b"])
    assert consistency["pairs"] == 2
    assert consistency["stable_pairs"] == 1
    assert "progression" not in consistency["note"].lower()

    frame = pd.DataFrame(
        {
            "group_id": ["v1", "v1", "v2"],
            "y_true": ["leaf_rust", "leaf_rust", "healthy"],
            "p_leaf_rust": [0.8, 0.7, 0.2],
            "p_healthy": [0.2, 0.3, 0.8],
        }
    )
    aggregated = evaluate_visit_aggregation(frame)
    assert aggregated["groups_scored"] == 2
    assert aggregated["accuracy"] == 1.0

    temporal = pd.DataFrame(
        {
            "sequence_id": ["s1", "s1", "s2", "s2"],
            "visit_index": [1, 2, 1, 2],
            "y_true": ["a", "a", "b", "b"],
            "y_pred": ["a", "a", "b", "a"],
        }
    )
    temporal_result = evaluate_temporal(temporal)
    assert temporal_result["consistency"]["sequences"][0]["consistency_ratio"] == 1.0
    side_by_side = compare_approaches(metrics, temporal_result, "temporal")
    assert "progression" in side_by_side["note"]
