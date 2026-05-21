"""add seed product tombstones

Revision ID: 0006_seed_product_tombstones
Revises: 0005_star_race_tpc_brands
Create Date: 2026-05-21
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect

revision: str = "0006_seed_product_tombstones"
down_revision: str | None = "0005_star_race_tpc_brands"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    if "seed_product_tombstones" in inspector.get_table_names():
        return

    op.create_table(
        "seed_product_tombstones",
        sa.Column("slug", sa.String(length=220), nullable=False),
        sa.Column("product_id", sa.String(length=32), nullable=True),
        sa.Column("id", sa.String(length=32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slug"),
    )
    op.create_index(op.f("ix_seed_product_tombstones_slug"), "seed_product_tombstones", ["slug"], unique=True)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    if "seed_product_tombstones" not in inspector.get_table_names():
        return

    indexes = {index["name"] for index in inspector.get_indexes("seed_product_tombstones")}
    if "ix_seed_product_tombstones_slug" in indexes:
        op.drop_index(op.f("ix_seed_product_tombstones_slug"), table_name="seed_product_tombstones")
    op.drop_table("seed_product_tombstones")
