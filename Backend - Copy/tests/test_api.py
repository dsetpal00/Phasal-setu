"""API tests for authentication, monitoring, analysis, and access control."""

import app.db.session as db_session
from app.db.models import EvaluationRun, ImagePrediction, LeafImage, Visit, VisitAssessment
from tests.conftest import (
    FailingInference,
    ScriptedInference,
    create_case,
    create_visit,
    png_bytes,
    register,
    upload,
)


def test_register_login_profile_and_logout(client):
    body, headers = register(client)
    assert body["user"]["username"] == "farmer"
    assert "hashed_password" not in body["user"]

    duplicate = client.post(
        "/api/v1/auth/register",
        json={"email": "farmer@example.com", "username": "other", "password": "secret123"},
    )
    assert duplicate.status_code == 409

    bad_login = client.post("/api/v1/auth/login", json={"username": "farmer", "password": "wrong-password"})
    assert bad_login.status_code == 401

    login = client.post("/api/v1/auth/login", json={"username": "Farmer@Example.com", "password": "secret123"})
    assert login.status_code == 200
    token = login.json()["access_token"]
    auth = {"Authorization": f"Bearer {token}"}

    missing = client.get("/api/v1/auth/me")
    assert missing.status_code == 401

    profile = client.patch("/api/v1/users/me", headers=auth, json={"full_name": "Updated Name"})
    assert profile.status_code == 200
    assert profile.json()["full_name"] == "Updated Name"

    assert client.post("/api/v1/auth/logout", headers=auth).status_code == 204
    assert client.get("/api/v1/auth/me", headers=auth).status_code == 401
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 200


def test_case_visit_numbering_archive_and_pagination(client):
    _body, headers = register(client)
    first = create_case(client, headers, "Plot 1")
    create_case(client, headers, "Plot 2")
    create_case(client, headers, "Plot 3")
    page = client.get("/api/v1/cases", headers=headers, params={"page": 1, "page_size": 2})
    assert page.status_code == 200
    assert page.json()["total"] == 3
    assert len(page.json()["items"]) == 2

    created = create_visit(client, headers, first["id"])
    follow_up = create_visit(client, headers, first["id"])
    assert created["visit_number"] == 1
    assert follow_up["visit_number"] == 2
    listed = client.get(f"/api/v1/cases/{first['id']}/visits", headers=headers)
    assert [item["visit_number"] for item in listed.json()] == [1, 2]

    updated = client.patch(
        f"/api/v1/cases/{first['id']}",
        headers=headers,
        json={"description": "monitored row"},
    )
    assert updated.status_code == 200
    assert updated.json()["description"] == "monitored row"

    archived = client.post(f"/api/v1/cases/{first['id']}/archive", headers=headers)
    assert archived.status_code == 200
    assert archived.json()["status"] == "archived"
    blocked = client.post(f"/api/v1/cases/{first['id']}/visits", headers=headers, json={})
    assert blocked.status_code == 409
    history = client.get(f"/api/v1/cases/{first['id']}/history", headers=headers)
    assert history.status_code == 200
    assert len(history.json()["visits"]) == 2


def test_upload_validation_metadata_and_safe_paths(client):
    _body, headers = register(client)
    case = create_case(client, headers)
    visit = create_visit(client, headers, case["id"])
    rejected = upload(
        client,
        headers,
        visit["id"],
        [
            ("files", ("notes.txt", b"hello", "text/plain")),
            ("files", ("broken.jpg", b"not-an-image", "image/jpeg")),
        ],
    )
    assert rejected.status_code == 422
    assert rejected.json()["accepted"] == []
    assert len(rejected.json()["rejected"]) == 2

    from app.core.config import get_settings

    get_settings().max_upload_bytes = 20
    too_big = upload(client, headers, visit["id"], [("files", ("big.png", png_bytes(), "image/png"))])
    assert too_big.status_code == 422
    get_settings().max_upload_bytes = 8 * 1024 * 1024

    stored = upload(
        client,
        headers,
        visit["id"],
        [
            ("files", ("../../secret.png", png_bytes(), "image/png")),
            ("files", ("bad.jpg", b"still-not-an-image", "image/jpeg")),
        ],
    )
    assert stored.status_code == 201, stored.text
    body = stored.json()
    assert len(body["accepted"]) == 1
    assert len(body["rejected"]) == 1
    image = body["accepted"][0]
    assert image["width"] == 32
    assert image["height"] == 40
    assert image["image_format"] == "PNG"
    assert len(image["sha256"]) == 64
    assert ".." not in image["original_filename"]
    preview = client.get(f"/api/v1/images/{image['id']}/file", headers=headers)
    assert preview.status_code == 200
    assert preview.headers["content-type"].startswith("image/png")
    assert preview.content[:8] == b"\x89PNG\r\n\x1a\n"

    db = db_session.session_factory()()
    try:
        row = db.get(LeafImage, image["id"])
        assert row.relative_path.startswith(row.visit.case.owner_id)
        assert ".." not in row.relative_path
        assert (get_settings().storage_path / row.relative_path).is_file()
    finally:
        db.close()


