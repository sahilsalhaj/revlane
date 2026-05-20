from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.catalog import Brand, Scale, Tag, VehicleBrand
from app.schemas.catalog import CatalogItemOut

router = APIRouter(prefix="/catalog", tags=["catalog"])


@router.get("/brands", response_model=list[CatalogItemOut])
def brands(db: Session = Depends(get_db)) -> list[Brand]:
    return list(db.scalars(select(Brand).where(Brand.is_active.is_(True)).order_by(Brand.name)))


@router.get("/vehicle-brands", response_model=list[CatalogItemOut])
def vehicle_brands(db: Session = Depends(get_db)) -> list[VehicleBrand]:
    return list(db.scalars(select(VehicleBrand).where(VehicleBrand.is_active.is_(True)).order_by(VehicleBrand.name)))


@router.get("/scales", response_model=list[CatalogItemOut])
def scales(db: Session = Depends(get_db)) -> list[Scale]:
    return list(db.scalars(select(Scale).where(Scale.is_active.is_(True)).order_by(Scale.name)))


@router.get("/tags", response_model=list[CatalogItemOut])
def tags(db: Session = Depends(get_db)) -> list[Tag]:
    return list(db.scalars(select(Tag).order_by(Tag.name)))
