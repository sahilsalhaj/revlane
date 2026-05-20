from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db
from app.models.settings import SiteSetting
from app.schemas.checkout import WhatsAppCheckoutRequest, WhatsAppCheckoutResponse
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
    message, subtotal = build_checkout_message(payload.items, template)
    return WhatsAppCheckoutResponse(
        message=message,
        subtotal=subtotal,
        url=build_whatsapp_url(number, message),
    )
