# Architecture

The API is one FastAPI process with a SQLite file and a local image directory. Routes validate input and call services. Services own transactions and authorization. The inference object is created once at startup and stored on `app.state`.

## Request path

```text
HTTP route
  -> Pydantic schema
  -> current-user dependency
  -> service (ownership, files, aggregation, comparison)
  -> SQLAlchemy models
  -> response schema
```

Routes do not call TensorFlow directly. `analyze_visit` asks the injected backend to predict. Tests replace `app.state.inference` with a scripted backend. Production uses `build_inference_backend`, which returns either a loaded Keras model or an unavailable backend.

## Three analytical layers

| Layer | Written by | Table | Meaning |
| --- | --- | --- | --- |
| Image prediction | inference on one file | `image_predictions` | Class, class probability, full probability vector, model version |
| Visit assessment | mean probability or majority vote | `visit_assessments` | One class for the visit, agreement among images, evidence status |
| Temporal comparison | previous analyzed visit vs current visit | `temporal_comparisons` | `stable`, `changed`, or `insufficient_evidence` |

`aggregated_class_probability` is the aggregated probability of the chosen class. `probability_similarity` is cosine similarity between two aggregated vectors. Neither field is severity. `progression_status` is constrained in the database to `insufficient_evidence`, and `progression_supported` is constrained to false. A future validated temporal model can be added by implementing the same comparison result and migrating those constraints. `build_temporal_analyzer` is the extension point. A path in `TEMPORAL_MODEL_PATH` is ignored until that model exists, and the API continues to report consistency only.

## Modules

- `app/api` — authentication, cases, visits, uploads, analysis, advisories, analytics, model status
- `app/services/aggregation.py` — pure aggregators, no database access
- `app/services/temporal.py` — pure comparison of two assessment snapshots
- `app/services/image_service.py` — format, size, and readability checks, then a generated filename under `storage/<user>/<case>/<visit>/`
- `app/ml/preprocess.py` — RGB load, OpenCV resize, `rescale_01` or Keras-style `[-1, 1]` scaling
- `app/ml/factory.py` — load the Keras file once and lock batch prediction
- `app/evaluation` — accuracy, macro precision, macro recall, macro F1, confusion matrix, consecutive prediction consistency, and sequence-level splits

## Transactions and files

Visit numbers use the next integer for the case and a unique `(case_id, visit_number)` constraint. A conflict retries.

Image bytes are written only after Pillow can decode them. If the database commit fails, those new files are deleted. Invalid files in a multi-file upload are returned in `rejected` and are not stored. If every file is invalid, the response is 422.

Analysis calls the model before it deletes previous results. If inference throws, nothing is replaced and the visit stays `open`. A successful run writes predictions, the assessment, and, when an earlier analyzed visit exists, the comparison, then commits.

## Security

- Passwords are bcrypt hashes. Tokens and passwords are not written to logs.
- Access tokens carry `sub` and `jti`. Logout stores `jti` in `revoked_tokens`.
- Protected queries filter by `owner_id`. A foreign identifier returns 404.
- Stored paths are relative. Resolution rejects `..` and paths outside `STORAGE_DIR`.
- Uploads are limited by byte size, pixel count, and image count. JPEG and PNG only.
- `SECRET_KEY` comes from the environment. The placeholder in `.env.example` will not boot the API.

## Research data versus field data

Farmer cases are whatever the account uploads. The ETH Zurich longitudinal wheat set (12,520 RGB images, 1,032 leaf time series, principally brown rust, yellow rust, and Septoria tritici blotch) is an offline evaluation source. Its split unit is the leaf sequence, not the image. `app/evaluation/splitting.py` keeps every `sequence_id` wholly in train or wholly in test. Evaluation rows live in `evaluation_runs` and are exposed as research metrics, not as a live accuracy number for a farmer's case.
