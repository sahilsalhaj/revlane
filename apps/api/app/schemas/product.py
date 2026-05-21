from decimal import Decimal
from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.catalog import CatalogItemOut


class ProductImageOut(BaseModel):
    id: str
    url: str
    alt_text: str
    sort_order: int

    model_config = {"from_attributes": True}


class ProductBase(BaseModel):
    name: str = Field(min_length=2, max_length=180)
    slug: str | None = Field(default=None, min_length=2, max_length=220)
    description: str = Field(min_length=10)
    brand_id: str
    vehicle_brand_id: str
    scale_id: str
    price: Decimal = Field(ge=0)
    quantity_remaining: int = Field(default=1, ge=0)
    condition: str = Field(default="New", min_length=2, max_length=80)
    opening_parts_info: str | None = Field(default=None, max_length=240)
    seller_internal_tag: str | None = Field(default=None, max_length=80)
    tag_ids: list[str] = Field(default_factory=list)
    is_featured: bool = False
    is_active: bool = True


class ProductCreate(ProductBase):
    pass


class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=180)
    slug: str | None = Field(default=None, min_length=2, max_length=220)
    description: str | None = Field(default=None, min_length=10)
    brand_id: str | None = None
    vehicle_brand_id: str | None = None
    scale_id: str | None = None
    price: Decimal | None = Field(default=None, ge=0)
    quantity_remaining: int | None = Field(default=None, ge=0)
    condition: str | None = Field(default=None, min_length=2, max_length=80)
    opening_parts_info: str | None = Field(default=None, max_length=240)
    seller_internal_tag: str | None = Field(default=None, max_length=80)
    tag_ids: list[str] | None = None
    is_featured: bool | None = None
    is_active: bool | None = None


class ProductLikeUpdate(BaseModel):
    liked: bool


class ProductLikeOut(BaseModel):
    product_id: str
    like_count: int
    liked: bool


class ProductImageOrderUpdate(BaseModel):
    image_ids: list[str] = Field(min_length=1, max_length=5)


class ProductOut(BaseModel):
    id: str
    created_at: datetime
    name: str
    slug: str
    description: str
    price: Decimal
    quantity_remaining: int
    condition: str
    opening_parts_info: str | None
    seller_internal_tag: str | None
    like_count: int
    is_featured: bool
    is_active: bool
    brand: CatalogItemOut
    vehicle_brand: CatalogItemOut
    scale: CatalogItemOut
    tags: list[CatalogItemOut]
    images: list[ProductImageOut]

    model_config = {"from_attributes": True}


class ProductListResponse(BaseModel):
    items: list[ProductOut]
    total: int
