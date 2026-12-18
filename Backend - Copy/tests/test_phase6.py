"""Confirm every documented route responds and the foreign keys match the design."""

from sqlalchemy import inspect

import app.db.session as db_session
from tests.conftest import ScriptedInference, create_case, create_visit, png_bytes, register, upload


def test_every_openapi_route_responds(client):
    """Call each route once and fail if OpenAPI contains a route this walk missed."""
    called: set[tuple[str, str]] = set()

    def hit(method: str, template: str, path: str, expected: int, **kwargs):
        response = client.request(method, path, **kwargs)
        assert response.status_code == expected, f"{method} {path} -> {response.status_code} {response.text}"
        called.add((method.lower(), template))
        return response

    hit("GET", "/", "/", 200)
    hit("GET", "/health", "/health", 200)

    body, headers = register(client, username="phase6", email="phase6@example.com")
    called.add(("post", "/api/v1/auth/register"))
    token = body["access_token"]
    login = hit(
        "POST",
        "/api/v1/auth/login",
        "/api/v1/auth/login",
        200,
        json={"username": "phase6", "password": "secret123"},
    )
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    hit("GET", "/api/v1/auth/me", "/api/v1/auth/me", 200, headers=headers)
    hit("PATCH", "/api/v1/users/me", "/api/v1/users/me", 200, headers=headers, json={"full_name": "Phase Six"})

    case = create_case(client, headers, "Phase 6 plot")
    called.add(("post", "/api/v1/cases"))
    case_id = case["id"]
    hit("GET", "/api/v1/cases", "/api/v1/cases", 200, headers=headers)
    hit("GET", "/api/v1/cases/{case_id}", f"/api/v1/cases/{case_id}", 200, headers=headers)
    hit(
        "PATCH",
        "/api/v1/cases/{case_id}",
        f"/api/v1/cases/{case_id}",
        200,
        headers=headers,
        json={"variety": "HD 3086"},
    )

    first = create_visit(client, headers, case_id)
    called.add(("post", "/api/v1/cases/{case_id}/visits"))
    hit("GET", "/api/v1/cases/{case_id}/visits", f"/api/v1/cases/{case_id}/visits", 200, headers=headers)
    hit("GET", "/api/v1/visits/{visit_id}", f"/api/v1/visits/{first['id']}", 200, headers=headers)

    stored = upload(client, headers, first["id"], [("files", ("leaf.png", png_bytes(), "image/png"))])
    assert stored.status_code == 201
    called.add(("post", "/api/v1/visits/{visit_id}/images"))
    image_id = stored.json()["accepted"][0]["id"]
    hit("GET", "/api/v1/visits/{visit_id}/images", f"/api/v1/visits/{first['id']}/images", 200, headers=headers)
    hit("GET", "/api/v1/images/{image_id}", f"/api/v1/images/{image_id}", 200, headers=headers)
    hit("GET", "/api/v1/images/{image_id}/file", f"/api/v1/images/{image_id}/file", 200, headers=headers)
    hit("GET", "/api/v1/models/current", "/api/v1/models/current", 200, headers=headers)

    client.app.state.inference = ScriptedInference([{"leaf_rust": 0.8, "healthy": 0.2}])
    analyzed = hit(
        "POST",
        "/api/v1/visits/{visit_id}/analyze",
        f"/api/v1/visits/{first['id']}/analyze",
        200,
        headers=headers,
    )
    assert analyzed.json()["comparison"] is None
    hit(
        "GET",
        "/api/v1/images/{image_id}/prediction",
        f"/api/v1/images/{image_id}/prediction",
        200,
        headers=headers,
    )
    hit(
        "GET",
        "/api/v1/visits/{visit_id}/assessment",
        f"/api/v1/visits/{first['id']}/assessment",
        200,
        headers=headers,
    )

    second = create_visit(client, headers, case_id)
    upload(client, headers, second["id"], [("files", ("leaf-2.png", png_bytes((8, 8, 8)), "image/png"))])
    client.app.state.inference = ScriptedInference([{"leaf_rust": 0.66, "healthy": 0.34}])
    hit(
        "POST",
        "/api/v1/visits/{visit_id}/analyze",
        f"/api/v1/visits/{second['id']}/analyze",
        200,
        headers=headers,
    )
    comparison = hit(
        "GET",
        "/api/v1/visits/{visit_id}/comparison",
        f"/api/v1/visits/{second['id']}/comparison",
        200,
        headers=headers,
    )
    assert comparison.json()["prediction_consistency"] == "stable"
    assert comparison.json()["progression_status"] == "insufficient_evidence"

    hit("GET", "/api/v1/cases/{case_id}/history", f"/api/v1/cases/{case_id}/history", 200, headers=headers)
    hit("GET", "/api/v1/cases/{case_id}/timeline", f"/api/v1/cases/{case_id}/timeline", 200, headers=headers)
    hit("GET", "/api/v1/cases/{case_id}/comparisons", f"/api/v1/cases/{case_id}/comparisons", 200, headers=headers)
    advice = hit("GET", "/api/v1/cases/{case_id}/advisory", f"/api/v1/cases/{case_id}/advisory", 200, headers=headers)
    assert advice.json()["available"] is True
    hit("GET", "/api/v1/cases/{case_id}/stats", f"/api/v1/cases/{case_id}/stats", 200, headers=headers)

    advisories = hit("GET", "/api/v1/advisories", "/api/v1/advisories", 200, headers=headers)
    advisory_id = advisories.json()["items"][0]["id"]
    hit("GET", "/api/v1/advisories/{advisory_id}", f"/api/v1/advisories/{advisory_id}", 200, headers=headers)
    hit("GET", "/api/v1/analytics/summary", "/api/v1/analytics/summary", 200, headers=headers)
    hit(
        "GET",
        "/api/v1/analytics/disease-distribution",
        "/api/v1/analytics/disease-distribution",
        200,
        headers=headers,
    )
    hit("GET", "/api/v1/analytics/activity", "/api/v1/analytics/activity", 200, headers=headers)
    hit(
        "GET",
        "/api/v1/analytics/model-performance",
        "/api/v1/analytics/model-performance",
        200,
        headers=headers,
    )
    hit("GET", "/api/v1/evaluation/runs", "/api/v1/evaluation/runs", 200, headers=headers)

    extra = create_case(client, headers, "To archive")
    hit(
        "POST",
        "/api/v1/cases/{case_id}/archive",
        f"/api/v1/cases/{extra['id']}/archive",
        200,
        headers=headers,
    )
    hit("POST", "/api/v1/auth/logout", "/api/v1/auth/logout", 204, headers=headers)
    assert token

    documented = set()
    for path, operations in client.app.openapi()["paths"].items():
        for method in operations:
            if method in {"get", "post", "patch", "put", "delete"}:
                documented.add((method, path))
    assert called == documented


