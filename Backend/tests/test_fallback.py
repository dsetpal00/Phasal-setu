"""Kindwise backup check: runs only for low-confidence images and never breaks analysis."""

from pathlib import Path
from types import SimpleNamespace

import httpx

from app.ml.base import PredictionOutcome
from app.services import fallback_service as fb

LABELS = ["Brown_Rust", "Healthy", "Septoria", "Yellow_Rust"]


def settings(**over):
    base = dict(
        kindwise_api_key="test-key",
        kindwise_fallback_enabled=True,
        kindwise_api_url="https://example.invalid/identification",
        kindwise_timeout_seconds=1.0,
        fallback_confidence_threshold=0.75,
    )
    base.update(over)
    return SimpleNamespace(**base)


def local(label, confidence):
    rest = (1 - confidence) / 3
    probs = {name: (confidence if name == label else rest) for name in LABELS}
    return PredictionOutcome("success", label, confidence, probs, None)


def kindwise(*suggestions):
    return {"result": {"disease": {"suggestions": [{"name": n, "probability": p} for n, p in suggestions]}}}


def test_name_mapping():
    assert fb.map_kindwise_name("Wheat stripe rust") == "yellow_rust"
    assert fb.map_kindwise_name("Puccinia triticina (leaf rust)") == "brown_rust"
    assert fb.map_kindwise_name("Septoria leaf blotch") == "septoria"
    assert fb.map_kindwise_name("Powdery mildew") is None


def test_build_outcome_maps_and_normalises():
    out = fb.build_outcome(kindwise(("Stripe rust", 0.82), ("Powdery mildew", 0.1)), LABELS)
    assert out.predicted_class == "Yellow_Rust"
    assert out.confidence == 0.82
    assert abs(sum(out.probabilities.values()) - 1) < 1e-4


def test_build_outcome_unmappable_returns_none():
    assert fb.build_outcome(kindwise(("Powdery mildew", 0.9)), LABELS) is None


def test_confident_local_result_never_calls_kindwise(monkeypatch):
    monkeypatch.setattr(fb, "_identify", lambda *a: (_ for _ in ()).throw(AssertionError("called")))
    out = fb.refine_outcomes(settings(), [local("Healthy", 0.95)], [Path("x.jpg")], LABELS)
    assert out[0].predicted_class == "Healthy"


def test_low_confidence_uses_kindwise(monkeypatch):
    monkeypatch.setattr(fb, "_identify", lambda s, p: kindwise(("Yellow rust", 0.9)))
    out = fb.refine_outcomes(settings(), [local("Healthy", 0.4)], [Path("x.jpg")], LABELS)
    assert out[0].predicted_class == "Yellow_Rust"


def test_kindwise_failure_keeps_local_result(monkeypatch):
    def boom(*a):
        raise httpx.ConnectError("down")

    monkeypatch.setattr(fb, "_identify", boom)
    out = fb.refine_outcomes(settings(), [local("Septoria", 0.4)], [Path("x.jpg")], LABELS)
    assert out[0].predicted_class == "Septoria"


def test_disabled_without_key(monkeypatch):
    monkeypatch.setattr(fb, "_identify", lambda *a: (_ for _ in ()).throw(AssertionError("called")))
    out = fb.refine_outcomes(settings(kindwise_api_key=""), [local("Healthy", 0.3)], [Path("x.jpg")], LABELS)
    assert out[0].predicted_class == "Healthy"
