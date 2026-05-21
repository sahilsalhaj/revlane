from typing import TypeVar

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.api.deps import require_admin
from app.db.session import get_db
from app.models.catalog import Brand, Scale, Tag, VehicleBrand
from app.models.product import Product
from app.models.settings import SiteSetting
from app.models.user import User
from app.schemas.admin import AnalyticsOut, SellerApprovalUpdate, SellerOut, SettingsOut, SettingsUpdate
from app.schemas.catalog import CatalogItemCreate, CatalogItemOut, CatalogItemUpdate
from app.schemas.product import ProductOut
from app.services.whatsapp import DEFAULT_TEMPLATE

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])
CatalogModel = TypeVar("CatalogModel", Brand, Scale, Tag, VehicleBrand)


def get_or_404(db: Session, model: type[CatalogModel], item_id: str) -> CatalogModel:
    item = db.get(model, item_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Item not found")
    return item


def create_catalog_item(db: Session, model: type[CatalogModel], payload: CatalogItemCreate) -> CatalogModel:
    item = model(**payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def update_catalog_item(
    db: Session, model: type[CatalogModel], item_id: str, payload: CatalogItemUpdate
) -> CatalogModel:
    item = get_or_404(db, model, item_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, field, value)
    db.commit()
    db.refresh(item)
    return item


def delete_catalog_item(db: Session, model: type[CatalogModel], item_id: str) -> None:
    item = get_or_404(db, model, item_id)
    db.delete(item)
    db.commit()


@router.get("/sellers", response_model=list[SellerOut])
def sellers(db: Session = Depends(get_db)) -> list[User]:
    return list(
        db.scalars(
            select(User)
            .options(joinedload(User.seller_profile))
            .where(User.role == "seller")
            .order_by(User.created_at.desc())
        )
    )


@router.patch("/sellers/{seller_id}/approval", response_model=SellerOut)
def update_seller_approval(
    seller_id: str, payload: SellerApprovalUpdate, db: Session = Depends(get_db)
) -> User:
    seller = db.get(User, seller_id)
    if seller is None or seller.role != "seller":
        raise HTTPException(status_code=404, detail="Seller not found")
    seller.seller_status = payload.seller_status
    db.commit()
    db.refresh(seller)
    return seller


@router.delete("/sellers/{seller_id}", status_code=204)
def delete_pending_seller(seller_id: str, db: Session = Depends(get_db)) -> None:
    seller = db.get(User, seller_id)
    if seller is None or seller.role != "seller":
        raise HTTPException(status_code=404, detail="Seller not found")
    if seller.seller_status != "pending":
        raise HTTPException(status_code=400, detail="Only pending seller requests can be removed")
    db.delete(seller)
    db.commit()


@router.get("/products", response_model=list[ProductOut])
def products(db: Session = Depends(get_db)) -> list[Product]:
    return list(
        db.scalars(
            select(Product)
            .options(
                selectinload(Product.brand),
                selectinload(Product.vehicle_brand),
                selectinload(Product.scale),
                selectinload(Product.tags),
                selectinload(Product.images),
            )
            .order_by(Product.updated_at.desc())
        ).unique()
    )


@router.post("/brands", response_model=CatalogItemOut, status_code=201)
def create_brand(payload: CatalogItemCreate, db: Session = Depends(get_db)) -> Brand:
    return create_catalog_item(db, Brand, payload)


@router.patch("/brands/{item_id}", response_model=CatalogItemOut)
def update_brand(item_id: str, payload: CatalogItemUpdate, db: Session = Depends(get_db)) -> Brand:
    return update_catalog_item(db, Brand, item_id, payload)


@router.delete("/brands/{item_id}", status_code=204)
def delete_brand(item_id: str, db: Session = Depends(get_db)) -> None:
    delete_catalog_item(db, Brand, item_id)


@router.post("/vehicle-brands", response_model=CatalogItemOut, status_code=201)
def create_vehicle_brand(payload: CatalogItemCreate, db: Session = Depends(get_db)) -> VehicleBrand:
    return create_catalog_item(db, VehicleBrand, payload)


@router.patch("/vehicle-brands/{item_id}", response_model=CatalogItemOut)
def update_vehicle_brand(item_id: str, payload: CatalogItemUpdate, db: Session = Depends(get_db)) -> VehicleBrand:
    return update_catalog_item(db, VehicleBrand, item_id, payload)


@router.delete("/vehicle-brands/{item_id}", status_code=204)
def delete_vehicle_brand(item_id: str, db: Session = Depends(get_db)) -> None:
    delete_catalog_item(db, VehicleBrand, item_id)


@router.post("/scales", response_model=CatalogItemOut, status_code=201)
def create_scale(payload: CatalogItemCreate, db: Session = Depends(get_db)) -> Scale:
    return create_catalog_item(db, Scale, payload)


@router.patch("/scales/{item_id}", response_model=CatalogItemOut)
def update_scale(item_id: str, payload: CatalogItemUpdate, db: Session = Depends(get_db)) -> Scale:
    return update_catalog_item(db, Scale, item_id, payload)


@router.delete("/scales/{item_id}", status_code=204)
def delete_scale(item_id: str, db: Session = Depends(get_db)) -> None:
    delete_catalog_item(db, Scale, item_id)


@router.post("/tags", response_model=CatalogItemOut, status_code=201)
def create_tag(payload: CatalogItemCreate, db: Session = Depends(get_db)) -> Tag:
    return create_catalog_item(db, Tag, payload)


@router.patch("/tags/{item_id}", response_model=CatalogItemOut)
def update_tag(item_id: str, payload: CatalogItemUpdate, db: Session = Depends(get_db)) -> Tag:
    return update_catalog_item(db, Tag, item_id, payload)


@router.delete("/tags/{item_id}", status_code=204)
def delete_tag(item_id: str, db: Session = Depends(get_db)) -> None:
    delete_catalog_item(db, Tag, item_id)


def setting_value(db: Session, key: str, fallback: str) -> str:
    setting = db.scalar(select(SiteSetting).where(SiteSetting.key == key))
    return setting.value if setting else fallback


@router.get("/settings", response_model=SettingsOut)
def settings(db: Session = Depends(get_db)) -> SettingsOut:
    return SettingsOut(
        whatsapp_number=setting_value(db, "whatsapp_number", ""),
        whatsapp_message_template=setting_value(db, "whatsapp_message_template", DEFAULT_TEMPLATE),
    )


@router.patch("/settings", response_model=SettingsOut)
def update_settings(payload: SettingsUpdate, db: Session = Depends(get_db)) -> SettingsOut:
    for key, value in payload.model_dump(exclude_unset=True).items():
        if value is None:
            continue
        setting = db.scalar(select(SiteSetting).where(SiteSetting.key == key))
        if setting is None:
            setting = SiteSetting(key=key, value=value)
            db.add(setting)
        else:
            setting.value = value
    db.commit()
    return settings(db)


@router.get("/analytics", response_model=AnalyticsOut)
def analytics(db: Session = Depends(get_db)) -> AnalyticsOut:
    return AnalyticsOut(
        sellers=db.scalar(select(func.count()).select_from(User).where(User.role == "seller")) or 0,
        pending_sellers=db.scalar(
            select(func.count()).select_from(User).where(User.role == "seller", User.seller_status == "pending")
        )
        or 0,
        products=db.scalar(select(func.count()).select_from(Product)) or 0,
        active_products=db.scalar(select(func.count()).select_from(Product).where(Product.is_active.is_(True))) or 0,
        total_stock=db.scalar(select(func.coalesce(func.sum(Product.quantity_remaining), 0))) or 0,
    )
