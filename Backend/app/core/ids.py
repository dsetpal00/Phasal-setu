"""Shared time and identifier helpers."""

import uuid
from datetime import datetime, timezone


def utcnow() -> datetime:
    """Return the current time as a timezone-aware UTC datetime."""
    return datetime.now(timezone.utc)


def new_id() -> str:
    """Return a new string UUID."""
    return str(uuid.uuid4())
