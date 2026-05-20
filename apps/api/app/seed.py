from decimal import Decimal

from sqlalchemy import select

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models.catalog import Brand, Scale, Tag
from app.models.product import Product, ProductImage
from app.models.settings import SiteSetting
from app.models.user import SellerProfile, User
from app.services.search import build_search_document_text
from app.services.whatsapp import DEFAULT_TEMPLATE


def upsert_catalog(db, model, items: list[tuple[str, str]]):
    records = {}
    for name, slug in items:
        record = db.scalar(select(model).where(model.slug == slug))
        if record is None:
            record = model(name=name, slug=slug, is_active=True)
            db.add(record)
        records[slug] = record
    db.flush()
    return records


def run() -> None:
    Base.metadata.create_all(bind=engine)
    settings = get_settings()
    db = SessionLocal()
    try:
        brands = upsert_catalog(
            db,
            Brand,
            [
                ("Hot Wheels", "hot-wheels"),
                ("MINI GT", "mini-gt"),
                ("Tarmac Works", "tarmac-works"),
                ("Inno64", "inno64"),
                ("AutoArt", "autoart"),
                ("Kaido House", "kaido-house"),
            ],
        )
        scales = upsert_catalog(db, Scale, [("1:64", "1-64"), ("1:43", "1-43"), ("1:18", "1-18")])
        tags = upsert_catalog(
            db,
            Tag,
            [
                ("JDM", "jdm"),
                ("Nissan Skyline", "nissan-skyline"),
                ("R34", "r34"),
                ("Porsche", "porsche"),
                ("Limited", "limited"),
            ],
        )

        admin = db.scalar(select(User).where(User.email == "admin@diecast.local"))
        if admin is None:
            admin = User(
                email="admin@diecast.local",
                full_name="Marketplace Admin",
                password_hash=hash_password("admin123"),
                role="admin",
                seller_status="approved",
            )
            db.add(admin)

        seller = db.scalar(select(User).where(User.email == "seller@diecast.local"))
        if seller is None:
            seller = User(
                email="seller@diecast.local",
                full_name="Apex Collectibles",
                password_hash=hash_password("seller123"),
                role="seller",
                seller_status="approved",
            )
            db.add(seller)
            db.flush()
            db.add(SellerProfile(user_id=seller.id, shop_name="Apex Collectibles", internal_tag="APX"))

        db.flush()
        product = db.scalar(select(Product).where(Product.slug == "mini-gt-nissan-skyline-r34-bayside-blue"))
        if product is None:
            product = Product(
                seller_id=seller.id,
                brand_id=brands["mini-gt"].id,
                scale_id=scales["1-64"].id,
                name="MINI GT Nissan Skyline GT-R R34 Bayside Blue",
                slug="mini-gt-nissan-skyline-r34-bayside-blue",
                description="Premium 1:64 Skyline GT-R R34 with crisp stance, collector packaging, and accurate detailing.",
                price=Decimal("1499.00"),
                quantity_remaining=8,
                condition="Mint card",
                opening_parts_info="Sealed body",
                seller_internal_tag="APX-R34-001",
                is_featured=True,
                tags=[tags["jdm"], tags["nissan-skyline"], tags["r34"], tags["limited"]],
                images=[
                    ProductImage(
                        url="/assets/diecast-r34.png",
                        alt_text="Blue diecast sports car",
                        sort_order=0,
                    )
                ],
            )
            product.search_document = build_search_document_text(
                product.name,
                product.slug,
                product.description,
                brands["mini-gt"].name,
                scales["1-64"].name,
                [tag.name for tag in product.tags],
                product.seller_internal_tag,
            )
            db.add(product)
        else:
            product.search_document = build_search_document_text(
                product.name,
                product.slug,
                product.description,
                brands["mini-gt"].name,
                scales["1-64"].name,
                [tag.name for tag in product.tags],
                product.seller_internal_tag,
            )
            if product.images:
                product.images[0].url = "/assets/diecast-r34.png"

        kaido_product = db.scalar(select(Product).where(Product.slug == "kaido-house-datsun-510-wagon"))
        if kaido_product is None:
            kaido_product = Product(
                seller_id=seller.id,
                brand_id=brands["kaido-house"].id,
                scale_id=scales["1-64"].id,
                name="Kaido House Datsun 510 Wagon",
                slug="kaido-house-datsun-510-wagon",
                description="Collector-focused Kaido House wagon with premium paint, metal base, and display packaging.",
                price=Decimal("1899.00"),
                quantity_remaining=5,
                condition="New boxed",
                opening_parts_info="Opening hood",
                seller_internal_tag="APX-KH-510",
                is_featured=True,
                tags=[tags["jdm"], tags["limited"]],
                images=[
                    ProductImage(
                        url="/assets/diecast-kaido.png",
                        alt_text="Classic collector car model",
                        sort_order=0,
                    )
                ],
            )
            kaido_product.search_document = build_search_document_text(
                kaido_product.name,
                kaido_product.slug,
                kaido_product.description,
                brands["kaido-house"].name,
                scales["1-64"].name,
                [tag.name for tag in kaido_product.tags],
                kaido_product.seller_internal_tag,
            )
            db.add(kaido_product)
        else:
            kaido_product.search_document = build_search_document_text(
                kaido_product.name,
                kaido_product.slug,
                kaido_product.description,
                brands["kaido-house"].name,
                scales["1-64"].name,
                [tag.name for tag in kaido_product.tags],
                kaido_product.seller_internal_tag,
            )
            if kaido_product.images:
                kaido_product.images[0].url = "/assets/diecast-kaido.png"

        for key, value in {
            "whatsapp_number": settings.whatsapp_number,
            "whatsapp_message_template": DEFAULT_TEMPLATE,
        }.items():
            setting = db.scalar(select(SiteSetting).where(SiteSetting.key == key))
            if setting is None:
                db.add(SiteSetting(key=key, value=value))

        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    run()
