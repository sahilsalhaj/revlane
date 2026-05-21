from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db
from app.models.product import Product
from app.models.settings import SiteSetting
from app.schemas.checkout import CheckoutItem, WhatsAppCheckoutRequest, WhatsAppCheckoutResponse
from app.services.whatsapp import DEFAULT_TEMPLATE, build_checkout_message, build_whatsapp_url

router = APIRouter(prefix="/checkout", tags=["checkout"])


def get_setting(db: Session, key: str, fallback: str) -> str:
    setting = db.scalar(select(SiteSetting).where(SiteSetting.key == key))
    return setting.value if setting else fallback


@router.post("/whatsapp-message", response_model=WhatsAppCheckoutResponse)
def whatsapp_message(
    payload: WhatsAppCheckoutRequest, db: Session = Depends(get_db)
) -> WhatsAppCheckoutResponse:
    settings = get_settings()
    number = get_setting(db, "whatsapp_number", settings.whatsapp_number)
    template = get_setting(db, "whatsapp_message_template", DEFAULT_TEMPLATE)
    product_ids = [item.product_id for item in payload.items]
    products = {
        product.id: product
        for product in db.scalars(
            select(Product).where(Product.id.in_(product_ids), Product.is_active.is_(True))
        )
    }
    verified_items: list[CheckoutItem] = []
    for item in payload.items:
        product = products.get(item.product_id)
        if product is None:
            raise HTTPException(status_code=400, detail="Cart contains an unavailable product")
        if item.quantity > product.quantity_remaining:
            raise HTTPException(status_code=400, detail=f"Only {product.quantity_remaining} left for {product.name}")
        verified_items.append(
            CheckoutItem(
                product_id=product.id,
                name=product.name,
                quantity=item.quantity,
                price=product.price,
            )
        )

    message, subtotal = build_checkout_message(verified_items, template)
    return WhatsAppCheckoutResponse(
        message=message,
        subtotal=subtotal,
        url=build_whatsapp_url(number, message),
    )
