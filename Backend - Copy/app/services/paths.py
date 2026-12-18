"""Disease class normalization and image path checks."""

from pathlib import Path

from app.core.config import get_settings
from app.core.exceptions import AppError


def normalize_class_key(value: str) -> str:
    """Normalize a disease label so advisory lookup is stable across naming styles."""
    cleaned = value.strip().lower().replace("-", " ").replace("/", " ")
    return "_".join(part for part in cleaned.split() if part)


def storage_file(relative_path: str) -> Path:
    """Resolve a stored image path and reject anything outside the storage root."""
    if not relative_path or relative_path.startswith(("/", "\\")):
        raise AppError("Invalid image path.", status_code=400, code="invalid_path")
    parts = Path(relative_path).parts
    if ".." in parts or any(part.startswith("\\") or ":" in part for part in parts):
        raise AppError("Invalid image path.", status_code=400, code="invalid_path")
    root = get_settings().storage_path.resolve()
    candidate = (root / relative_path).resolve()
    if candidate != root and root not in candidate.parents:
        raise AppError("Invalid image path.", status_code=400, code="invalid_path")
    return candidate
