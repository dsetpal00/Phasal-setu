"""Image validation and filesystem storage."""

import hashlib
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from PIL import Image, UnidentifiedImageError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import AppError
from app.core.ids import utcnow
from app.db.models import LeafImage, User, Visit
from app.services.access import get_owned_visit, require_active_case

Image.MAX_IMAGE_PIXELS = 24_000_000

_FORMATS = {
    "JPEG": ("image/jpeg", "jpg"),
    "PNG": ("image/png", "png"),
}


class RejectedFile:
    """An upload that was not stored."""

    def __init__(self, filename: str, reason: str) -> None:
        self.filename = filename
        self.reason = reason


def _original_name(filename: str | None) -> str:
    name = Path(filename or "upload").name.replace("\x00", "").strip()
    return (name or "upload")[:200]


def _inspect(data: bytes) -> tuple[str, str, str, int, int]:
    settings = get_settings()
    if not data:
        raise ValueError("The file is empty.")
    if len(data) > settings.max_upload_bytes:
        raise ValueError("The file exceeds the upload size limit.")
    try:
        with Image.open(BytesIO(data)) as image:
            image.verify()
        with Image.open(BytesIO(data)) as image:
            image.load()
            image_format = image.format or ""
            width, height = image.size
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as exc:
        raise ValueError("The file is not a readable JPEG or PNG image.") from exc
    if image_format not in _FORMATS:
        raise ValueError("Only JPEG and PNG images are accepted.")
    if width < settings.min_image_edge or height < settings.min_image_edge:
        raise ValueError("The image is smaller than the minimum dimension.")
    if width > settings.max_image_edge or height > settings.max_image_edge:
        raise ValueError("The image exceeds the maximum dimension.")
    content_type, extension = _FORMATS[image_format]
    return image_format, content_type, extension, width, height


def save_images(
    db: Session,
    user: User,
    visit_id: str,
    uploads: list[tuple[str | None, bytes]],
) -> tuple[list[LeafImage], list[RejectedFile]]:
    """Validate and store images for an open visit. Invalid files are reported, not stored."""
    if not uploads:
        raise AppError("At least one image file is required.", status_code=422, code="validation_error")
    visit = get_owned_visit(db, user, visit_id)
    require_active_case(visit.case)
    if visit.status != "open":
        raise AppError(
            "Images can be added only before the visit is analyzed.",
            status_code=409,
            code="visit_closed",
        )
    settings = get_settings()
    existing = db.scalar(select(func.count()).select_from(LeafImage).where(LeafImage.visit_id == visit.id)) or 0
    remaining = settings.max_images_per_visit - int(existing)
    accepted: list[LeafImage] = []
    rejected: list[RejectedFile] = []
    written: list[Path] = []
    try:
        for filename, data in uploads:
            display_name = _original_name(filename)
            if remaining <= 0:
                rejected.append(RejectedFile(display_name, "This visit has reached the image limit."))
                continue
            try:
                image_format, content_type, extension, width, height = _inspect(data)
            except ValueError as exc:
                rejected.append(RejectedFile(display_name, str(exc)))
                continue
            stored_name = f"{uuid4()}.{extension}"
            relative = f"{user.id}/{visit.case_id}/{visit.id}/{stored_name}"
            destination = settings.storage_path / relative
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(data)
            written.append(destination)
            image = LeafImage(
                visit_id=visit.id,
                original_filename=display_name,
                stored_filename=stored_name,
                relative_path=relative.replace("\\", "/"),
                content_type=content_type,
                image_format=image_format,
                size_bytes=len(data),
                width=width,
                height=height,
                sha256=hashlib.sha256(data).hexdigest(),
                created_at=utcnow(),
            )
            db.add(image)
            accepted.append(image)
            remaining -= 1
        if not accepted:
            db.rollback()
            for path in written:
                path.unlink(missing_ok=True)
            return [], rejected
        db.commit()
        for image in accepted:
            db.refresh(image)
        return accepted, rejected
    except Exception:
        db.rollback()
        for path in written:
            path.unlink(missing_ok=True)
        raise
