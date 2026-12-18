"""Reference advisories. These are general guidance records, not prescriptions."""

from sqlalchemy import Boolean, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.ids import new_id
from app.db.base import Base
from app.db.models.mixins import TimestampMixin


class Advisory(Base, TimestampMixin):
    """Disease-specific management guidance with source references."""

    __tablename__ = "advisories"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    disease_class: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(160))
    summary: Mapped[str] = mapped_column(Text)
    management_guidance: Mapped[str] = mapped_column(Text)
    limitations: Mapped[str] = mapped_column(Text)
    sources: Mapped[list] = mapped_column(JSON)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