def test_foreign_keys_link_the_monitoring_chain(client):
    """User, case, visit, image, prediction, assessment, and comparison stay related."""
    inspector = inspect(db_session.engine)
    found = {
        table: {
            (tuple(fk["constrained_columns"]), fk["referred_table"])
            for fk in inspector.get_foreign_keys(table)
        }
        for table in inspector.get_table_names()
    }
    assert (("owner_id",), "users") in found["disease_cases"]
    assert (("case_id",), "disease_cases") in found["visits"]
    assert (("visit_id",), "visits") in found["leaf_images"]
    assert (("image_id",), "leaf_images") in found["image_predictions"]
    assert (("model_id",), "ml_models") in found["image_predictions"]
    assert (("visit_id",), "visits") in found["visit_assessments"]
    assert (("case_id",), "disease_cases") in found["temporal_comparisons"]
    assert (("from_visit_id",), "visits") in found["temporal_comparisons"]
    assert (("to_visit_id",), "visits") in found["temporal_comparisons"]
    assert (("user_id",), "users") in found["revoked_tokens"]

    def unique_columns(table: str) -> set[tuple[str, ...]]:
        columns = {
            tuple(item["column_names"])
            for item in inspector.get_unique_constraints(table)
        }
        columns.update(
            tuple(item["column_names"])
            for item in inspector.get_indexes(table)
            if item.get("unique")
        )
        return columns

    visit_uniques = unique_columns("visits")
    prediction_uniques = unique_columns("image_predictions")
    assessment_uniques = unique_columns("visit_assessments")
    assert ("case_id", "visit_number") in visit_uniques
    assert ("image_id",) in prediction_uniques
    assert ("visit_id",) in assessment_uniques
