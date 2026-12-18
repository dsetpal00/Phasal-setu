
"""Monitoring entities: cases, visits, inspections, images, predictions, and comparisons.

Image predictions, visit assessments, and case-level temporal comparisons are
stored separately. A class probability is not a severity or progression score.
"""

from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.ids import new_id, utcnow
from app.db.base import Base
from app.db.models.mixins import TimestampMixin
from app.db.types import UtcDateTime


class DiseaseCase(Base, TimestampMixin):
    """One wheat disease instance monitored across multiple visits."""

    __tablename__ = "disease_cases"
    __table_args__ = (
        CheckConstraint(
            "status IN ('active', 'archived')",
            name="ck_case_status",
        ),
    )

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=new_id,
    )
    case_code: Mapped[str] = mapped_column(
        String(16),
        unique=True,
        index=True,
    )
    owner_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
    )
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    location_label: Mapped[str | None] = mapped_column(
        String(160),
        nullable=True,
    )
    crop: Mapped[str] = mapped_column(String(40), default="wheat")
    variety: Mapped[str | None] = mapped_column(String(80), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="active", index=True)
    archived_at: Mapped[datetime | None] = mapped_column(
        UtcDateTime,
        nullable=True,
    )

    owner: Mapped["User"] = relationship(back_populates="cases")
    visits: Mapped[list["Visit"]] = relationship(
        back_populates="case",
        passive_deletes=True,
    )
    comparisons: Mapped[list["TemporalComparison"]] = relationship(
        back_populates="case",
        passive_deletes=True,
    )


class Visit(Base, TimestampMixin):
    """One observation session belonging to a case."""

    __tablename__ = "visits"
    __table_args__ = (
        UniqueConstraint(
            "case_id",
            "visit_number",
            name="uq_visit_case_number",
        ),
        CheckConstraint(
            "visit_number >= 1",
            name="ck_visit_number",
        ),
        CheckConstraint(
            "status IN ('open', 'analyzed')",
            name="ck_visit_status",
        ),
    )

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=new_id,
    )
    case_id: Mapped[str] = mapped_column(
        ForeignKey("disease_cases.id", ondelete="CASCADE"),
        index=True,
    )
    visit_number: Mapped[int] = mapped_column(Integer)
    observed_at: Mapped[datetime] = mapped_column(
        UtcDateTime,
        default=utcnow,
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="open")

    case: Mapped[DiseaseCase] = relationship(back_populates="visits")

    # All inspections performed during this visit.
    inspections: Mapped[list["Inspection"]] = relationship(
        back_populates="visit",
        passive_deletes=True,
    )

    # Retained for compatibility with existing image and analysis logic.
    images: Mapped[list["LeafImage"]] = relationship(
        back_populates="visit",
        passive_deletes=True,
    )

    assessment: Mapped["VisitAssessment | None"] = relationship(
        back_populates="visit",
        uselist=False,
        passive_deletes=True,
    )

    comparison: Mapped["TemporalComparison | None"] = relationship(
        back_populates="to_visit",
        foreign_keys="TemporalComparison.to_visit_id",
        uselist=False,
        passive_deletes=True,
        overlaps="from_visit,to_visit",
    )


class Inspection(Base, TimestampMixin):
    """One dated inspection performed during a field visit."""

    __tablename__ = "inspections"
    __table_args__ = (
        UniqueConstraint(
            "visit_id",
            "inspection_date",
            name="uq_inspection_visit_date",
        ),
    )

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=new_id,
    )
    visit_id: Mapped[str] = mapped_column(
        ForeignKey("visits.id", ondelete="CASCADE"),
        index=True,
    )
    inspection_date: Mapped[date] = mapped_column(Date)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    visit: Mapped["Visit"] = relationship(
        back_populates="inspections",
    )

    images: Mapped[list["LeafImage"]] = relationship(
        back_populates="inspection",
        passive_deletes=True,
    )


class LeafImage(Base):
    """Metadata for one stored wheat-leaf photograph. The file itself is on disk."""

    __tablename__ = "leaf_images"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=new_id,
    )

    # Existing visit relationship is retained.
    visit_id: Mapped[str] = mapped_column(
        ForeignKey("visits.id", ondelete="CASCADE"),
        index=True,
    )

    # New relationship linking each image to its inspection.
    inspection_id: Mapped[str] = mapped_column(
        ForeignKey("inspections.id", ondelete="CASCADE"),
        index=True,
    )

    original_filename: Mapped[str] = mapped_column(String(200))
    stored_filename: Mapped[str] = mapped_column(String(80))
    relative_path: Mapped[str] = mapped_column(String(300))
    content_type: Mapped[str] = mapped_column(String(40))
    image_format: Mapped[str] = mapped_column(String(10))
    size_bytes: Mapped[int] = mapped_column(Integer)
    width: Mapped[int] = mapped_column(Integer)
    height: Mapped[int] = mapped_column(Integer)
    sha256: Mapped[str] = mapped_column(String(64), index=True)
    created_at: Mapped[datetime] = mapped_column(
        UtcDateTime,
        default=utcnow,
    )

    visit: Mapped["Visit"] = relationship(back_populates="images")

    inspection: Mapped["Inspection"] = relationship(
        back_populates="images",
    )

    prediction: Mapped["ImagePrediction | None"] = relationship(
        back_populates="image",
        uselist=False,
        passive_deletes=True,
    )


