# Database

SQLite through SQLAlchemy 2. Create or update the schema with:

```powershell
alembic upgrade head
```

The migration is `alembic/versions/143bb870dbe1_initial_schema.py`. Tests call `metadata.create_all` on a temporary database instead of Alembic. Foreign keys are enabled on each SQLite connection.

Image bytes are not columns. `leaf_images.relative_path` points at a file under the storage directory.

## Entity relationship

```mermaid
erDiagram
    users ||--o{ disease_cases : owns
    users ||--o{ revoked_tokens : revokes
    disease_cases ||--o{ visits : contains
    visits ||--o{ leaf_images : includes
    leaf_images ||--o| image_predictions : "image result"
    ml_models ||--o{ image_predictions : produced
    visits ||--o| visit_assessments : "visit result"
    ml_models ||--o{ visit_assessments : versioned
    disease_cases ||--o{ temporal_comparisons : "case result"
    visits ||--o| temporal_comparisons : "current visit"
    visits ||--o{ temporal_comparisons : "previous visit"
    advisories {
        string disease_class
        string title
        json sources
    }
    evaluation_runs {
        string approach
        json metrics
    }
```

## Tables

| Table | Role | Important constraints |
| --- | --- | --- |
| `users` | Accounts | unique email, unique username |
| `revoked_tokens` | Logout denylist | unique `jti`, cascade with user |
| `disease_cases` | One monitored disease instance | unique `case_code`, status `active` or `archived` |
| `visits` | One observation session | unique `(case_id, visit_number)`, status `open` or `analyzed` |
| `leaf_images` | Photograph metadata | cascade with visit |
| `ml_models` | Classifier version actually used | unique `(name, version)` |
| `image_predictions` | One current result per image | unique `image_id`, confidence null or in `[0, 1]` |
| `visit_assessments` | Aggregated visit result | unique `visit_id`, evidence `sufficient` or `insufficient` |
| `temporal_comparisons` | Comparison into one visit | unique `to_visit_id`, progression fixed as insufficient |
| `advisories` | General guidance and sources | unique `disease_class` |
| `evaluation_runs` | Offline research metrics | not tied to a farmer case |

Deleting a case at the database level cascades to visits, images, predictions, assessments, and comparisons. The API archives cases instead of deleting them.

## How a follow-up visit is stored

Visit 1 stores one `image_predictions` row per photograph and one `visit_assessments` row. It has no temporal row, because there is no earlier analyzed visit.

Visit 2 stores its own image predictions and its own assessment. It also stores one `temporal_comparisons` row whose `from_visit_id` is visit 1 and whose `to_visit_id` is visit 2. The comparison copies the two class labels and the probability similarity. It does not copy a severity or a progression score.

`prediction_consistency` is `stable` when both visits have sufficient evidence and the same assessed class, `changed` when the classes differ, and `insufficient_evidence` when either visit cannot support a class.
