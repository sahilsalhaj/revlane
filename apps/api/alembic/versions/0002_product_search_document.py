"""add product search document

Revision ID: 0002_product_search_document
Revises: 0001_initial_schema
Create Date: 2026-05-20
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect

revision: str = "0002_product_search_document"
down_revision: str | None = "0001_initial_schema"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    columns = {column["name"] for column in inspector.get_columns("products")}
    indexes = {index["name"] for index in inspector.get_indexes("products")}
    if "search_document" not in columns:
        op.add_column("products", sa.Column("search_document", sa.Text(), nullable=False, server_default=""))
    if "ix_products_search_document" not in indexes:
        op.create_index("ix_products_search_document", "products", ["search_document"], unique=False)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    indexes = {index["name"] for index in inspector.get_indexes("products")}
    columns = {column["name"] for column in inspector.get_columns("products")}
    if "ix_products_search_document" in indexes:
        op.drop_index("ix_products_search_document", table_name="products")
    if "search_document" in columns:
        op.drop_column("products", "search_document")
