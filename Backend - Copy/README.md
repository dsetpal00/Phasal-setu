# Wheat Disease Monitoring API

Backend for an AI-based, multi-image, longitudinal wheat disease monitoring system. A farmer opens a case, adds visits, and uploads wheat-leaf photographs. Each photograph can receive its own classifier result. Those results are aggregated into one visit assessment. Later visits are compared with earlier visit assessments.

Three results stay separate throughout the database and the API:

1. **Image prediction** — class and probability vector for one photograph.
2. **Visit assessment** — one aggregated result for every successful photograph in that visit.
3. **Temporal comparison** — whether the visit-level class is stable or changed relative to the previous analyzed visit.

Classification probability is stored as a probability. It is not a severity score. A class change is stored as prediction consistency. It is not a claim that the disease worsened or improved. Until a validated temporal model is supplied, `progression_status` is `insufficient_evidence`.

The repository does not contain a trained network and does not invent predictions. If no model file is configured, analysis returns HTTP 503 with code `model_unavailable`.

## Stack

- Python 3.11
- FastAPI and OpenAPI at `/docs`
- SQLite and SQLAlchemy 2
- Alembic migrations
- JWT access tokens, bcrypt password hashes, logout revocation
- Pillow and OpenCV for image checks and resizing
- Pandas and scikit-learn for offline evaluation
- TensorFlow, installed separately, only when a real Keras model is ready

TensorFlow is listed in `requirements-ml.txt` rather than the base file so the API and tests can run on a normal machine before the trained weights exist.

## Layout

```text
app/api/            HTTP routes
app/services/       case, visit, image, aggregation, temporal, advisory, analytics
app/db/             SQLAlchemy models and session
app/ml/             preprocessing and the replaceable inference backend
app/evaluation/     offline sequence-safe metrics
app/schemas/        request and response models
alembic/            database migrations
data/               advisory records and an example label file
tests/              pytest suite, with a mock classifier
docs/               architecture, schema, API, and model integration
storage/            uploaded images (created at runtime, not stored in SQLite)
```

## Setup

From the project directory:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

Edit `.env` and replace `SECRET_KEY` with a unique string of at least 16 characters. The API refuses to start while the example secret is still in place.

Create the database:

```powershell
alembic upgrade head
```

Start the API:

```powershell
uvicorn app.main:app --reload
```

- Interactive docs: http://127.0.0.1:8000/docs
- Health check: http://127.0.0.1:8000/health

A React app on `http://localhost:3000` or `http://localhost:5173` is allowed by the default CORS setting. Send `Authorization: Bearer <access_token>` on protected routes.

## Tests

```powershell
pytest
```

The suite uses a temporary SQLite file and a scripted inference double. It does not load TensorFlow. It covers registration, ownership, visits, upload rejection, mock prediction, aggregation, follow-up comparison, advisories, analytics, rollback when inference fails, every OpenAPI route, and the foreign keys from user to case, visit, image, prediction, assessment, and comparison.

## Model and evaluation

- How to connect a trained Keras model: [docs/MODEL_INTEGRATION.md](docs/MODEL_INTEGRATION.md)
- Schema and ER diagram: [docs/DATABASE.md](docs/DATABASE.md)
- Endpoint list and sample payloads: [docs/API.md](docs/API.md)
- Module boundaries: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

Offline evaluation, including sequence-level splitting for the ETH Zurich leaf time series (12,520 images in 1,032 sequences):

```powershell
python -m app.evaluation --manifest sequences.csv
python -m app.evaluation --predictions scores.csv --approach single_image
```

`sequences.csv` needs a `sequence_id` column. Images from one leaf sequence must not be split across train and test.

## Assumptions

- One account owns a case. Another account receives 404 for that case, its visits, and its images.
- A visit accepts photographs only while it is open. Analysis closes it. A later observation is a new visit.
- Re-running analysis replaces that visit's predictions, assessment, and outgoing comparison.
- The default visit aggregation is the mean of the class-probability vectors. `majority_vote` is available for experiments.
- An exact tie at visit level is `insufficient` evidence, and no class is assigned.
- Advisory text is general and source-backed. It does not prescribe a pesticide dose.
- Research metrics are written by the offline command and are labeled separately from farmer-facing predictions.
