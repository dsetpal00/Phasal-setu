# Integrating the trained model

The API does not ship with weights and it does not invent a disease class. Until both files below exist, `GET /health` reports `"model_available": false` and `POST /api/v1/visits/{visit_id}/analyze` returns HTTP 503 with code `model_unavailable`. Uploads, cases, and visits still work.

## 1. Install TensorFlow

From the project directory, with the same virtual environment used to run the API:

```powershell
pip install -r requirements-ml.txt
```

TensorFlow is imported only when a weights file is configured. The test suite does not need it.

## 2. Export the trained network

Train and save a Keras model yourself, then point the API at that file. A typical save after training is:

```python
model.save("models/wheat_disease.keras")
```

The file may be a `.keras` archive or another format `tf.keras.models.load_model(..., compile=False)` can read.

The network must:

- Accept a batch of RGB images with shape `(batch, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE, 3)`.
- Apply the same scaling used in training. The API resizes with OpenCV and then scales:
  - `mobilenet_v2` and `efficientnet`: pixel / 127.5 - 1, the usual Keras `preprocess_input` range.
  - `rescale_01`: pixel / 255.
- Output one probability vector per image, already softmax-normalized. The vector length must equal the number of labels.
- Use class index `i` for the string at position `i` in the label file.

Negative values, a non-positive sum, or a length that does not match the label file are rejected. The API will not guess a class to fill the gap.

`data/class_labels.example.json` is only an example of the file shape. It is not evidence of what a particular training run learned. Do not set `MODEL_LABELS_PATH` to that file unless those strings, in that order, are exactly the model's outputs.

## 3. Write the label file

`models/class_labels.json`:

```json
["healthy", "leaf_rust", "stripe_rust", "septoria_tritici_blotch"]
```

Use the labels from the trained dataset. Any non-empty list is accepted. Advisory lookup normalizes names (`"Leaf Rust"` matches `leaf_rust`). If a predicted name has no advisory row, the case advisory endpoint returns `"available": false` and does not invent guidance. Add a matching object to `data/advisories.json` when you want guidance for a new class.

## 4. Configure the environment

In `.env`:

```text
MODEL_PATH=models/wheat_disease.keras
MODEL_LABELS_PATH=models/class_labels.json
MODEL_NAME=wheat-disease-cnn
MODEL_VERSION=2026-01
MODEL_ARCHITECTURE=MobileNetV2
MODEL_INPUT_SIZE=224
MODEL_PREPROCESS=mobilenet_v2
```

`MODEL_VERSION` is stored on every image prediction and visit assessment, so change it when the weights change.

Restart the process after editing `.env`. The model is loaded once at startup and reused for every request. Batch prediction is serialized with a lock so concurrent requests do not share a TensorFlow call.

## 5. Check that it loaded

```http
GET /health
GET /api/v1/models/current
```

A loaded model looks like:

```json
{
  "available": true,
  "name": "wheat-disease-cnn",
  "version": "2026-01",
  "architecture": "MobileNetV2",
  "framework": "tensorflow",
  "class_labels": ["healthy", "leaf_rust", "stripe_rust", "septoria_tritici_blotch"],
  "input_size": 224,
  "preprocessing": "mobilenet_v2",
  "detail": "Trained model is loaded."
}
```

If the path is missing, the JSON is invalid, or TensorFlow cannot read the file, the process still starts. `available` stays false, and the server log contains the load error. The response does not include the filesystem path.

Then create a case, a visit, upload one or more JPEG or PNG leaves, and call `POST /api/v1/visits/{visit_id}/analyze`. Each stored image gets its own prediction. The visit gets one aggregated assessment. A second analyzed visit gets a temporal comparison. That comparison can say the predicted class is stable or changed. It will still report `progression_status: "insufficient_evidence"`.

## 6. What this integration does not do

`TEMPORAL_MODEL_PATH` is reserved. Setting it does not load a progression model and does not change the comparison result. A later model can replace `ConsistencyTemporalAnalyzer` in `app/services/temporal.py`. Reporting a real progression status also requires a migration: the database currently allows only `insufficient_evidence`, and `progression_supported` must be false.

Changing the aggregation method does not require a new network. Set `AGGREGATION_METHOD` to `mean_probability` (the default) or `majority_vote`, then restart.

## 7. Offline evaluation

Score a model on a manifest that has one row per image and a `sequence_id` for the leaf time series. The ETH Zurich set has 12,520 images in 1,032 sequences; keep every sequence entirely in train or entirely in test.

```powershell
python -m app.evaluation --manifest sequences.csv --test-size 0.2 --seed 42
python -m app.evaluation --predictions scores.csv --approach single_image --persist --name "holdout single image"
```

`scores.csv` columns depend on the approach:

| Approach | Required columns |
| --- | --- |
| `single_image` | `y_true`, `y_pred` |
| `visit_aggregation` | `group_id`, `y_true`, and either `y_pred` or `p_<class>` probability columns |
| `temporal` | `sequence_id`, `visit_index`, `y_true`, `y_pred` |

`--persist` writes `evaluation_runs`. Those numbers appear at `GET /api/v1/analytics/model-performance` and are labeled as offline research results, not as the accuracy of a farmer's case.
