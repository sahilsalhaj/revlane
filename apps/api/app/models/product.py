from decimal import Decimal

from sqlalchemy import Boolean, Column, ForeignKey, Index, Integer, Numeric, String, Table, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.mixins import IdMixin, TimestampMixin

product_tags = Table(
    "product_tags",
    Base.metadata,
    Column("product_id", ForeignKey("products.id"), primary_key=True),
    Column("tag_id", ForeignKey("tags.id"), primary_key=True),
)


class Product(IdMixin, TimestampMixin, Base):
    __tablename__ = "products"
    __table_args__ = (
        UniqueConstraint("seller_id", "slug", name="uq_product_seller_slug"),
        Index("ix_products_search_document", "search_document"),
    )

    seller_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    brand_id: Mapped[str] = mapped_column(ForeignKey("brands.id"), index=True, nullable=False)
    vehicle_brand_id: Mapped[str] = mapped_column(ForeignKey("vehicle_brands.id"), index=True, nullable=False)
    scale_id: Mapped[str] = mapped_column(ForeignKey("scales.id"), index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    slug: Mapped[str] = mapped_column(String(220), unique=True, index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    quantity_remaining: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    condition: Mapped[str] = mapped_column(String(80), nullable=False)
    opening_parts_info: Mapped[str | None] = mapped_column(String(240), nullable=True)
    seller_internal_tag: Mapped[str | None] = mapped_column(String(80), nullable=True)
    search_document: Mapped[str] = mapped_column(Text, default="", nullable=False)
    like_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    seller = relationship("User", back_populates="products")
    brand = relationship("Brand", back_populates="products")
    vehicle_brand = relationship("VehicleBrand", back_populates="products")
    scale = relationship("Scale", back_populates="products")
    images = relationship(
        "ProductImage", back_populates="product", cascade="all, delete-orphan", order_by="ProductImage.sort_order"
    )
    tags = relationship("Tag", secondary=product_tags)


class ProductImage(IdMixin, TimestampMixin, Base):
    __tablename__ = "product_images"

    product_id: Mapped[str] = mapped_column(ForeignKey("products.id"), index=True, nullable=False)
    url: Mapped[str] = mapped_column(String(500), nullable=False)
    alt_text: Mapped[str] = mapped_column(String(180), nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    product = relationship("Product", back_populates="images")


class SeedProductTombstone(IdMixin, TimestampMixin, Base):
    __tablename__ = "seed_product_tombstones"

    slug: Mapped[str] = mapped_column(String(220), unique=True, index=True, nullable=False)
    product_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
