import json
import os
from pathlib import Path

os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"

import keras
import numpy as np
import pandas as pd
import tensorflow as tf

PROJECT_ROOT = Path(__file__).resolve().parent.parent
ETH_DIR = PROJECT_ROOT / "datasets" / "eth_longitudinal_data"
FRAME_MANIFEST = ETH_DIR / "eth_frames_manifest.csv"
SEQ_MANIFEST = ETH_DIR / "eth_sequences_manifest.csv"
MODELS_DIR = PROJECT_ROOT / "models"
META_PATH = MODELS_DIR / "model_metadata.json"

FRAME_PREDS_OUT = ETH_DIR / "eth_frame_predictions.csv"
SEQ_SUMMARY_OUT = ETH_DIR / "eth_longitudinal_summary.csv"

BATCH_SIZE = 32
IMG_SIZE = (224, 224)


def load_image(path):
    raw = tf.io.read_file(path)
    img = tf.image.decode_image(raw, channels=3, expand_animations=False)
    img.set_shape([None, None, 3])
    img = tf.image.resize(img, IMG_SIZE, method="bicubic")
    return img


def main():
    with META_PATH.open("r", encoding="utf-8") as f:
        meta = json.load(f)

    model_path = PROJECT_ROOT / meta["model_path"]
    class_names = meta["class_names"]
    model = keras.models.load_model(model_path)

    frames_df = pd.read_csv(FRAME_MANIFEST)
    abs_paths = [str(PROJECT_ROOT / p) for p in frames_df["relative_path"]]

    ds = (
        tf.data.Dataset.from_tensor_slices(abs_paths)
        .map(load_image, num_parallel_calls=tf.data.AUTOTUNE)
        .batch(BATCH_SIZE)
        .prefetch(tf.data.AUTOTUNE)
    )

    probs = model.predict(ds, verbose=1)
    pred_indices = np.argmax(probs, axis=1)

    for i, cls_name in enumerate(class_names):
        frames_df[f"prob_{cls_name}"] = np.round(probs[:, i], 4)

    frames_df["predicted_class"] = [class_names[i] for i in pred_indices]
    frames_df["confidence"] = np.round(np.max(probs, axis=1), 4)
    if "Healthy" in class_names:
        frames_df["disease_severity_score"] = np.round(1.0 - frames_df["prob_Healthy"], 4)

    frames_df.to_csv(FRAME_PREDS_OUT, index=False)

    # Sequence-level temporal trajectory aggregation (baseline-normalized)
    seq_records = []
    for seq_id, grp in frames_df.groupby("sequence_id", sort=False):
        grp = grp.sort_values("frame_index").reset_index(drop=True)
        first_row = grp.iloc[0]
        last_row = grp.iloc[-1]

        init_sev = float(first_row["disease_severity_score"])
        final_sev = float(last_row["disease_severity_score"])
        sev_delta = round(final_sev - init_sev, 4)

        # Normalized progression: fraction of remaining healthy headroom lost
        headroom = max(1.0 - init_sev, 1e-4)
        norm_progression = round(min(max((final_sev - init_sev) / headroom, -1.0), 1.0), 4)

        # Area Under Disease Progress Curve (AUDPC) normalized by frame count
        audpc_mean = round(float(grp["disease_severity_score"].mean()), 4)

        disease_only = grp[grp["predicted_class"] != "Healthy"]
        dominant_disease = (
            disease_only["predicted_class"].mode().iloc[0]
            if not disease_only.empty
            else "Healthy"
        )

        # Relative onset: first frame where severity rises >= 0.05 above frame 0
        onset_rows = grp[grp["disease_severity_score"] >= (init_sev + 0.05)]
        onset_ts = onset_rows.iloc[0]["timestamp"] if not onset_rows.empty else ""
        onset_frame = int(onset_rows.iloc[0]["frame_index"]) if not onset_rows.empty else -1

        seq_records.append({
            "sequence_id": seq_id,
            "total_frames": len(grp),
            "initial_class": first_row["predicted_class"],
            "final_class": last_row["predicted_class"],
            "dominant_disease": dominant_disease,
            "initial_severity": init_sev,
            "final_severity": final_sev,
            "severity_delta": sev_delta,
            "normalized_progression": norm_progression,
            "mean_audpc_severity": audpc_mean,
            "mean_confidence": round(float(grp["confidence"].mean()), 4),
            "onset_frame_index": onset_frame,
            "onset_timestamp": onset_ts,
        })

    traj_df = pd.DataFrame(seq_records)
    if SEQ_MANIFEST.exists():
        seq_meta_df = pd.read_csv(SEQ_MANIFEST)
        traj_df = seq_meta_df.merge(traj_df, on="sequence_id", how="left")

    traj_df.to_csv(SEQ_SUMMARY_OUT, index=False)

    print("\n--- Longitudinal Inference Complete ---")
    print(f"Frame predictions : {FRAME_PREDS_OUT}")
    print(f"Sequence summary  : {SEQ_SUMMARY_OUT}")
    print("\nDominant class distribution across 54 sequences:")
    print(traj_df["dominant_disease"].value_counts().to_string())


if __name__ == "__main__":
    main()