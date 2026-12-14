"""Shared pytest setup. Environment is set before the application is imported."""

import os
import tempfile
from io import BytesIO
from pathlib import Path

os.environ["SECRET_KEY"] = "test-secret-key-for-unit-tests-only"
os.environ["BCRYPT_ROUNDS"] = "4"
os.environ["ENV"] = "test"
os.environ["DATABASE_URL"] = "sqlite:///" + (Path(tempfile.gettempdir()) / "wdm_pytest_bootstrap.db").as_posix()
os.environ["STORAGE_DIR"] = str(Path(tempfile.gettempdir()) / "wdm_pytest_storage")
os.environ["MODEL_PATH"] = ""
os.environ["MODEL_LABELS_PATH"] = ""

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.core.config import get_settings
from app.db.base import Base
from app.db.session import init_engine, reset_engine
from app.main import create_app
from app.ml.base import ModelStatus, PredictionOutcome, argmax_label


class ScriptedInference:
    """Deterministic stand-in for the Keras model. Tests supply the probability vectors."""

    def __init__(self, script: list[dict[str, float]], labels: list[str] | None = None) -> None:
        self.script = script
        self.index = 0
        self.labels = labels or ["leaf_rust", "healthy"]

    def status(self) -> ModelStatus:
        return ModelStatus(
            available=True,
            name="mock-cnn",
            version="test-1",
            architecture="mock",
            framework="mock",
            class_labels=self.labels,
            input_size=32,
            preprocessing="rescale_01",
            detail="Mock inference for tests.",
        )

    def predict_batch(self, images) -> list[PredictionOutcome]:
        outcomes = []
        for _image in images:
            probabilities = self.script[self.index]
            self.index += 1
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


class FailingInference(ScriptedInference):
    def predict_batch(self, images):
        raise RuntimeError("inference exploded")


@pytest.fixture()
def client(tmp_path, monkeypatch):
    database = tmp_path / "test.db"
    monkeypatch.setenv("DATABASE_URL", "sqlite:///" + database.as_posix())
    monkeypatch.setenv("STORAGE_DIR", str(tmp_path / "storage"))
    monkeypatch.setenv("SECRET_KEY", "test-secret-key-for-unit-tests-only")
    monkeypatch.setenv("BCRYPT_ROUNDS", "4")
    get_settings.cache_clear()
    reset_engine()
    engine = init_engine()
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    application = create_app()
    with TestClient(application) as test_client:
        yield test_client
    reset_engine()
    get_settings.cache_clear()


def png_bytes(color=(20, 140, 60), size=(32, 40)) -> bytes:
    image = Image.new("RGB", size, color)
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


def register(client, username="farmer", email="farmer@example.com", password="secret123"):
    response = client.post(
        "/api/v1/auth/register",
        json={"email": email, "username": username, "password": password, "full_name": "Test Farmer"},
    )
    assert response.status_code == 201, response.text
    body = response.json()
    return body, {"Authorization": f"Bearer {body['access_token']}"}


def create_case(client, headers, title="North plot"):
    response = client.post("/api/v1/cases", headers=headers, json={"title": title, "location_label": "Field A"})
    assert response.status_code == 201, response.text
    return response.json()


def create_visit(client, headers, case_id, notes="weekly check"):
    response = client.post(f"/api/v1/cases/{case_id}/visits", headers=headers, json={"notes": notes})
    assert response.status_code == 201, response.text
    return response.json()


def upload(client, headers, visit_id, files):
    response = client.post(f"/api/v1/visits/{visit_id}/images", headers=headers, files=files)
    return response
