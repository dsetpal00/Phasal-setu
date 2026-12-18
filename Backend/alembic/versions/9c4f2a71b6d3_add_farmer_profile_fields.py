
"""Add farmer profile fields and make legacy credentials optional."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# Revision identifiers
revision: str = "9c4f2a71b6d3"
down_revision: Union[str, Sequence[str], None] = "143bb870dbe1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add mobile number and district to farmer accounts."""

    with op.batch_alter_table("users") as batch_op:
        batch_op.alter_column(
            "email",
            existing_type=sa.String(length=255),
            nullable=True,
        )
        batch_op.alter_column(
            "username",
            existing_type=sa.String(length=50),
            nullable=True,
        )
        batch_op.add_column(
            sa.Column("mobile_number", sa.String(length=15), nullable=True)
        )
        batch_op.add_column(
            sa.Column("district", sa.String(length=100), nullable=True)
        )
        batch_op.create_index(
            "ix_users_mobile_number",
            ["mobile_number"],
            unique=True,
        )


def downgrade() -> None:
    """Remove the farmer profile fields."""

    with op.batch_alter_table("users") as batch_op:
        batch_op.drop_index("ix_users_mobile_number")
        batch_op.drop_column("district")
        batch_op.drop_column("mobile_number")
        batch_op.alter_column(
            "email",
            existing_type=sa.String(length=255),
            nullable=False,
        )
        batch_op.alter_column(
            "username",
            existing_type=sa.String(length=50),
            nullable=False,
        )
