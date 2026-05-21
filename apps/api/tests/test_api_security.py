from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from app.core.security import hash_password
from app.models.product import Product, SeedProductTombstone
from app.models.user import User
from app.seed import LAUNCH_SEED_PRODUCT_SLUGS, build_product, upsert_product
from conftest import auth_header


def test_admin_routes_reject_missing_seller_and_tampered_tokens(
    client: TestClient, seeded_marketplace: dict[str, object]
):
    seller = seeded_marketplace["seller"]
    assert isinstance(seller, User)

    assert client.get("/api/admin/analytics").status_code == 401
    assert client.get("/api/admin/analytics", headers=auth_header(seller)).status_code == 403
    assert client.get("/api/admin/analytics", headers={"Authorization": "Bearer tampered.token"}).status_code == 401


def test_seller_cannot_modify_another_sellers_product(client: TestClient, seeded_marketplace: dict[str, object]):
    seller = seeded_marketplace["seller"]
    other_product = seeded_marketplace["other_product"]
    assert isinstance(seller, User)

    response = client.patch(
        f"/api/seller/products/{other_product.id}",
        headers=auth_header(seller),
        json={"price": "999.00"},
    )

    assert response.status_code == 404


def test_seller_create_product_rejects_invalid_payload(client: TestClient, seeded_marketplace: dict[str, object]):
    seller = seeded_marketplace["seller"]
    brand = seeded_marketplace["brand"]
    scale = seeded_marketplace["scale"]
    assert isinstance(seller, User)

    response = client.post(
        "/api/seller/products",
        headers=auth_header(seller),
        json={
            "name": "Bad Price Model",
            "slug": "bad-price-model",
            "description": "This payload should fail because price is negative.",
            "brand_id": brand.id,
            "scale_id": scale.id,
            "price": "-1",
            "quantity_remaining": 1,
            "condition": "New",
            "tag_ids": [],
        },
    )

    assert response.status_code == 422


def test_seller_cannot_self_feature_products(client: TestClient, seeded_marketplace: dict[str, object]):
    seller = seeded_marketplace["seller"]
    brand = seeded_marketplace["brand"]
    vehicle_brand = seeded_marketplace["vehicle_brand"]
    scale = seeded_marketplace["scale"]
    product = seeded_marketplace["product"]
    assert isinstance(seller, User)

    created = client.post(
        "/api/seller/products",
        headers=auth_header(seller),
        json={
            "name": "Seller Featured Attempt",
            "description": "Seller should not be able to promote this listing.",
            "brand_id": brand.id,
            "vehicle_brand_id": vehicle_brand.id,
            "scale_id": scale.id,
            "price": "1200.00",
            "quantity_remaining": 1,
            "opening_parts_info": "No",
            "tag_ids": [],
            "is_featured": True,
        },
    )
    updated = client.patch(
        f"/api/seller/products/{product.id}",
        headers=auth_header(seller),
        json={"is_featured": True},
    )

    assert created.status_code == 201
    assert created.json()["is_featured"] is False
    assert updated.status_code == 200
    assert updated.json()["is_featured"] is False


