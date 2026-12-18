
"""Add inspections to visits and associate existing images with inspections."""

from datetime import date, datetime, timezone
from typing import Sequence
from uuid import uuid4

from alembic import op
import sqlalchemy as sa
import app.db.types


# Revision identifiers
revision: str = "b72e91c4a603"
down_revision: str | Sequence[str] | None = "9c4f2a71b6d3"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Create inspections and migrate existing visit images safely."""

    # 1. Create inspections table.
    op.create_table(
        "inspections",
        sa.Column("id", sa.String(36), nullable=False),
        sa.Column("visit_id", sa.String(36), nullable=False),
        sa.Column("inspection_date", sa.Date(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            app.db.types.UtcDateTime(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            app.db.types.UtcDateTime(),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["visit_id"],
            ["visits.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "visit_id",
            "inspection_date",
            name="uq_inspection_visit_date",
        ),
    )

    op.create_index(
        "ix_inspections_visit_id",
        "inspections",
        ["visit_id"],
        unique=False,
    )

    # 2. Add inspection_id temporarily as nullable.
    with op.batch_alter_table("leaf_images") as batch_op:
        batch_op.add_column(
            sa.Column("inspection_id", sa.String(36), nullable=True)
        )
        batch_op.create_foreign_key(
            "fk_leaf_images_inspection_id_inspections",
            "inspections",
            ["inspection_id"],
            ["id"],
            ondelete="CASCADE",
        )

    # 3. Define typed SQLAlchemy table expressions.
    # These ensure UtcDateTime and Date bind/result processors are used.
    visits = sa.table(
        "visits",
        sa.column("id", sa.String(36)),
        sa.column("observed_at", app.db.types.UtcDateTime()),
        sa.column("created_at", app.db.types.UtcDateTime()),
        sa.column("updated_at", app.db.types.UtcDateTime()),
    )

    inspections = sa.table(
        "inspections",
        sa.column("id", sa.String(36)),
        sa.column("visit_id", sa.String(36)),
        sa.column("inspection_date", sa.Date()),
        sa.column("notes", sa.Text()),
        sa.column("created_at", app.db.types.UtcDateTime()),
        sa.column("updated_at", app.db.types.UtcDateTime()),
    )

    leaf_images = sa.table(
        "leaf_images",
        sa.column("visit_id", sa.String(36)),
        sa.column("inspection_id", sa.String(36)),
    )

    connection = op.get_bind()

    existing_visits = connection.execute(
        sa.select(
            visits.c.id,
            visits.c.observed_at,
            visits.c.created_at,
            visits.c.updated_at,
        )
    ).mappings().all()

    # 4. Create one initial inspection for each existing visit.
    for visit in existing_visits:
        observed_at = visit["observed_at"]

        if observed_at is None:
            raise RuntimeError(
                f"Visit {visit['id']} has no observed_at timestamp."
            )

        if observed_at.tzinfo is None:
            observed_at = observed_at.replace(tzinfo=timezone.utc)
        else:
            observed_at = observed_at.astimezone(timezone.utc)

        inspection_date: date = observed_at.date()

        created_at = visit["created_at"] or datetime.now(timezone.utc)
        updated_at = visit["updated_at"] or created_at

        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)

        if updated_at.tzinfo is None:
            updated_at = updated_at.replace(tzinfo=timezone.utc)

        inspection_id = str(uuid4())

        connection.execute(
            inspections.insert().values(
                id=inspection_id,
                visit_id=visit["id"],
                inspection_date=inspection_date,
                notes=None,
                created_at=created_at,
                updated_at=updated_at,
            )
        )

        # Assign every existing image of this visit to its initial inspection.
        connection.execute(
            leaf_images.update()
            .where(leaf_images.c.visit_id == visit["id"])
            .values(inspection_id=inspection_id)
        )

    # 5. Make inspection_id mandatory after backfilling.
    with op.batch_alter_table("leaf_images") as batch_op:
        batch_op.alter_column(
            "inspection_id",
            existing_type=sa.String(36),
            nullable=False,
        )

        batch_op.create_index(
            "ix_leaf_images_inspection_id",
            ["inspection_id"],
            unique=False,
        )


def downgrade() -> None:
    """Remove inspection support while retaining existing image records."""

    with op.batch_alter_table("leaf_images") as batch_op:
        batch_op.drop_index("ix_leaf_images_inspection_id")
        batch_op.drop_constraint(
            "fk_leaf_images_inspection_id_inspections",
            type_="foreignkey",
        )
        batch_op.drop_column("inspection_id")

    op.drop_index(
        "ix_inspections_visit_id",
        table_name="inspections",
    )

    op.drop_table("inspections")
