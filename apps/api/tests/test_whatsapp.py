from decimal import Decimal

from app.schemas.checkout import CheckoutItem
from app.services.whatsapp import build_checkout_message, build_whatsapp_url


def test_checkout_message_contains_products_quantities_and_subtotal():
    message, subtotal = build_checkout_message(
        [
            CheckoutItem(product_id="p1", name="Skyline R34", quantity=2, price=Decimal("1000")),
            CheckoutItem(product_id="p2", name="Porsche 911", quantity=1, price=Decimal("1500")),
        ]
    )

    assert "Skyline R34 x 2" in message
    assert "Porsche 911 x 1" in message
    assert "INR 3,500.00" in message
    assert subtotal == Decimal("3500")


def test_whatsapp_url_uses_digits_only_number():
    url = build_whatsapp_url("+91 99999 99999", "Hello world")

    assert url.startswith("https://wa.me/919999999999?")
    assert "Hello%20world" in url
