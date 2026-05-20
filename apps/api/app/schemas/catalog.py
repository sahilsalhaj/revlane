from pydantic import BaseModel, Field


class CatalogItemBase(BaseModel):
    name: str = Field(min_length=1, max_length=140)
    slug: str = Field(min_length=1, max_length=160)
    is_active: bool = True


class CatalogItemCreate(CatalogItemBase):
    pass


class CatalogItemUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=140)
    slug: str | None = Field(default=None, min_length=1, max_length=160)
    is_active: bool | None = None


class CatalogItemOut(CatalogItemBase):
    id: str

    model_config = {"from_attributes": True}
