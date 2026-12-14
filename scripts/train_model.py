import json
import os
from pathlib import Path

os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"

import keras
import numpy as np
import tensorflow as tf
from sklearn.metrics import classification_report, confusion_matrix, f1_score
from sklearn.model_selection import train_test_split

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "datasets" / "field_train_data"
MODELS_DIR = PROJECT_ROOT / "models"
MODEL_OUT = MODELS_DIR / "wheat_disease_classifier.keras"
META_OUT = MODELS_DIR / "model_metadata.json"

IMG_SIZE = (224, 224)
BATCH_SIZE = 32
VAL_SPLIT = 0.20
SEED = 42
STAGE1_EPOCHS = 12
STAGE2_EPOCHS = 18


def collect_dataset(data_dir: Path):
    class_names = sorted(
        p.name for p in data_dir.iterdir() if p.is_dir() and not p.name.startswith(".")
    )
    valid_exts = {".jpg", ".jpeg", ".png", ".webp"}
    paths = []
    labels = []

    for idx, cls_name in enumerate(class_names):
        files = sorted(
            f for f in (data_dir / cls_name).rglob("*")
            if f.is_file() and f.suffix.lower() in valid_exts
        )
        for f in files:
            paths.append(str(f))
            labels.append(idx)

    return np.array(paths), np.array(labels, dtype=np.int32), class_names


def compute_smoothed_class_weights(labels: np.ndarray, num_classes: int, power: float = 0.5):
    total = len(labels)
    weights = {}
    for c in range(num_classes):
        count = max(int(np.sum(labels == c)), 1)
        raw_w = total / (num_classes * count)
        weights[c] = round(float(raw_w ** power), 4)
    return weights


def decode_and_resize(path, label):
    raw = tf.io.read_file(path)
    img = tf.image.decode_image(raw, channels=3, expand_animations=False)
    img.set_shape([None, None, 3])
    img = tf.image.resize(img, IMG_SIZE, method="bicubic")
    img = tf.cast(img, tf.float32)
    return img, label


def build_dataset(paths, labels, training: bool):
    augmenter = keras.Sequential(
        [
            keras.layers.RandomFlip("horizontal_and_vertical"),
            keras.layers.RandomRotation(0.15),
            keras.layers.RandomZoom(0.15),
            keras.layers.RandomContrast(0.15),
        ],
        name="augmentation",
    )

    ds = tf.data.Dataset.from_tensor_slices((paths, labels))
    if training:
        ds = ds.shuffle(buffer_size=len(paths), seed=SEED, reshuffle_each_iteration=True)
    ds = ds.map(decode_and_resize, num_parallel_calls=tf.data.AUTOTUNE)
    ds = ds.batch(BATCH_SIZE)
    if training:
        ds = ds.map(
            lambda x, y: (augmenter(x, training=True), y),
            num_parallel_calls=tf.data.AUTOTUNE,
        )
    return ds.prefetch(tf.data.AUTOTUNE)


def build_model(num_classes: int):
    inputs = keras.Input(shape=(IMG_SIZE[0], IMG_SIZE[1], 3))
    x = keras.applications.efficientnet.preprocess_input(inputs)

    base_model = keras.applications.EfficientNetB0(
        include_top=False,
        weights="imagenet",
        input_shape=(IMG_SIZE[0], IMG_SIZE[1], 3),
    )
    base_model.trainable = False

    x = base_model(x, training=False)
    x = keras.layers.GlobalAveragePooling2D()(x)
    x = keras.layers.BatchNormalization()(x)
    x = keras.layers.Dropout(0.3)(x)
    outputs = keras.layers.Dense(num_classes, activation="softmax")(x)

    model = keras.Model(inputs, outputs, name="wheat_disease_efficientnetb0")
    return model, base_model


def main():
    MODELS_DIR.mkdir(parents=True, exist_ok=True)

    paths, labels, class_names = collect_dataset(DATA_DIR)
    num_classes = len(class_names)

    train_paths, val_paths, train_labels, val_labels = train_test_split(
        paths,
        labels,
        test_size=VAL_SPLIT,
        stratify=labels,
        random_state=SEED,
    )

    class_weights = compute_smoothed_class_weights(train_labels, num_classes, power=0.5)
    print(f"Smoothed class weights: {class_weights}")

    train_ds = build_dataset(train_paths, train_labels, training=True)
    val_ds = build_dataset(val_paths, val_labels, training=False)

    model, base_model = build_model(num_classes)

    print("\n--- Stage 1: Training Classification Head ---")
    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=1e-3),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    stage1_callbacks = [
        keras.callbacks.EarlyStopping(
            monitor="val_accuracy", patience=4, mode="max", restore_best_weights=True
        ),
        keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss", factor=0.5, patience=2, min_lr=1e-5, verbose=0
        ),
    ]
    model.fit(
        train_ds,
        validation_data=val_ds,
        epochs=STAGE1_EPOCHS,
        class_weight=class_weights,
        callbacks=stage1_callbacks,
        verbose=1,
    )

    print("\n--- Stage 2: Fine-Tuning Top Backbone Layers ---")
    base_model.trainable = True
    fine_tune_at = max(len(base_model.layers) - 30, 0)
    for layer in base_model.layers[:fine_tune_at]:
        layer.trainable = False

    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=5e-5),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    stage2_callbacks = [
        keras.callbacks.EarlyStopping(
            monitor="val_accuracy", patience=5, mode="max", restore_best_weights=True
        ),
        keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss", factor=0.5, patience=2, min_lr=1e-6, verbose=0
        ),
    ]
    model.fit(
        train_ds,
        validation_data=val_ds,
        epochs=STAGE2_EPOCHS,
        class_weight=class_weights,
        callbacks=stage2_callbacks,
        verbose=1,
    )

    val_probs = model.predict(val_ds, verbose=0)
    val_preds = np.argmax(val_probs, axis=1)
    val_acc = float(np.mean(val_preds == val_labels))
    macro_f1 = float(f1_score(val_labels, val_preds, average="macro"))

    print("\n--- Validation Classification Report ---")
    print(
        classification_report(
            val_labels,
            val_preds,
            target_names=class_names,
            digits=2,
            zero_division=0,
        )
    )

    model.save(MODEL_OUT)

    metadata = {
        "model_path": str(MODEL_OUT.relative_to(PROJECT_ROOT)),
        "backbone": "EfficientNetB0",
        "img_size": list(IMG_SIZE),
        "class_names": class_names,
        "num_classes": num_classes,
        "train_samples": int(len(train_labels)),
        "val_samples": int(len(val_labels)),
        "class_weights": {class_names[k]: v for k, v in class_weights.items()},
        "val_accuracy": round(val_acc, 4),
        "macro_f1": round(macro_f1, 4),
        "confusion_matrix": confusion_matrix(val_labels, val_preds).tolist(),
    }
    with META_OUT.open("w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    print(f"Saved model   : {MODEL_OUT}")
    print(f"Saved metadata: {META_OUT}")


if __name__ == "__main__":
    main()