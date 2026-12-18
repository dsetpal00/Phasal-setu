
"""User accounts and revoked access tokens."""

from datetime import datetime

from sqlalchemy import Boolean, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.ids import new_id, utcnow
from app.db.base import Base
from app.db.models.mixins import TimestampMixin
from app.db.types import UtcDateTime


class User(Base, TimestampMixin):
    """A farmer or researcher who owns monitoring cases."""

    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)

    # Retained for compatibility with existing accounts
    email: Mapped[str | None] = mapped_column(
        String(255), unique=True, index=True, nullable=True
    )
    username: Mapped[str | None] = mapped_column(
        String(50), unique=True, index=True, nullable=True
    )

    full_name: Mapped[str | None] = mapped_column(String(120), nullable=True)

    # New farmer registration fields
    mobile_number: Mapped[str | None] = mapped_column(
        String(15), unique=True, index=True, nullable=True
    )
    district: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )

    hashed_password: Mapped[str] = mapped_column(String(255))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    cases: Mapped[list["DiseaseCase"]] = relationship(back_populates="owner")
    revoked_tokens: Mapped[list["RevokedToken"]] = relationship(back_populates="user")


class RevokedToken(Base):
    """Access tokens invalidated by logout."""

    __tablename__ = "revoked_tokens"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    jti: Mapped[str] = mapped_column(String(36), unique=True, index=True)
    user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    expires_at: Mapped[datetime] = mapped_column(UtcDateTime)
    revoked_at: Mapped[datetime] = mapped_column(UtcDateTime, default=utcnow)

    user: Mapped[User] = relationship(back_populates="revoked_tokens")