def test_mock_prediction_aggregation_and_unavailable_model(client):
    _body, headers = register(client)
    case = create_case(client, headers)
    visit = create_visit(client, headers, case["id"])
    uploaded = upload(
        client,
        headers,
        visit["id"],
        [
            ("files", ("a.png", png_bytes((10, 20, 30)), "image/png")),
            ("files", ("b.png", png_bytes((30, 20, 10)), "image/png")),
        ],
    )
    assert uploaded.status_code == 201

    unavailable = client.post(f"/api/v1/visits/{visit['id']}/analyze", headers=headers)
    assert unavailable.status_code == 503
    assert unavailable.json()["error"]["code"] == "model_unavailable"
    db = db_session.session_factory()()
    try:
        assert db.query(ImagePrediction).count() == 0
        assert db.query(VisitAssessment).count() == 0
    finally:
        db.close()

    client.app.state.inference = ScriptedInference(
        [
            {"leaf_rust": 0.8, "healthy": 0.2},
            {"leaf_rust": 0.6, "healthy": 0.4},
        ]
    )
    analyzed = client.post(f"/api/v1/visits/{visit['id']}/analyze", headers=headers)
    assert analyzed.status_code == 200, analyzed.text
    payload = analyzed.json()
    assert payload["assessment"]["assessed_class"] == "leaf_rust"
    assert payload["assessment"]["aggregation_method"] == "mean_probability"
    assert payload["assessment"]["class_probabilities"]["leaf_rust"] == 0.7
    assert payload["assessment"]["image_agreement_ratio"] == 1.0
    assert payload["assessment"]["evidence_status"] == "sufficient"
    assert payload["comparison"] is None
    assert len(payload["predictions"]) == 2
    assert all(item["model_version"] == "test-1" for item in payload["predictions"])
    assert "severity" not in payload["assessment"]["evidence_notes"].lower()

    closed = upload(client, headers, visit["id"], [("files", ("c.png", png_bytes(), "image/png"))])
    assert closed.status_code == 409

    prediction = client.get(f"/api/v1/images/{payload['predictions'][0]['image_id']}/prediction", headers=headers)
    assert prediction.status_code == 200
    assert prediction.json()["predicted_class"] == "leaf_rust"


def test_follow_up_comparison_does_not_claim_progression(client):
    _body, headers = register(client)
    case = create_case(client, headers)
    first = create_visit(client, headers, case["id"])
    upload(client, headers, first["id"], [("files", ("a.png", png_bytes(), "image/png"))])
    client.app.state.inference = ScriptedInference([{"leaf_rust": 0.75, "healthy": 0.25}])
    assert client.post(f"/api/v1/visits/{first['id']}/analyze", headers=headers).status_code == 200

    second = create_visit(client, headers, case["id"])
    upload(client, headers, second["id"], [("files", ("b.png", png_bytes((1, 2, 3)), "image/png"))])
    client.app.state.inference = ScriptedInference([{"leaf_rust": 0.7, "healthy": 0.3}])
    stable = client.post(f"/api/v1/visits/{second['id']}/analyze", headers=headers)
    assert stable.status_code == 200, stable.text
    comparison = stable.json()["comparison"]
    assert comparison["prediction_consistency"] == "stable"
    assert comparison["probability_similarity"] == 1.0 or comparison["probability_similarity"] > 0.99
    assert comparison["progression_status"] == "insufficient_evidence"
    assert comparison["progression_supported"] is False
    assert "severity" in comparison["methodology"].lower()

    third = create_visit(client, headers, case["id"])
    upload(client, headers, third["id"], [("files", ("c.png", png_bytes((4, 5, 6)), "image/png"))])
    client.app.state.inference = ScriptedInference([{"leaf_rust": 0.1, "healthy": 0.9}])
    changed = client.post(f"/api/v1/visits/{third['id']}/analyze", headers=headers)
    assert changed.json()["comparison"]["prediction_consistency"] == "changed"
    assert changed.json()["comparison"]["progression_status"] == "insufficient_evidence"

    history = client.get(f"/api/v1/cases/{case['id']}/history", headers=headers).json()
    assert [item["visit_number"] for item in history["visits"]] == [1, 2, 3]
    timeline = client.get(f"/api/v1/cases/{case['id']}/timeline", headers=headers).json()
    assert [point["prediction_consistency"] for point in timeline["points"]] == [None, "stable", "changed"]
    comparisons = client.get(f"/api/v1/cases/{case['id']}/comparisons", headers=headers)
    assert comparisons.status_code == 200
    assert len(comparisons.json()) == 2


