# API

Base path: `/api/v1`

OpenAPI: `/docs`

Health, unauthenticated:

```http
GET /health
```

```json
{"status": "ok", "database": "ok", "model_available": false}
```

Errors use one shape:

```json
{"error": {"code": "not_found", "message": "Case was not found."}}
```

Missing authentication is 401. Another user's case, visit, or image is 404. A missing trained model is 503 with code `model_unavailable`.

List responses that can grow use `items`, `total`, `page`, and `page_size`. Visit history is returned in full, in visit-number order.

## Authentication

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | Create an account and return a bearer token |
| POST | `/auth/login` | Login with username or email |
| POST | `/auth/logout` | Revoke the current token |
| GET | `/auth/me` | Current profile |
| PATCH | `/users/me` | Update `full_name` |

Register:

```json
{
  "email": "farmer@example.com",
  "username": "farmer",
  "password": "secret123",
  "full_name": "Test Farmer"
}
```

Response `201`:

```json
{
  "access_token": "<jwt>",
  "token_type": "bearer",
  "expires_in": 43200,
  "user": {
    "id": "uuid",
    "email": "farmer@example.com",
    "username": "farmer",
    "full_name": "Test Farmer",
    "is_active": true,
    "created_at": "2026-12-02T12:00:00Z"
  }
}
```

Later requests:

```http
Authorization: Bearer <jwt>
```

## Cases and visits

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/cases` | Create a case. The server assigns `case_code` such as `WDM-1A2B3C4D` |
| GET | `/cases` | Page of the caller's cases. Optional `status=active` or `archived` |
| GET | `/cases/{case_id}` | One case |
| PATCH | `/cases/{case_id}` | Title, description, location label, variety |
| POST | `/cases/{case_id}/archive` | Stop new visits. History remains readable |
| GET | `/cases/{case_id}/history` | Case plus every visit, image, prediction, assessment, and comparison |
| GET | `/cases/{case_id}/timeline` | Compact series for a chart |
| GET | `/cases/{case_id}/comparisons` | Stored temporal comparisons |
| GET | `/cases/{case_id}/stats` | Counts and the latest assessment |
| GET | `/cases/{case_id}/advisory` | Guidance for the latest sufficient assessment, or `available: false` |
| POST | `/cases/{case_id}/visits` | Next visit number |
| GET | `/cases/{case_id}/visits` | All visits in order |
| GET | `/visits/{visit_id}` | One visit, including images |
| GET | `/visits/{visit_id}/assessment` | Visit assessment only |
| GET | `/visits/{visit_id}/comparison` | Comparison of this visit with the previous analyzed visit |

Create a visit:

```json
{"observed_at": "2026-12-02T09:30:00Z", "notes": "After rainfall"}
```

`observed_at` may be omitted. The server then uses the current UTC time.

## Images and analysis

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/visits/{visit_id}/images` | Multipart field `files`, repeated for several photographs |
| GET | `/visits/{visit_id}/images` | Metadata |
| GET | `/images/{image_id}` | One image's metadata |
| GET | `/images/{image_id}/file` | Authenticated preview |
| GET | `/images/{image_id}/prediction` | Image-level result |
| POST | `/visits/{visit_id}/analyze` | Predict, aggregate, and compare |

Upload response `201` when at least one file is stored. `422` when none are stored:

```json
{
  "accepted": [
    {
      "id": "uuid",
      "visit_id": "uuid",
      "original_filename": "leaf.png",
      "content_type": "image/png",
      "image_format": "PNG",
      "size_bytes": 180,
      "width": 32,
      "height": 40,
      "sha256": "<64 hex characters>",
      "created_at": "2026-12-02T12:00:00Z",
      "prediction": null
    }
  ],
  "rejected": [
    {"filename": "notes.txt", "reason": "The file is not a readable JPEG or PNG image."}
  ]
}
```

Analysis response, abbreviated:

```json
{
  "visit": {"id": "uuid", "visit_number": 2, "status": "analyzed"},
  "predictions": [
    {
      "image_id": "uuid",
      "predicted_class": "leaf_rust",
      "confidence": 0.8,
      "probabilities": {"leaf_rust": 0.8, "healthy": 0.2},
      "status": "success",
      "model_name": "wheat-disease-cnn",
      "model_version": "2026-01"
    }
  ],
  "assessment": {
    "aggregation_method": "mean_probability",
    "assessed_class": "leaf_rust",
    "aggregated_class_probability": 0.7,
    "class_probabilities": {"leaf_rust": 0.7, "healthy": 0.3},
    "image_count": 2,
    "successful_prediction_count": 2,
    "image_agreement_ratio": 1.0,
    "evidence_status": "sufficient",
    "evidence_notes": "Aggregated 2 image predictions by mean class probability."
  },
  "comparison": {
    "prediction_consistency": "stable",
    "probability_similarity": 0.99,
    "previous_class": "leaf_rust",
    "current_class": "leaf_rust",
    "progression_status": "insufficient_evidence",
    "progression_supported": false,
    "methodology": "Prediction consistency compares the visit-level class labels..."
  }
}
```

`confidence` and `aggregated_class_probability` are class probabilities. The first visit has `"comparison": null`.

## Advisory, analytics, and model status

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/advisories` | Optional `disease_class`. `Leaf Rust` matches `leaf_rust` |
| GET | `/advisories/{advisory_id}` | One guidance record and its sources |
| GET | `/analytics/summary` | Caller-owned counts |
| GET | `/analytics/disease-distribution` | Latest case class, visit classes, and image classes, kept separate |
| GET | `/analytics/activity` | Recent visits |
| GET | `/analytics/model-performance` | Latest offline evaluation per approach, or `available: false` |
| GET | `/models/current` | Whether a trained model is loaded, plus its label list |
| GET | `/evaluation/runs` | Read-only list of stored research runs |

There is no API for submitting evaluation numbers. Those rows are written by `python -m app.evaluation --persist`.

Summary:

```json
{
  "case_count": 1,
  "active_case_count": 1,
  "visit_count": 2,
  "image_count": 3,
  "analyzed_visit_count": 2
}
```

Case advisory when a class is known:

```json
{
  "available": true,
  "disease_class": "leaf_rust",
  "reason": null,
  "advisory": {
    "title": "Leaf rust (brown rust)",
    "management_guidance": "...",
    "limitations": "This application does not choose a fungicide or a dose...",
    "sources": [
      {
        "name": "CIMMYT field identification guide",
        "url": "https://rusttracker.cimmyt.org/wp-content/uploads/2011/11/CIMMYT_Wheat_Diseases_Pests_ID_GUide.pdf",
        "citation": "CIMMYT. Wheat Disease and Pests: A Guide for Field Identification. Leaf rust section."
      }
    ]
  }
}
```
