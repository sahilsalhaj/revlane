from decimal import Decimal

from sqlalchemy.orm import Session

from app.models.product import Product, SeedProductTombstone
from app.models.catalog import Brand
from app.models.settings import SiteSetting
from app.seed import build_product, upsert_catalog, upsert_product, upsert_setting


def test_seed_product_upsert_preserves_existing_marketplace_state(
    db_session: Session, seeded_marketplace: dict[str, object]
):
    product = seeded_marketplace["product"]
    product.quantity_remaining = 7
    product.like_count = 5
    product.description = "Seller edited description."
    product.price = Decimal("1799.00")
    db_session.commit()

    seed_product = build_product(
        seller=seeded_marketplace["seller"],
        brand=seeded_marketplace["brand"],
        vehicle_brand=seeded_marketplace["vehicle_brand"],
        scale=seeded_marketplace["scale"],
        tags=[],
        name=product.name,
        description="Seed description.",
        price="1499.00",
        stock=4,
        opening_parts="No",
        internal_tag="SEED",
        image_url="/media/seed-image.png",
        featured=True,
        created_at=product.created_at,
    )

    upsert_product(db_session, seed_product)
    db_session.commit()
    db_session.refresh(product)

    assert product.quantity_remaining == 7
    assert product.like_count == 5
    assert product.description == "Seller edited description."
    assert product.price == Decimal("1799.00")


def test_seed_product_upsert_repairs_missing_search_document_and_image(
    db_session: Session, seeded_marketplace: dict[str, object]
):
    product = seeded_marketplace["product"]
    product.search_document = ""
    product.images = []
    db_session.commit()

    seed_product = build_product(
        seller=seeded_marketplace["seller"],
        brand=seeded_marketplace["brand"],
        vehicle_brand=seeded_marketplace["vehicle_brand"],
        scale=seeded_marketplace["scale"],
        tags=[],
        name=product.name,
        description="Seed description.",
        price="1499.00",
        stock=4,
        opening_parts="No",
        internal_tag="SEED",
        image_url="/media/seed-image.png",
        featured=True,
        created_at=product.created_at,
    )

    upsert_product(db_session, seed_product)
    db_session.commit()
    db_session.refresh(product)

    assert "nissan" in product.search_document
    assert [image.url for image in product.images] == ["/media/seed-image.png"]


def test_seed_product_upsert_respects_intentional_delete_tombstone(
    db_session: Session, seeded_marketplace: dict[str, object]
):
    product = seeded_marketplace["product"]
    db_session.delete(product)
    db_session.add(SeedProductTombstone(slug=product.slug, product_id=product.id))
    db_session.commit()

    seed_product = build_product(
        seller=seeded_marketplace["seller"],
        brand=seeded_marketplace["brand"],
        vehicle_brand=seeded_marketplace["vehicle_brand"],
        scale=seeded_marketplace["scale"],
        tags=[],
        name=product.name,
        description="Seed description.",
        price="1499.00",
        stock=4,
        opening_parts="No",
        internal_tag="SEED",
        image_url="/media/seed-image.png",
        featured=True,
        created_at=product.created_at,
    )

    assert upsert_product(db_session, seed_product) is None
    db_session.commit()

    assert db_session.query(Product).filter_by(slug=product.slug).one_or_none() is None


def test_seed_catalog_and_settings_do_not_overwrite_existing_admin_state(db_session: Session):
    brand = Brand(name="Custom Inno Name", slug="inno64", is_active=False)
    setting = SiteSetting(key="whatsapp_number", value="custom-number")
    db_session.add_all([brand, setting])
    db_session.commit()

    upsert_catalog(db_session, Brand, [("Inno64", "inno64")])
    upsert_setting(db_session, "whatsapp_number", "917975897308")
    db_session.commit()
    db_session.refresh(brand)
    db_session.refresh(setting)

    assert brand.name == "Custom Inno Name"
    assert brand.is_active is False
    assert setting.value == "custom-number"
