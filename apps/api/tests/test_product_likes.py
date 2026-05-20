from fastapi.testclient import TestClient


def test_product_likes_update_aggregate_count(client: TestClient, seeded_marketplace: dict[str, object]):
    product = seeded_marketplace["product"]

    liked = client.post(f"/api/products/{product.id}/likes", json={"liked": True})
    assert liked.status_code == 200
    assert liked.json() == {"product_id": product.id, "like_count": 1, "liked": True}

    product_response = client.get(f"/api/products/{product.slug}")
    assert product_response.status_code == 200
    assert product_response.json()["like_count"] == 1

    unliked = client.post(f"/api/products/{product.id}/likes", json={"liked": False})
    assert unliked.status_code == 200
    assert unliked.json()["like_count"] == 0
