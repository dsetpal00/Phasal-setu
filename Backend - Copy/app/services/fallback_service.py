"""Backup disease check through the Kindwise crop.health API.

The trained Keras model always runs first. Only for an image where the model is
not confident enough does the backend ask Kindwise. Everything happens inside
the backend: the API key stays in .env and the frontend never sees which engine
produced a result. If Kindwise is not configured, is down, or gives an answer
that cannot be mapped onto our classes, the local model's result is kept.
"""

import base64
import logging
from pathlib import Path

import httpx

from app.ml.base import PredictionOutcome, argmax_label
from app.services.paths import normalize_class_key

logger = logging.getLogger(__name__)

_MAX_SIDE = 1600  # longest edge sent to Kindwise; keeps uploads small and fast

# Kindwise disease name (lower case) contains ... -> our class key.
# Order matters: the first match wins.
_NAME_RULES: list[tuple[tuple[str, ...], str]] = [
    (("yellow rust", "stripe rust", "striiformis"), "yellow_rust"),
    (("brown rust", "leaf rust", "triticina", "puccinia recondita"), "brown_rust"),
    (("septoria", "speckled leaf blotch", "tritici blotch", "zymoseptoria"), "septoria"),
    (("healthy",), "healthy"),
]


def fallback_enabled(settings) -> bool:
    return bool(settings.kindwise_api_key.strip()) and settings.kindwise_fallback_enabled


def map_kindwise_name(name: str) -> str | None:
    """Translate a Kindwise disease name into one of our class keys, or None."""
    lowered = (name or "").strip().lower()
    for needles, key in _NAME_RULES:
        if any(needle in lowered for needle in needles):
            return key
    return None


def _encode_image(path: Path) -> str:
    """Return the image as base64 JPEG, downscaled if it is very large."""
    from io import BytesIO

    from PIL import Image

    with Image.open(path) as image:
        rgb = image.convert("RGB")
        rgb.thumbnail((_MAX_SIDE, _MAX_SIDE))
        buffer = BytesIO()
        rgb.save(buffer, format="JPEG", quality=90)
    return base64.b64encode(buffer.getvalue()).decode("ascii")


def build_outcome(payload: dict, labels: list[str]) -> PredictionOutcome | None:
    """Convert a Kindwise response into a PredictionOutcome over our class labels.

    Kindwise probabilities are not guaranteed to sum to 1 across our four classes,
    so the unexplained remainder is spread evenly over the classes it did not name.
    The reported confidence is Kindwise's own probability for the chosen class.
    """
    result = payload.get("result") or {}
    key_to_label = {normalize_class_key(label): label for label in labels}

    scores: dict[str, float] = {}
    for suggestion in (result.get("disease") or {}).get("suggestions") or []:
        key = map_kindwise_name(str(suggestion.get("name", "")))
        label = key_to_label.get(key) if key else None
        probability = suggestion.get("probability")
        if label is None or not isinstance(probability, (int, float)):
            continue
        scores[label] = max(scores.get(label, 0.0), float(probability))

    is_healthy = result.get("is_healthy") or {}
    healthy_label = key_to_label.get("healthy")
    if healthy_label and healthy_label not in scores and isinstance(is_healthy.get("probability"), (int, float)):
        if is_healthy.get("binary") is True:
            scores[healthy_label] = float(is_healthy["probability"])

    if not scores:
        return None
    total = sum(scores.values())
    others = [label for label in labels if label not in scores]
    probabilities = dict(scores)
    if total >= 1.0:
        probabilities = {label: value / total for label, value in scores.items()}
        probabilities.update({label: 0.0 for label in others})
    else:
        remainder = (1.0 - total) / len(others) if others else 0.0
        probabilities.update({label: remainder for label in others})
        if not others:
            probabilities = {label: value / total for label, value in scores.items()}
    chosen = argmax_label(probabilities)
    return PredictionOutcome(
        status="success",
        predicted_class=chosen,
        confidence=round(probabilities[chosen], 6),
        probabilities={label: round(value, 6) for label, value in probabilities.items()},
        error_message=None,
    )


def _identify(settings, path: Path) -> dict:
    response = httpx.post(
        settings.kindwise_api_url,
        headers={"Api-Key": settings.kindwise_api_key},
        json={"images": [_encode_image(path)]},
        timeout=settings.kindwise_timeout_seconds,
    )
    response.raise_for_status()
    return response.json()


def refine_outcomes(
    settings,
    outcomes: list[PredictionOutcome],
    paths: list[Path],
    labels: list[str],
) -> list[PredictionOutcome]:
    """Replace low-confidence local results with Kindwise results when possible."""
    if not fallback_enabled(settings):
        return outcomes
    refined: list[PredictionOutcome] = []
    for outcome, path in zip(outcomes, paths, strict=True):
        low = outcome.status == "success" and (outcome.confidence or 0.0) < settings.fallback_confidence_threshold
        if not low:
            refined.append(outcome)
            continue
        try:
            payload = _identify(settings, path)
            replacement = build_outcome(payload, labels)
        except Exception as exc:  # network, quota, auth, bad JSON: never break the analysis
            logger.warning("Kindwise fallback failed (%s); keeping the local result", type(exc).__name__)
            refined.append(outcome)
            continue
        if replacement is None:
            names = [s.get("name") for s in ((payload.get("result") or {}).get("disease") or {}).get("suggestions") or []]
            logger.warning("Kindwise fallback gave no usable class (names=%s); keeping the local result", names)
            refined.append(outcome)
            continue
        logger.info(
            "Fallback used: local %s %.2f -> %s %.2f",
            outcome.predicted_class,
            outcome.confidence or 0.0,
            replacement.predicted_class,
            replacement.confidence or 0.0,
        )
        refined.append(replacement)
    return refined