def test_upload_rejects_non_image_content_type(client: TestClient, seeded_marketplace: dict[str, object]):
    seller = seeded_marketplace["seller"]
    product = seeded_marketplace["product"]
    assert isinstance(seller, User)

    response = client.post(
        f"/api/seller/products/{product.id}/images",
        headers=auth_header(seller),
        files={"files": ("bad.txt", b"not image data", "text/plain")},
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Only JPG, PNG, and WebP images are allowed"


def test_upload_rejects_spoofed_image_content(client: TestClient, seeded_marketplace: dict[str, object]):
    seller = seeded_marketplace["seller"]
    product = seeded_marketplace["product"]
    assert isinstance(seller, User)

    response = client.post(
        f"/api/seller/products/{product.id}/images",
        headers=auth_header(seller),
        files={"files": ("fake.png", b"not actually a png", "image/png")},
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Uploaded file content does not match a supported image format"


def test_upload_rejects_more_than_five_product_images(client: TestClient, seeded_marketplace: dict[str, object]):
    seller = seeded_marketplace["seller"]
    product = seeded_marketplace["product"]
    assert isinstance(seller, User)

    png = b"\x89PNG\r\n\x1a\n" + b"0" * 32
    response = client.post(
        f"/api/seller/products/{product.id}/images",
        headers=auth_header(seller),
        files=[("files", (f"image-{index}.png", png, "image/png")) for index in range(5)],
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "A product can have up to 5 images"


def test_seller_can_delete_product_image_metadata(client: TestClient, seeded_marketplace: dict[str, object]):
    seller = seeded_marketplace["seller"]
    product = seeded_marketplace["product"]
    assert isinstance(seller, User)

    image_id = product.images[0].id
    response = client.delete(
        f"/api/seller/products/{product.id}/images/{image_id}",
        headers=auth_header(seller),
    )

    assert response.status_code == 200
    assert response.json()["images"] == []


def test_seller_deleted_seed_product_does_not_reappear_after_seed_run(
    client: TestClient, seeded_marketplace: dict[str, object], db_session
):
    seller = seeded_marketplace["seller"]
    product = seeded_marketplace["product"]
    brand = seeded_marketplace["brand"]
    vehicle_brand = seeded_marketplace["vehicle_brand"]
    scale = seeded_marketplace["scale"]
    assert isinstance(seller, User)

    seed_slug = "nissan-r34-top-secret"
    assert seed_slug in LAUNCH_SEED_PRODUCT_SLUGS
    product.slug = seed_slug
    product.name = "Nissan R34 Top Secret"
    created_at = product.created_at
    db_session.commit()

    response = client.delete(
        f"/api/seller/products/{product.id}",
        headers=auth_header(seller),
    )

    assert response.status_code == 204
    assert db_session.get(Product, product.id) is None
    assert db_session.scalar(select(SeedProductTombstone).where(SeedProductTombstone.slug == seed_slug)) is not None
    FreshSession = sessionmaker(bind=db_session.get_bind(), autoflush=False, autocommit=False)
    with FreshSession() as fresh_db:
        assert fresh_db.get(Product, product.id) is None
        assert fresh_db.scalar(select(SeedProductTombstone).where(SeedProductTombstone.slug == seed_slug)) is not None

    seed_product = build_product(
        seller=seller,
        brand=brand,
        vehicle_brand=vehicle_brand,
        scale=scale,
        tags=[],
        name="Nissan R34 Top Secret",
        description="Seed product should stay deleted after seller deletion.",
        price="2800.00",
        stock=2,
        opening_parts="No",
        internal_tag="SAH-R34-TS",
        image_url="/media/products/seed-top-secret-r34.png",
        featured=True,
        created_at=created_at,
    )
    assert upsert_product(db_session, seed_product) is None
    db_session.commit()

    assert db_session.scalar(select(Product).where(Product.slug == seed_slug)) is None


def test_seller_created_product_delete_persists_without_seed_tombstone(
    client: TestClient, seeded_marketplace: dict[str, object], db_session
):
    seller = seeded_marketplace["seller"]
    product = seeded_marketplace["product"]
    assert isinstance(seller, User)
    product_id = product.id
    product_slug = product.slug

    response = client.delete(
        f"/api/seller/products/{product_id}",
        headers=auth_header(seller),
    )

    assert response.status_code == 204
    assert all(item["id"] != product_id for item in client.get("/api/products").json()["items"])
    assert all(
        item["id"] != product_id
        for item in client.get("/api/seller/products", headers=auth_header(seller)).json()
    )
    assert db_session.get(Product, product_id) is None
    assert db_session.scalar(select(SeedProductTombstone).where(SeedProductTombstone.slug == product_slug)) is None

    FreshSession = sessionmaker(bind=db_session.get_bind(), autoflush=False, autocommit=False)
    with FreshSession() as fresh_db:
        assert fresh_db.get(Product, product_id) is None


def test_seller_image_upload_stores_public_storage_url(client: TestClient, seeded_marketplace: dict[str, object], monkeypatch):
    seller = seeded_marketplace["seller"]
    product = seeded_marketplace["product"]
    assert isinstance(seller, User)

    async def fake_save_product_image(file, upload_dir):
        assert upload_dir
        return "https://example.supabase.co/storage/v1/object/public/products/seller-products/upload.png"

    monkeypatch.setattr("app.api.routes.seller.save_product_image", fake_save_product_image)
    png = b"\x89PNG\r\n\x1a\n" + b"0" * 32
    response = client.post(
        f"/api/seller/products/{product.id}/images",
        headers=auth_header(seller),
        files={"files": ("upload.png", png, "image/png")},
    )

    assert response.status_code == 200
    assert response.json()["images"][-1]["url"].startswith("https://example.supabase.co/storage/v1/object/public/")


def test_seller_multi_image_upload_keeps_successful_images(
    client: TestClient, seeded_marketplace: dict[str, object], monkeypatch
):
    seller = seeded_marketplace["seller"]
    product = seeded_marketplace["product"]
    assert isinstance(seller, User)

    async def fake_save_product_image(file, upload_dir):
        if file.filename == "bad.png":
            raise HTTPException(status_code=400, detail="bad image")
        return f"https://example.supabase.co/storage/v1/object/public/products/seller-products/{file.filename}"

    monkeypatch.setattr("app.api.routes.seller.save_product_image", fake_save_product_image)
    png = b"\x89PNG\r\n\x1a\n" + b"0" * 32
    response = client.post(
        f"/api/seller/products/{product.id}/images",
        headers=auth_header(seller),
        files=[
            ("files", ("good.png", png, "image/png")),
            ("files", ("bad.png", png, "image/png")),
        ],
    )

    assert response.status_code == 200
    assert response.headers["X-Image-Upload-Failed-Count"] == "1"
    assert response.json()["images"][-1]["url"].endswith("/good.png")


def test_seller_delete_image_removes_storage_before_metadata(
    client: TestClient, seeded_marketplace: dict[str, object], monkeypatch
):
    seller = seeded_marketplace["seller"]
    product = seeded_marketplace["product"]
    assert isinstance(seller, User)
    product.images[0].url = "https://example.supabase.co/storage/v1/object/public/products/seller-products/delete.png"
    image_id = product.images[0].id
    deleted = []

    def fake_delete_product_image_file(url, upload_dir=None, *, strict=False):
        assert strict is True
        deleted.append(url)

    monkeypatch.setattr("app.api.routes.seller.delete_product_image_file", fake_delete_product_image_file)

    response = client.delete(
        f"/api/seller/products/{product.id}/images/{image_id}",
        headers=auth_header(seller),
    )

    assert response.status_code == 200
    assert deleted == ["https://example.supabase.co/storage/v1/object/public/products/seller-products/delete.png"]


def test_seller_can_reorder_product_images(client: TestClient, seeded_marketplace: dict[str, object], db_session):
    seller = seeded_marketplace["seller"]
    product = seeded_marketplace["product"]
    assert isinstance(seller, User)

    product.images.append(type(product.images[0])(url="/media/products/second.png", alt_text="Second", sort_order=1))
    db_session.commit()
    db_session.refresh(product)
    image_ids = [image.id for image in product.images]

    response = client.patch(
        f"/api/seller/products/{product.id}/images/order",
        headers=auth_header(seller),
        json={"image_ids": list(reversed(image_ids))},
    )

    assert response.status_code == 200
    assert [image["id"] for image in response.json()["images"]] == list(reversed(image_ids))


def test_admin_can_approve_seller(client: TestClient, seeded_marketplace: dict[str, object]):
    admin = seeded_marketplace["admin"]
    seller = seeded_marketplace["seller"]
    assert isinstance(admin, User)
    assert isinstance(seller, User)

    response = client.patch(
        f"/api/admin/sellers/{seller.id}/approval",
        headers=auth_header(admin),
        json={"seller_status": "rejected"},
    )

    assert response.status_code == 200
    assert response.json()["seller_status"] == "rejected"


def test_pending_seller_can_login_but_cannot_access_inventory_until_approved(
    client: TestClient, seeded_marketplace: dict[str, object], db_session
):
    admin = seeded_marketplace["admin"]
    brand = seeded_marketplace["brand"]
    vehicle_brand = seeded_marketplace["vehicle_brand"]
    scale = seeded_marketplace["scale"]
    assert isinstance(admin, User)

    pending = User(
        email="pending@example.com",
        full_name="Pending Seller",
        password_hash=hash_password("SellerPass123"),
        role="seller",
        seller_status="pending",
    )
    db_session.add(pending)
    db_session.commit()

    login = client.post("/api/auth/login", json={"email": "pending@example.com", "password": "SellerPass123"})
    assert login.status_code == 200
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    assert client.get("/api/seller/products", headers=headers).status_code == 403
    rejected_create = client.post(
        "/api/seller/products",
        headers=headers,
        json={
            "name": "Pending Seller Model",
            "description": "Should not be writable before approval.",
            "brand_id": brand.id,
            "vehicle_brand_id": vehicle_brand.id,
            "scale_id": scale.id,
            "price": "1200.00",
            "quantity_remaining": 1,
            "condition": "New",
            "tag_ids": [],
        },
    )
    assert rejected_create.status_code == 403

    approval = client.patch(
        f"/api/admin/sellers/{pending.id}/approval",
        headers=auth_header(admin),
        json={"seller_status": "approved"},
    )
    assert approval.status_code == 200

    assert client.get("/api/seller/products", headers=headers).status_code == 200
    approved_create = client.post(
        "/api/seller/products",
        headers=headers,
        json={
            "name": "Approved Seller Model",
            "description": "Writable immediately after approval.",
            "brand_id": brand.id,
            "vehicle_brand_id": vehicle_brand.id,
            "scale_id": scale.id,
            "price": "1200.00",
            "quantity_remaining": 1,
            "condition": "New",
            "tag_ids": [],
        },
    )
    assert approved_create.status_code == 201


def test_admin_can_remove_pending_seller_only(client: TestClient, seeded_marketplace: dict[str, object], db_session):
    admin = seeded_marketplace["admin"]
    approved_seller = seeded_marketplace["seller"]
    assert isinstance(admin, User)
    assert isinstance(approved_seller, User)
    pending = User(
        email="stale@example.com",
        full_name="Stale Seller",
        password_hash=hash_password("password"),
        role="seller",
        seller_status="pending",
    )
    db_session.add(pending)
    db_session.commit()

    blocked = client.delete(f"/api/admin/sellers/{approved_seller.id}", headers=auth_header(admin))
    removed = client.delete(f"/api/admin/sellers/{pending.id}", headers=auth_header(admin))

    assert blocked.status_code == 400
    assert removed.status_code == 204
    assert db_session.get(User, pending.id) is None
