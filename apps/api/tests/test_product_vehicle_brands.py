from fastapi.testclient import TestClient

from app.models.catalog import Brand, Scale, VehicleBrand
from app.models.user import User
from conftest import auth_header


def test_seller_create_auto_generates_slug_and_requires_vehicle_brand(
    client: TestClient, seeded_marketplace: dict[str, object]
):
    seller = seeded_marketplace["seller"]
    brand = seeded_marketplace["brand"]
    vehicle_brand = seeded_marketplace["vehicle_brand"]
    scale = seeded_marketplace["scale"]
    assert isinstance(seller, User)
    assert isinstance(brand, Brand)
    assert isinstance(vehicle_brand, VehicleBrand)
    assert isinstance(scale, Scale)

    response = client.post(
        "/api/seller/products",
        headers=auth_header(seller),
        json={
            "name": "Nissan Silvia S15",
            "description": "Fresh Nissan Silvia collector model.",
            "brand_id": brand.id,
            "vehicle_brand_id": vehicle_brand.id,
            "scale_id": scale.id,
            "price": "1799.00",
            "quantity_remaining": 3,
            "opening_parts_info": "No",
            "tag_ids": [],
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert body["slug"] == "nissan-silvia-s15"
    assert body["vehicle_brand"]["slug"] == "nissan"


def test_products_filter_by_vehicle_brand(client: TestClient, seeded_marketplace: dict[str, object]):
    response = client.get("/api/products", params={"vehicle_brand": "nissan"})

    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 1
    assert body["items"][0]["vehicle_brand"]["slug"] == "nissan"