def test_tie_is_insufficient_evidence(client):
    _body, headers = register(client)
    case = create_case(client, headers)
    visit = create_visit(client, headers, case["id"])
    upload(client, headers, visit["id"], [("files", ("a.png", png_bytes(), "image/png"))])
    client.app.state.inference = ScriptedInference([{"healthy": 0.5, "leaf_rust": 0.5}])
    analyzed = client.post(f"/api/v1/visits/{visit['id']}/analyze", headers=headers)
    assessment = analyzed.json()["assessment"]
    assert assessment["evidence_status"] == "insufficient"
    assert assessment["assessed_class"] is None
    advisory = client.get(f"/api/v1/cases/{case['id']}/advisory", headers=headers)
    assert advisory.status_code == 200
    assert advisory.json()["available"] is False


def test_advisory_analytics_and_ownership(client):
    _owner, headers = register(client)
    _other, other_headers = register(client, "other", "other@example.com")
    case = create_case(client, headers)
    visit = create_visit(client, headers, case["id"])
    uploaded = upload(client, headers, visit["id"], [("files", ("a.png", png_bytes(), "image/png"))])
    image_id = uploaded.json()["accepted"][0]["id"]
    client.app.state.inference = ScriptedInference([{"leaf_rust": 0.9, "healthy": 0.1}])
    assert client.post(f"/api/v1/visits/{visit['id']}/analyze", headers=headers).status_code == 200

    for path in [
        f"/api/v1/cases/{case['id']}",
        f"/api/v1/cases/{case['id']}/history",
        f"/api/v1/visits/{visit['id']}",
        f"/api/v1/images/{image_id}",
        f"/api/v1/images/{image_id}/file",
    ]:
        assert client.get(path, headers=other_headers).status_code == 404
    assert client.post(f"/api/v1/visits/{visit['id']}/analyze", headers=other_headers).status_code == 404

    advisories = client.get("/api/v1/advisories", headers=headers, params={"disease_class": "Leaf Rust"})
    assert advisories.status_code == 200
    assert advisories.json()["total"] == 1
    assert "dose" in advisories.json()["items"][0]["limitations"].lower()
    case_advice = client.get(f"/api/v1/cases/{case['id']}/advisory", headers=headers).json()
    assert case_advice["available"] is True
    assert case_advice["disease_class"] == "leaf_rust"
    assert case_advice["advisory"]["sources"]

    summary = client.get("/api/v1/analytics/summary", headers=headers).json()
    assert summary == {
        "case_count": 1,
        "active_case_count": 1,
        "visit_count": 1,
        "image_count": 1,
        "analyzed_visit_count": 1,
    }
    distribution = client.get("/api/v1/analytics/disease-distribution", headers=headers).json()
    assert distribution["cases_by_latest_assessment"]["leaf_rust"] == 1
    assert distribution["image_predictions_by_class"]["leaf_rust"] == 1
    activity = client.get("/api/v1/analytics/activity", headers=headers).json()
    assert activity["total"] == 1
    stats = client.get(f"/api/v1/cases/{case['id']}/stats", headers=headers).json()
    assert stats["latest_assessed_class"] == "leaf_rust"
    model = client.get("/api/v1/models/current", headers=headers)
    assert model.status_code == 200
    assert model.json()["available"] is True
    other_summary = client.get("/api/v1/analytics/summary", headers=other_headers).json()
    assert other_summary["case_count"] == 0


def test_inference_failure_rolls_back_predictions(client):
    _body, headers = register(client)
    case = create_case(client, headers)
    visit = create_visit(client, headers, case["id"])
    upload(client, headers, visit["id"], [("files", ("a.png", png_bytes(), "image/png"))])
    client.app.state.inference = FailingInference([])
    failed = client.post(f"/api/v1/visits/{visit['id']}/analyze", headers=headers)
    assert failed.status_code == 502
    assert failed.json()["error"]["code"] == "inference_failed"
    db = db_session.session_factory()()
    try:
        assert db.query(ImagePrediction).count() == 0
        stored = db.get(Visit, visit["id"])
        assert stored.status == "open"
        assert stored.assessment is None
    finally:
        db.close()


def test_health_and_research_metrics_are_separate(client):
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["database"] == "ok"
    assert health.json()["model_available"] is False
    _body, headers = register(client)
    empty = client.get("/api/v1/analytics/model-performance", headers=headers).json()
    assert empty["available"] is False

    from app.db.models import EvaluationRun

    db = db_session.session_factory()()
    try:
        db.add(
            EvaluationRun(
                name="unit",
                approach="single_image",
                split_strategy="sequence_level",
                metrics={"accuracy": 0.5, "macro_precision": 0.5, "macro_recall": 0.5, "macro_f1": 0.5},
                class_metrics={},
                confusion_matrix={"labels": ["a"], "matrix": [[1]]},
                consistency=None,
                notes="synthetic research fixture",
            )
        )
        db.commit()
    finally:
        db.close()
    stored = client.get("/api/v1/analytics/model-performance", headers=headers).json()
    assert stored["available"] is True
    assert "offline" in stored["message"].lower()
    assert stored["latest_by_approach"]["single_image"]["metrics"]["accuracy"] == 0.5
