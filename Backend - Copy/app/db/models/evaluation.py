"""Stored offline research evaluations. These are not farmer-facing predictions."""

from datetime import datetime

from sqlalchemy import JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.ids import new_id, utcnow
from app.db.base import Base
from app.db.types import UtcDateTime


class EvaluationRun(Base):
    """Metrics produced by the offline evaluation module."""

    __tablename__ = "evaluation_runs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(120))
    approach: Mapped[str] = mapped_column(String(40), index=True)
    split_strategy: Mapped[str] = mapped_column(String(40))
    metrics: Mapped[dict] = mapped_column(JSON)
    class_metrics: Mapped[dict] = mapped_column(JSON)
    confusion_matrix: Mapped[dict] = mapped_column(JSON)
    consistency: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)
