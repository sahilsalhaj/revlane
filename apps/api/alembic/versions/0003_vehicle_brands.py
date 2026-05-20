"""add vehicle brands

Revision ID: 0003_vehicle_brands
Revises: 0002_product_search_document
Create Date: 2026-05-21
"""

from collections.abc import Sequence
from datetime import UTC, datetime
from uuid import uuid4

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect

revision: str = "0003_vehicle_brands"
down_revision: str | None = "0002_product_search_document"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

VEHICLE_BRANDS = [
    ("Acura", "acura"),
    ("Alfa Romeo", "alfa-romeo"),
    ("Aston Martin", "aston-martin"),
    ("Audi", "audi"),
    ("Bentley", "bentley"),
    ("BMW", "bmw"),
    ("Bugatti", "bugatti"),
    ("Buick", "buick"),
    ("Cadillac", "cadillac"),
    ("Chevrolet", "chevrolet"),
    ("Chrysler", "chrysler"),
    ("Citroën", "citroen"),
    ("Dodge", "dodge"),
    ("Ferrari", "ferrari"),
    ("Fiat", "fiat"),
    ("Ford", "ford"),
    ("Genesis", "genesis"),
    ("GMC", "gmc"),
    ("Honda", "honda"),
    ("Hummer", "hummer"),
    ("Hyundai", "hyundai"),
    ("Infiniti", "infiniti"),
    ("Jaguar", "jaguar"),
    ("Jeep", "jeep"),
    ("Kia", "kia"),
    ("Koenigsegg", "koenigsegg"),
    ("Lamborghini", "lamborghini"),
    ("Land Rover", "land-rover"),
    ("Lexus", "lexus"),
    ("Lincoln", "lincoln"),
    ("Lotus", "lotus"),
    ("Maserati", "maserati"),
    ("Maybach", "maybach"),
    ("Mazda", "mazda"),
    ("McLaren", "mclaren"),
    ("Mercedes-Benz", "mercedes-benz"),
    ("Mini", "mini"),
    ("Mitsubishi", "mitsubishi"),
    ("Nissan", "nissan"),
    ("Pagani", "pagani"),
    ("Peugeot", "peugeot"),
    ("Porsche", "porsche"),
    ("Ram", "ram"),
    ("Renault", "renault"),
    ("Rolls-Royce", "rolls-royce"),
    ("Subaru", "subaru"),
    ("Suzuki", "suzuki"),
    ("Tesla", "tesla"),
    ("Toyota", "toyota"),
    ("Volkswagen", "volkswagen"),
    ("Volvo", "volvo"),
    ("Other Brand", "other-brand"),
]


def upgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    tables = set(inspector.get_table_names())

    if "vehicle_brands" not in tables:
        op.create_table(
            "vehicle_brands",
            sa.Column("name", sa.String(length=120), nullable=False),
            sa.Column("slug", sa.String(length=140), nullable=False),
            sa.Column("is_active", sa.Boolean(), nullable=False),
            sa.Column("id", sa.String(length=32), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("name"),
            sa.UniqueConstraint("slug"),
        )
        op.create_index(op.f("ix_vehicle_brands_slug"), "vehicle_brands", ["slug"], unique=True)

    now = datetime.now(UTC)
    existing_slugs = set(bind.execute(sa.text("select slug from vehicle_brands")).scalars())
    vehicle_brand_table = sa.table(
        "vehicle_brands",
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
        for name, slug in VEHICLE_BRANDS
        if slug not in existing_slugs
    ]
    if missing:
        op.bulk_insert(vehicle_brand_table, missing)

    inspector = inspect(bind)
    product_columns = {column["name"]: column for column in inspector.get_columns("products")}
    if "vehicle_brand_id" not in product_columns:
        with op.batch_alter_table("products") as batch:
            batch.add_column(sa.Column("vehicle_brand_id", sa.String(length=32), nullable=True))

    other_id = bind.execute(sa.text("select id from vehicle_brands where slug = 'other-brand'")).scalar_one()
    bind.execute(
        sa.text("update products set vehicle_brand_id = :brand_id where vehicle_brand_id is null"),
        {"brand_id": other_id},
    )

    for name, slug in VEHICLE_BRANDS:
        if slug == "other-brand":
            continue
        brand_id = bind.execute(sa.text("select id from vehicle_brands where slug = :slug"), {"slug": slug}).scalar_one()
        pattern = f"%{name.lower()}%"
        bind.execute(
            sa.text(
                """
                update products
                set vehicle_brand_id = :brand_id
                where lower(name) like :pattern
                   or lower(description) like :pattern
                   or lower(search_document) like :pattern
                """
            ),
            {"brand_id": brand_id, "pattern": pattern},
        )

    inspector = inspect(bind)
    product_columns = {column["name"]: column for column in inspector.get_columns("products")}
    foreign_key_columns = {
        tuple(foreign_key["constrained_columns"]) for foreign_key in inspector.get_foreign_keys("products")
    }
    needs_not_null = product_columns.get("vehicle_brand_id", {}).get("nullable", True)
    needs_foreign_key = ("vehicle_brand_id",) not in foreign_key_columns
    if needs_not_null or needs_foreign_key:
        with op.batch_alter_table("products") as batch:
            if needs_not_null:
                batch.alter_column("vehicle_brand_id", existing_type=sa.String(length=32), nullable=False)
            if needs_foreign_key:
                batch.create_foreign_key(
                    "fk_products_vehicle_brand_id_vehicle_brands",
                    "vehicle_brands",
                    ["vehicle_brand_id"],
                    ["id"],
                )

    inspector = inspect(bind)
    indexes = {index["name"] for index in inspector.get_indexes("products")}
    if "ix_products_vehicle_brand_id" not in indexes:
        op.create_index("ix_products_vehicle_brand_id", "products", ["vehicle_brand_id"], unique=False)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    tables = set(inspector.get_table_names())

    if "products" in tables:
        indexes = {index["name"] for index in inspector.get_indexes("products")}
        if "ix_products_vehicle_brand_id" in indexes:
            op.drop_index("ix_products_vehicle_brand_id", table_name="products")

        product_columns = {column["name"] for column in inspector.get_columns("products")}
        if "vehicle_brand_id" in product_columns:
            foreign_keys = inspector.get_foreign_keys("products")
            with op.batch_alter_table("products") as batch:
                for foreign_key in foreign_keys:
                    if foreign_key["constrained_columns"] == ["vehicle_brand_id"] and foreign_key.get("name"):
                        batch.drop_constraint(foreign_key["name"], type_="foreignkey")
                batch.drop_column("vehicle_brand_id")

    inspector = inspect(bind)
    tables = set(inspector.get_table_names())
    if "vehicle_brands" in tables:
        indexes = {index["name"] for index in inspector.get_indexes("vehicle_brands")}
        if "ix_vehicle_brands_slug" in indexes:
            op.drop_index("ix_vehicle_brands_slug", table_name="vehicle_brands")
        op.drop_table("vehicle_brands")
