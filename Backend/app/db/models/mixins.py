"""Column mixins shared by ORM models."""

from datetime import datetime

from sqlalchemy.orm import Mapped, mapped_column

from app.core.ids import utcnow
from app.db.types import UtcDateTime


class TimestampMixin:
    """Creation and update timestamps maintained by the ORM."""

    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow, onupdate=utcnow)
