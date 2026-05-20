from datetime import UTC, datetime, timedelta
from decimal import Decimal
from pathlib import Path

from sqlalchemy import select

from app.catalog_data import VEHICLE_BRANDS
from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.catalog import Brand, Scale, Tag, VehicleBrand
from app.models.product import Product, ProductImage
from app.models.settings import SiteSetting
from app.models.user import SellerProfile, User
from app.services.search import build_search_document_text
from app.services.uploads import register_seed_product_image
from app.services.whatsapp import DEFAULT_TEMPLATE


def slugify(value: str) -> str:
    return "-".join("".join(character.lower() if character.isalnum() else " " for character in value).split())


def upsert_catalog(db, model, items: list[tuple[str, str]]):
    records = {}
    for name, slug in items:
        record = db.scalar(select(model).where(model.slug == slug))
        if record is None:
            record = model(name=name, slug=slug, is_active=True)
            db.add(record)
        else:
            record.name = name
            record.is_active = True
        records[slug] = record
    db.flush()
    return records


def upsert_seller(db, email: str, full_name: str, password: str, shop_name: str, internal_tag: str) -> User:
    seller = db.scalar(select(User).where(User.email == email))
    if seller is None:
        seller = User(
            email=email,
            full_name=full_name,
            password_hash=hash_password(password),
            role="seller",
            seller_status="approved",
        )
        db.add(seller)
        db.flush()
    else:
        seller.full_name = full_name
        seller.password_hash = hash_password(password)
        seller.role = "seller"
        seller.seller_status = "approved"
        seller.is_active = True

    if seller.seller_profile is None:
        db.add(SellerProfile(user_id=seller.id, shop_name=shop_name, internal_tag=internal_tag))
    else:
        seller.seller_profile.shop_name = shop_name
        seller.seller_profile.internal_tag = internal_tag
    return seller


def build_product(
    seller: User,
    brand: Brand,
    vehicle_brand: VehicleBrand,
    scale: Scale,
    tags: list[Tag],
    name: str,
    description: str,
    price: str,
    stock: int,
    opening_parts: str,
    internal_tag: str,
    image_url: str,
    featured: bool,
    created_at: datetime,
) -> Product:
    product = Product(
        seller_id=seller.id,
        brand_id=brand.id,
        vehicle_brand_id=vehicle_brand.id,
        scale_id=scale.id,
        name=name,
        slug=slugify(name),
        description=description,
        price=Decimal(price),
        quantity_remaining=stock,
        condition="New",
        opening_parts_info=opening_parts,
        seller_internal_tag=internal_tag,
        is_featured=featured,
        is_active=True,
        tags=tags,
        images=[ProductImage(url=image_url, alt_text=name, sort_order=0)],
    )
    product.search_document = build_search_document_text(
        product.name,
        product.slug,
        product.description,
        brand.name,
        scale.name,
        [tag.name for tag in tags],
        product.seller_internal_tag,
        vehicle_brand=vehicle_brand.name,
    )
    product.created_at = created_at
    product.updated_at = created_at
    return product


def upsert_product(db, product: Product) -> Product:
    existing_product = db.scalar(select(Product).where(Product.slug == product.slug))
    if existing_product is None:
        db.add(product)
        return product

    existing_product.seller_id = product.seller_id
    existing_product.brand_id = product.brand_id
    existing_product.vehicle_brand_id = product.vehicle_brand_id
    existing_product.scale_id = product.scale_id
    existing_product.name = product.name
    existing_product.description = product.description
    existing_product.price = product.price
    existing_product.quantity_remaining = product.quantity_remaining
    existing_product.condition = product.condition
    existing_product.opening_parts_info = product.opening_parts_info
    existing_product.seller_internal_tag = product.seller_internal_tag
    existing_product.is_featured = product.is_featured
    existing_product.is_active = product.is_active
    existing_product.search_document = product.search_document
    existing_product.tags = product.tags
    existing_product.images = [
        ProductImage(url=image.url, alt_text=image.alt_text, sort_order=image.sort_order) for image in product.images
    ]
    return existing_product


