"""add star race and tpc brands

Revision ID: 0005_star_race_tpc_brands
Revises: 0004_product_like_count
Create Date: 2026-05-21
"""

from collections.abc import Sequence
from datetime import UTC, datetime
from uuid import uuid4

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect

revision: str = "0005_star_race_tpc_brands"
down_revision: str | None = "0004_product_like_count"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

BRANDS = [
    ("Star Race", "star-race"),
    ("TPC", "tpc"),
]


def upgrade() -> None:
    bind = op.get_bind()
    if "brands" not in inspect(bind).get_table_names():
        return

    existing_slugs = set(bind.execute(sa.text("select slug from brands")).scalars())
    now = datetime.now(UTC)
    brand_table = sa.table(
        "brands",
        sa.column("name", sa.String),
        sa.column("slug", sa.String),
        sa.column("is_active", sa.Boolean),
        sa.column("id", sa.String),
        sa.column("created_at", sa.DateTime(timezone=True)),
        sa.column("updated_at", sa.DateTime(timezone=True)),
    )
    missing = [
        {
            "id": uuid4().hex,
            "name": name,
            "slug": slug,
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        }
        for name, slug in BRANDS
        if slug not in existing_slugs
    ]
    if missing:
        op.bulk_insert(brand_table, missing)


def downgrade() -> None:
    bind = op.get_bind()
    if "brands" not in inspect(bind).get_table_names():
        return
    bind.execute(sa.text("delete from brands where slug in ('star-race', 'tpc')"))
