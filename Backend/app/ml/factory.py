"""Build the inference backend. TensorFlow is imported only when a model file is configured."""

import json
import logging
import threading
from pathlib import Path

import numpy as np

from app.core.exceptions import ModelUnavailableError
from app.ml.base import (
    ModelStatus,
    PredictionOutcome,
    UnavailableInferenceBackend,
    argmax_label,
    probabilities_from_vector,
)

logger = logging.getLogger(__name__)


class KerasInferenceBackend:
    """Runs a saved Keras classifier. The network must output class probabilities."""

    def __init__(self, settings, class_labels: list[str], weights_path) -> None:
        self._settings = settings
        self._labels = class_labels
        self._lock = threading.Lock()
        self._load_error: str | None = None
        self._model = None
        try:
            import tensorflow as tf

            self._model = tf.keras.models.load_model(weights_path, compile=False)
        except Exception:
            logger.exception("Trained model could not be loaded")
            self._load_error = "The trained model could not be loaded. See the server log for details."

    def status(self) -> ModelStatus:
        return ModelStatus(
            available=self._model is not None,
            name=self._settings.model_name,
            version=self._settings.model_version,
            architecture=self._settings.model_architecture,
            framework="tensorflow",
            class_labels=list(self._labels),
            input_size=self._settings.model_input_size,
            preprocessing=self._settings.model_preprocess,
            detail="Trained model is loaded." if self._model is not None else (self._load_error or "Model is not loaded."),
        )

    def predict_batch(self, images: list[np.ndarray]) -> list[PredictionOutcome]:
        if self._model is None:
            raise ModelUnavailableError(self._load_error or "The trained disease model is not available.")
        batch = np.stack(images).astype(np.float32)
        with self._lock:
            raw = self._model.predict(batch, verbose=0)
        raw = np.asarray(raw)
        if raw.ndim == 1:
            raw = raw.reshape(1, -1)
        if raw.shape[0] != len(images):
            raise RuntimeError("The model did not return one prediction per image.")
        outcomes: list[PredictionOutcome] = []
        for row in raw:
            probabilities = probabilities_from_vector(row, self._labels)
            label = argmax_label(probabilities)
            outcomes.append(
                PredictionOutcome(
                    status="success",
                    predicted_class=label,
                    confidence=probabilities[label],
                    probabilities=probabilities,
                    error_message=None,
                )
            )
        return outcomes

class TransformersHubBackend:
    """Hugging Face image-classification model, limited to its wheat classes."""

    def __init__(self, settings, repo: str) -> None:
        self._settings = settings
        self._lock = threading.Lock()
        self._model = None
        self._processor = None
        self._wheat_ids: list[int] = []
        self._labels: list[str] = []
        self._load_error: str | None = None
        try:
            import re

            from transformers import AutoImageProcessor, AutoModelForImageClassification

            self._processor = AutoImageProcessor.from_pretrained(repo)
            self._model = AutoModelForImageClassification.from_pretrained(repo).eval()
            for idx, name in sorted(self._model.config.id2label.items()):
                if "wheat" in name.lower():
                    key = re.sub(r"[^a-z0-9]+", "_", name.lower().replace("wheat", "")).strip("_")
                    self._wheat_ids.append(int(idx))
                    self._labels.append(key)
            if not self._wheat_ids:
                raise RuntimeError("This model has no wheat classes.")
        except Exception:
            logger.exception("Hub model could not be loaded")
            self._model = None
            self._load_error = "The hub model could not be loaded. See the server log for details."

    def status(self) -> ModelStatus:
        ok = self._model is not None
        return ModelStatus(
            available=ok,
            name=self._settings.model_name,
            version=self._settings.model_version,
            architecture=self._settings.model_architecture,
            framework="transformers",
            class_labels=list(self._labels),
            input_size=self._settings.model_input_size,
            preprocessing="Hugging Face image processor",
            detail="Trained model is loaded." if ok else (self._load_error or "Model is not loaded."),
        )

    def predict_batch(self, images: list[np.ndarray]) -> list[PredictionOutcome]:
        if self._model is None:
            raise ModelUnavailableError(self._load_error or "The disease model is not available.")
        import torch
        from PIL import Image

        outcomes: list[PredictionOutcome] = []
        with self._lock, torch.no_grad():
            for img in images:
                pil = Image.fromarray(np.clip(img, 0, 255).astype("uint8"))
                logits = self._model(**self._processor(images=pil, return_tensors="pt")).logits[0]
                probs = torch.softmax(logits[self._wheat_ids], dim=0).numpy()
                probabilities = probabilities_from_vector(probs, self._labels)
                label = argmax_label(probabilities)
                outcomes.append(PredictionOutcome("success", label, probabilities[label], probabilities, None))
        return outcomes

def _read_labels(path: Path) -> list[str] | None:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        logger.exception("Class-label file could not be read")
        return None
    if not isinstance(payload, list) or not payload or not all(isinstance(item, str) and item.strip() for item in payload):
        return None
    return [item.strip() for item in payload]



def build_inference_backend(settings):
    """Return a loaded Keras backend, or a placeholder that reports the model as unavailable."""
    if settings.model_hub_repo:
        hub = TransformersHubBackend(settings, settings.model_hub_repo)
        if hub.status().available:
            return hub
        return UnavailableInferenceBackend(hub.status().detail, settings)
    weights = settings.resolved_model_path
    labels_path = settings.resolved_labels_path
    if weights is None or labels_path is None:
        return UnavailableInferenceBackend(
            "Model weights and a class-label file are not configured.",
            settings,
        )
    if not weights.is_file() or not labels_path.is_file():
        return UnavailableInferenceBackend(
            "The configured model weights or class-label file was not found.",
            settings,
        )
    labels = _read_labels(labels_path)
    if labels is None:
        return UnavailableInferenceBackend(
            "The class-label file must be a JSON list of non-empty strings.",
            settings,
        )
    backend = KerasInferenceBackend(settings, labels, weights)
    if not backend.status().available:
        return UnavailableInferenceBackend(
            backend.status().detail,
            settings,
        )
    return backend
