from decimal import Decimal

from fastapi.testclient import TestClient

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


def test_checkout_endpoint_uses_server_product_name_price_and_stock(
    client: TestClient, seeded_marketplace: dict[str, object]
):
    product = seeded_marketplace["product"]

    tampered = client.post(
        "/api/checkout/whatsapp-message",
        json={
            "items": [
                {
                    "product_id": product.id,
                    "name": "Fake Name",
                    "quantity": 2,
                    "price": "1.00",
                }
            ]
        },
    )
    overstock = client.post(
        "/api/checkout/whatsapp-message",
        json={
            "items": [
                {
                    "product_id": product.id,
                    "name": product.name,
                    "quantity": product.quantity_remaining + 1,
                    "price": str(product.price),
                }
            ]
        },
    )

    assert tampered.status_code == 200
    assert product.name in tampered.json()["message"]
    assert "Fake Name" not in tampered.json()["message"]
    assert "INR 2,998.00" in tampered.json()["message"]
    assert overstock.status_code == 400
