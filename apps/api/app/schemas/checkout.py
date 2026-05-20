from decimal import Decimal

from pydantic import BaseModel, Field


class CheckoutItem(BaseModel):
    product_id: str
    name: str
    quantity: int = Field(ge=1)
    price: Decimal = Field(ge=0)


class WhatsAppCheckoutRequest(BaseModel):
    items: list[CheckoutItem] = Field(min_length=1)


class WhatsAppCheckoutResponse(BaseModel):
    message: str
    url: str
    subtotal: Decimal