def run() -> None:
    settings = get_settings()
    sample_dir = Path(__file__).parent / "sample_images"
    db = SessionLocal()
    try:
        brands = upsert_catalog(
            db,
            Brand,
            [
                ("Inno64", "inno64"),
                ("TimeMicro", "timemicro"),
                ("Maisto", "maisto"),
                ("Ignition Model", "ignition-model"),
                ("MINI GT", "mini-gt"),
                ("Tarmac Works", "tarmac-works"),
            ],
        )
        vehicle_brands = upsert_catalog(db, VehicleBrand, VEHICLE_BRANDS)
        scales = upsert_catalog(db, Scale, [("1:64", "1-64"), ("1:18", "1-18"), ("1:43", "1-43")])
        tags = upsert_catalog(
            db,
            Tag,
            [
                ("Nissan", "nissan"),
                ("Mazda", "mazda"),
                ("Lamborghini", "lamborghini"),
                ("R34", "r34"),
                ("RX7", "rx7"),
                ("Top Secret", "top-secret"),
                ("Z Tune", "z-tune"),
            ],
        )

        admin = db.scalar(select(User).where(User.email == "admin@revlane.in"))
        if admin is None:
            admin = User(
                email="admin@revlane.in",
                full_name="RevLane Admin",
                password_hash=hash_password("admin123"),
                role="admin",
                seller_status="approved",
            )
            db.add(admin)
        else:
            admin.full_name = "RevLane Admin"
            admin.password_hash = hash_password("admin123")
            admin.role = "admin"
            admin.seller_status = "approved"
            admin.is_active = True

        sahil = upsert_seller(db, "sahil@revlane.in", "Sahil", "sahil123", "Sahil Collectibles", "SAH")
        mahadev = upsert_seller(db, "mahadev@revlane.in", "Mahadev", "mahadev123", "Mahadev Models", "MHD")
        db.flush()

        old_emails = [
            "seller@diecast.local",
            "admin@diecast.local",
            "sahil@revlane.local",
            "mahadev@revlane.local",
            "admin@revlane.local",
        ]
        for old_user in db.scalars(select(User).where(User.email.in_(old_emails))):
            old_user.is_active = False
        db.flush()

        image_urls = {
            "top_secret_r34": register_seed_product_image(
                sample_dir / "top_secret_r34.png", settings.upload_dir, "seed-top-secret-r34.png"
            ),
            "rx7": register_seed_product_image(sample_dir / "rx7.png", settings.upload_dir, "seed-rx7.png"),
            "aventador": register_seed_product_image(
                sample_dir / "aventador.png", settings.upload_dir, "seed-aventador.png"
            ),
            "r34_z_tune": register_seed_product_image(
                sample_dir / "r34_z_tune.png", settings.upload_dir, "seed-r34-z-tune.png"
            ),
        }

        now = datetime.now(UTC)
        products = [
            build_product(
                seller=sahil,
                brand=brands["inno64"],
                vehicle_brand=vehicle_brands["nissan"],
                scale=scales["1-64"],
                tags=[tags["nissan"], tags["r34"], tags["top-secret"]],
                name="Nissan R34 Top Secret",
                description="Inno64 1:64 Nissan R34 Top Secret collector model with clean display-ready presentation.",
                price="2800.00",
                stock=2,
                opening_parts="No",
                internal_tag="SAH-R34-TS",
                image_url=image_urls["top_secret_r34"],
                featured=True,
                created_at=now - timedelta(minutes=3),
            ),
            build_product(
                seller=sahil,
                brand=brands["timemicro"],
                vehicle_brand=vehicle_brands["mazda"],
                scale=scales["1-64"],
                tags=[tags["mazda"], tags["rx7"]],
                name="Mazda RX7 with Han's Figure",
                description="TimeMicro 1:64 Mazda RX7 with Han's Figure, a character-led display piece for film and JDM collectors.",
                price="4000.00",
                stock=1,
                opening_parts="No",
                internal_tag="SAH-RX7-HAN",
                image_url=image_urls["rx7"],
                featured=True,
                created_at=now - timedelta(minutes=2),
            ),
            build_product(
                seller=mahadev,
                brand=brands["maisto"],
                vehicle_brand=vehicle_brands["lamborghini"],
                scale=scales["1-18"],
                tags=[tags["lamborghini"]],
                name="Lamborghini Aventador",
                description="Maisto 1:18 Lamborghini Aventador with opening doors, bonnet, and boot.",
                price="2500.00",
                stock=5,
                opening_parts="Yes - doors, bonnet, boot",
                internal_tag="MHD-AVENTADOR",
                image_url=image_urls["aventador"],
                featured=True,
                created_at=now - timedelta(minutes=1),
            ),
            build_product(
                seller=mahadev,
                brand=brands["ignition-model"],
                vehicle_brand=vehicle_brands["nissan"],
                scale=scales["1-64"],
                tags=[tags["nissan"], tags["r34"], tags["z-tune"]],
                name="Nissan R34 Z Tune",
                description="Ignition Model 1:64 Nissan R34 Z Tune with premium collector proportions and limited-stock availability.",
                price="3900.00",
                stock=1,
                opening_parts="No",
                internal_tag="MHD-R34-ZT",
                image_url=image_urls["r34_z_tune"],
                featured=True,
                created_at=now,
            ),
        ]
        for product in products:
            upsert_product(db, product)

        settings_values = {
            "whatsapp_number": "917975897308",
            "whatsapp_message_template": DEFAULT_TEMPLATE,
        }
        for key, value in settings_values.items():
            setting = db.scalar(select(SiteSetting).where(SiteSetting.key == key))
            if setting is None:
                db.add(SiteSetting(key=key, value=value))
            else:
                setting.value = value

        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    run()