class MlModel(Base):
    """A registered classifier version. Rows are created when inference actually runs."""

    __tablename__ = "ml_models"
    __table_args__ = (
        UniqueConstraint(
            "name",
            "version",
            name="uq_model_name_version",
        ),
    )

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=new_id,
    )
    name: Mapped[str] = mapped_column(String(80))
    version: Mapped[str] = mapped_column(String(40))
    architecture: Mapped[str] = mapped_column(String(80))
    framework: Mapped[str] = mapped_column(String(40))
    class_labels: Mapped[list] = mapped_column(JSON)
    input_size: Mapped[int] = mapped_column(Integer)
    preprocessing: Mapped[str] = mapped_column(String(40))
    status: Mapped[str] = mapped_column(String(20), default="available")
    created_at: Mapped[datetime] = mapped_column(
        UtcDateTime,
        default=utcnow,
    )

    predictions: Mapped[list["ImagePrediction"]] = relationship(
        back_populates="model",
    )


class ImagePrediction(Base):
    """The classifier output for a single image. This is not a visit assessment."""

    __tablename__ = "image_predictions"
    __table_args__ = (
        CheckConstraint(
            "confidence IS NULL OR (confidence >= 0 AND confidence <= 1)",
            name="ck_prediction_confidence",
        ),
        CheckConstraint(
            "status IN ('success', 'failed')",
            name="ck_prediction_status",
        ),
    )

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=new_id,
    )
    image_id: Mapped[str] = mapped_column(
        ForeignKey("leaf_images.id", ondelete="CASCADE"),
        unique=True,
        index=True,
    )
    model_id: Mapped[str] = mapped_column(
        ForeignKey("ml_models.id", ondelete="RESTRICT"),
        index=True,
    )
    predicted_class: Mapped[str | None] = mapped_column(
        String(80),
        nullable=True,
    )
    confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    probabilities: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    status: Mapped[str] = mapped_column(String(20))
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        UtcDateTime,
        default=utcnow,
    )

    image: Mapped[LeafImage] = relationship(back_populates="prediction")
    model: Mapped[MlModel] = relationship(back_populates="predictions")


class VisitAssessment(Base):
    """Aggregated evidence for one visit. Distinct from every image prediction."""

    __tablename__ = "visit_assessments"
    __table_args__ = (
        CheckConstraint(
            "evidence_status IN ('sufficient', 'insufficient')",
            name="ck_evidence_status",
        ),
        CheckConstraint(
            "aggregated_class_probability IS NULL OR "
            "(aggregated_class_probability >= 0 AND aggregated_class_probability <= 1)",
            name="ck_assessment_probability",
        ),
    )

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=new_id,
    )
    visit_id: Mapped[str] = mapped_column(
        ForeignKey("visits.id", ondelete="CASCADE"),
        unique=True,
        index=True,
    )
    model_id: Mapped[str | None] = mapped_column(
        ForeignKey("ml_models.id", ondelete="SET NULL"),
        nullable=True,
    )
    aggregation_method: Mapped[str] = mapped_column(String(40))
    assessed_class: Mapped[str | None] = mapped_column(
        String(80),
        nullable=True,
    )
    aggregated_class_probability: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )
    class_probabilities: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True,
    )
    class_counts: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    image_count: Mapped[int] = mapped_column(Integer)
    successful_prediction_count: Mapped[int] = mapped_column(Integer)
    image_agreement_ratio: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )
    evidence_status: Mapped[str] = mapped_column(String(20))
    evidence_notes: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        UtcDateTime,
        default=utcnow,
    )

    visit: Mapped[Visit] = relationship(back_populates="assessment")
    model: Mapped[MlModel | None] = relationship()


class TemporalComparison(Base):
    """Comparison of two visit assessments. This is not an image prediction."""

    __tablename__ = "temporal_comparisons"
    __table_args__ = (
        CheckConstraint(
            "prediction_consistency IN ('stable', 'changed', 'insufficient_evidence')",
            name="ck_prediction_consistency",
        ),
        CheckConstraint(
            "progression_status = 'insufficient_evidence'",
            name="ck_progression_status",
        ),
        CheckConstraint(
            "progression_supported = 0",
            name="ck_progression_supported",
        ),
    )

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=new_id,
    )
    case_id: Mapped[str] = mapped_column(
        ForeignKey("disease_cases.id", ondelete="CASCADE"),
        index=True,
    )
    from_visit_id: Mapped[str] = mapped_column(
        ForeignKey("visits.id", ondelete="CASCADE"),
        index=True,
    )
    to_visit_id: Mapped[str] = mapped_column(
        ForeignKey("visits.id", ondelete="CASCADE"),
        unique=True,
        index=True,
    )
    model_id: Mapped[str | None] = mapped_column(
        ForeignKey("ml_models.id", ondelete="SET NULL"),
        nullable=True,
    )
    prediction_consistency: Mapped[str] = mapped_column(String(32))
    probability_similarity: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )
    previous_class: Mapped[str | None] = mapped_column(
        String(80),
        nullable=True,
    )
    current_class: Mapped[str | None] = mapped_column(
        String(80),
        nullable=True,
    )
    progression_status: Mapped[str] = mapped_column(
        String(40),
        default="insufficient_evidence",
    )
    progression_supported: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
    )
    methodology: Mapped[str] = mapped_column(Text)
    details: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(
        UtcDateTime,
        default=utcnow,
    )

    case: Mapped[DiseaseCase] = relationship(back_populates="comparisons")

    from_visit: Mapped[Visit] = relationship(
        foreign_keys=[from_visit_id],
        overlaps="comparison,to_visit",
    )

    to_visit: Mapped[Visit] = relationship(
        foreign_keys=[to_visit_id],
        back_populates="comparison",
        overlaps="comparison,from_visit",
    )
