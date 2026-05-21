from pydantic import BaseModel, EmailStr, Field


class SellerOut(BaseModel):
    id: str
    email: EmailStr
    full_name: str
    shop_name: str | None = None
    phone_number: str | None = None
    location: str | None = None
    seller_status: str
    is_active: bool

    model_config = {"from_attributes": True}


class SellerApprovalUpdate(BaseModel):
    seller_status: str = Field(pattern="^(pending|approved|rejected)$")


class SettingsOut(BaseModel):
    whatsapp_number: str
    whatsapp_message_template: str


class SettingsUpdate(BaseModel):
    whatsapp_number: str | None = None
    whatsapp_message_template: str | None = None


class AnalyticsOut(BaseModel):
    sellers: int
    pending_sellers: int
    products: int
    active_products: int
    total_stock: int
