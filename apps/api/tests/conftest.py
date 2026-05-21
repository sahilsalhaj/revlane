from collections.abc import Generator
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.security import create_access_token, hash_password
from app.db.base import Base
from app.db.session import get_db
from app.main import create_app
from app.models.catalog import Brand, Scale, Tag, VehicleBrand
from app.models.product import Product, ProductImage
from app.models.user import User
from app.services.search import build_search_document_text


@pytest.fixture()
def db_session(tmp_path) -> Generator[Session, None, None]:
    engine = create_engine(f"sqlite:///{tmp_path / 'test.db'}", connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    app = create_app()

    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def seeded_marketplace(db_session: Session) -> dict[str, object]:
    brand = Brand(name="MINI GT", slug="mini-gt")
    other_brand = Brand(name="Kaido House", slug="kaido-house")
    vehicle_brand = VehicleBrand(name="Nissan", slug="nissan")
    other_vehicle_brand = VehicleBrand(name="Datsun", slug="datsun")
    scale = Scale(name="1:64", slug="1-64")
    tag_r34 = Tag(name="R34", slug="r34")
    tag_jdm = Tag(name="JDM", slug="jdm")
    admin = User(
        email="admin@example.com",
        full_name="Admin",
        password_hash=hash_password("password"),
        role="admin",
        seller_status="approved",
    )
    seller = User(
        email="seller@example.com",
        full_name="Seller One",
        password_hash=hash_password("password"),
        role="seller",
        seller_status="approved",
    )
    other_seller = User(
        email="other@example.com",
        full_name="Seller Two",
        password_hash=hash_password("password"),
        role="seller",
        seller_status="approved",
    )
    db_session.add_all([
        brand,
        other_brand,
        vehicle_brand,
        other_vehicle_brand,
        scale,
        tag_r34,
        tag_jdm,
        admin,
        seller,
        other_seller,
    ])
    db_session.flush()

    product = Product(
        seller_id=seller.id,
        brand_id=brand.id,
        vehicle_brand_id=vehicle_brand.id,
        scale_id=scale.id,
        name="MINI GT Nissan Skyline GT-R R34",
        slug="mini-gt-nissan-skyline-gt-r-r34",
        description="Detailed Skyline GT-R R34 model.",
        price=Decimal("1499"),
        quantity_remaining=4,
        condition="Mint card",
        opening_parts_info="Sealed body",
        seller_internal_tag="S1-R34",
        tags=[tag_r34, tag_jdm],
        images=[ProductImage(url="https://example.com/r34.webp", alt_text="R34", sort_order=0)],
    )
    product.search_document = build_search_document_text(
        product.name,
        product.slug,
        product.description,
        brand.name,
        scale.name,
        [tag_r34.name, tag_jdm.name],
        product.seller_internal_tag,
        vehicle_brand=vehicle_brand.name,
    )
    other_product = Product(
        seller_id=other_seller.id,
        brand_id=other_brand.id,
        vehicle_brand_id=other_vehicle_brand.id,
        scale_id=scale.id,
        name="Kaido House Datsun 510 Wagon",
        slug="kaido-house-datsun-510-wagon",
        description="Rare collector wagon model.",
        price=Decimal("1899"),
        quantity_remaining=2,
        condition="New boxed",
        opening_parts_info="Opening hood",
        seller_internal_tag="S2-KH",
        tags=[tag_jdm],
        images=[ProductImage(url="https://example.com/510.webp", alt_text="Datsun", sort_order=0)],
    )
    other_product.search_document = build_search_document_text(
        other_product.name,
        other_product.slug,
        other_product.description,
        other_brand.name,
        scale.name,
        [tag_jdm.name],
        other_product.seller_internal_tag,
        vehicle_brand=other_vehicle_brand.name,
    )
    db_session.add_all([product, other_product])
    db_session.commit()

    return {
        "admin": admin,
        "seller": seller,
        "other_seller": other_seller,
        "brand": brand,
        "vehicle_brand": vehicle_brand,
        "scale": scale,
        "product": product,
        "other_product": other_product,
    }


def auth_header(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id, user.role)}"}
