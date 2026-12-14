"""Inference data types and the placeholder used when no trained model is configured."""

from dataclasses import dataclass, field

import numpy as np

from app.core.exceptions import ModelUnavailableError


@dataclass(frozen=True)
class ModelStatus:
    """Public description of the classifier that will serve predictions."""

    available: bool
    name: str
    version: str
    architecture: str
    framework: str
    class_labels: list[str]
    input_size: int
    preprocessing: str
    detail: str


@dataclass(frozen=True)
class PredictionOutcome:
    """One image-level inference result. Probabilities are class scores, not severity."""

    status: str
    predicted_class: str | None
    confidence: float | None
    probabilities: dict[str, float] | None
    error_message: str | None


def argmax_label(probabilities: dict[str, float]) -> str:
    """Choose the highest probability. Exact ties break alphabetically and are disclosed in docs."""
    ordered = sorted(probabilities.items(), key=lambda item: (-item[1], item[0]))
    return ordered[0][0]


def probabilities_from_vector(vector: np.ndarray, labels: list[str]) -> dict[str, float]:
    """Validate a model output vector and map it onto the configured class labels."""
    array = np.asarray(vector, dtype=np.float64).reshape(-1)
    if array.shape[0] != len(labels):
        raise ValueError("Model output length does not match the class-label file.")
    if not np.isfinite(array).all() or np.any(array < -1e-4) or float(array.sum()) <= 0:
        raise ValueError("Model output is not a usable probability vector.")
    array = np.clip(array, 0.0, None)
    array = array / float(array.sum())
    return {label: round(float(value), 6) for label, value in zip(labels, array, strict=True)}


class UnavailableInferenceBackend:
    """Reports that inference cannot run. It never returns a fabricated class."""

    def __init__(self, detail: str, settings) -> None:
        self._detail = detail
        self._settings = settings

    def status(self) -> ModelStatus:
        return ModelStatus(
            available=False,
            name=self._settings.model_name,
            version=self._settings.model_version,
            architecture=self._settings.model_architecture,
            framework="tensorflow",
            class_labels=[],
            input_size=self._settings.model_input_size,
            preprocessing=self._settings.model_preprocess,
            detail=self._detail,
        )

    def predict_batch(self, images: list[np.ndarray]) -> list[PredictionOutcome]:
        raise ModelUnavailableError(self._detail)
