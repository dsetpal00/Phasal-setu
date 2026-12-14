"""Image loading and model preprocessing.

OpenCV resizes the RGB array. Scaling follows the selected Keras-style mode.
TensorFlow is not imported here, so the rest of the API can run without it.
"""

from pathlib import Path

import cv2
import numpy as np
from PIL import Image


def load_rgb(path: Path) -> np.ndarray:
    """Load an image file as an RGB NumPy array."""
    with Image.open(path) as image:
        rgb = image.convert("RGB")
        array = np.asarray(rgb)
    if array.ndim != 3 or array.shape[2] != 3:
        raise ValueError("The image could not be read as RGB.")
    return array


def preprocess_array(rgb: np.ndarray, size: int, mode: str) -> np.ndarray:
    """Resize one RGB image and scale pixels for the configured model."""
    if rgb.ndim != 3 or rgb.shape[2] != 3:
        raise ValueError("Expected an RGB image.")
    resized = cv2.resize(rgb, (size, size), interpolation=cv2.INTER_AREA)
    array = resized.astype(np.float32)
    if mode == "rescale_01":
        return array / 255.0
    if mode in {"mobilenet_v2", "efficientnet"}:
        return (array / 127.5) - 1.0
    raise ValueError(f"Unsupported preprocessing mode: {mode}")


def preprocess_file(path: Path, size: int, mode: str) -> np.ndarray:
    """Load and preprocess one stored image."""
    return preprocess_array(load_rgb(path), size, mode)
