"""add product like count

Revision ID: 0004_product_like_count
Revises: 0003_vehicle_brands
Create Date: 2026-05-21
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect

revision: str = "0004_product_like_count"
down_revision: str | None = "0003_vehicle_brands"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    columns = {column["name"] for column in inspector.get_columns("products")}
    if "like_count" not in columns:
        op.add_column("products", sa.Column("like_count", sa.Integer(), nullable=False, server_default="0"))


def downgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    columns = {column["name"] for column in inspector.get_columns("products")}
    if "like_count" in columns:
        op.drop_column("products", "like_count")
