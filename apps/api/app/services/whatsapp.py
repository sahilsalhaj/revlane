from decimal import Decimal
from urllib.parse import quote

from app.schemas.checkout import CheckoutItem

DEFAULT_TEMPLATE = """Hello, I want to order:

{lines}

Subtotal: {subtotal}
"""


def format_money(value: Decimal) -> str:
    return f"INR {value:,.2f}"


def build_checkout_message(items: list[CheckoutItem], template: str = DEFAULT_TEMPLATE) -> tuple[str, Decimal]:
    subtotal = sum((item.price * item.quantity for item in items), Decimal("0"))
    lines = [
        f"{index}. {item.name} x {item.quantity} - {format_money(item.price * item.quantity)}"
        for index, item in enumerate(items, start=1)
    ]
    message = template.format(lines="\n".join(lines), subtotal=format_money(subtotal))
    return message.strip(), subtotal


def build_whatsapp_url(number: str, message: str) -> str:
    digits = "".join(character for character in number if character.isdigit())
    return f"https://wa.me/{digits}?text={quote(message)}"
