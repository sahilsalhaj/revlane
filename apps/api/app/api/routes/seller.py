from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import require_seller
from app.core.config import get_settings
from app.db.session import get_db
from app.models.catalog import Brand, Scale, Tag
from app.models.product import Product, ProductImage
from app.models.user import User
from app.schemas.product import ProductCreate, ProductOut, ProductUpdate
from app.services.search import build_search_document_text
from app.services.uploads import save_product_image

router = APIRouter(prefix="/seller", tags=["seller"])
MAX_PRODUCT_IMAGES = 5


def load_product_for_seller(db: Session, product_id: str, seller_id: str) -> Product:
    product = db.scalar(select(Product).where(Product.id == product_id, Product.seller_id == seller_id))
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


def apply_product_payload(db: Session, product: Product, payload: ProductCreate | ProductUpdate) -> None:
    data = payload.model_dump(exclude_unset=True)
    tag_ids = data.pop("tag_ids", None)
    if "brand_id" in data and db.get(Brand, data["brand_id"]) is None:
        raise HTTPException(status_code=400, detail="Unknown brand")
    if "scale_id" in data and db.get(Scale, data["scale_id"]) is None:
        raise HTTPException(status_code=400, detail="Unknown scale")
    for field, value in data.items():
        setattr(product, field, value)
    if tag_ids is not None:
        product.tags = list(db.scalars(select(Tag).where(Tag.id.in_(tag_ids), Tag.is_active.is_(True))))
    refresh_product_search_document(db, product)


def refresh_product_search_document(db: Session, product: Product) -> None:
    brand = product.brand or db.get(Brand, product.brand_id)
    scale = product.scale or db.get(Scale, product.scale_id)
    product.search_document = build_search_document_text(
        name=product.name,
        slug=product.slug,
        description=product.description,
        brand=brand.name if brand else "",
        scale=scale.name if scale else "",
        tags=[tag.name for tag in product.tags],
        seller_internal_tag=product.seller_internal_tag,
    )


@router.get("/products", response_model=list[ProductOut])
def seller_products(
    seller: User = Depends(require_seller), db: Session = Depends(get_db)
) -> list[Product]:
    return list(
        db.scalars(
            select(Product)
            .options(
                selectinload(Product.brand),
                selectinload(Product.scale),
                selectinload(Product.tags),
                selectinload(Product.images),
            )
            .where(Product.seller_id == seller.id)
            .order_by(Product.updated_at.desc())
        )
        .unique()
    )


@router.post("/products", response_model=ProductOut, status_code=201)
def create_product(
    payload: ProductCreate,
    seller: User = Depends(require_seller),
    db: Session = Depends(get_db),
) -> Product:
    product = Product(seller_id=seller.id, **payload.model_dump(exclude={"tag_ids"}))
    apply_product_payload(db, product, payload)
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@router.patch("/products/{product_id}", response_model=ProductOut)
def update_product(
    product_id: str,
    payload: ProductUpdate,
    seller: User = Depends(require_seller),
    db: Session = Depends(get_db),
) -> Product:
    product = load_product_for_seller(db, product_id, seller.id)
    apply_product_payload(db, product, payload)
    db.commit()
    db.refresh(product)
    return product


@router.delete("/products/{product_id}", status_code=204)
def delete_product(
    product_id: str,
    seller: User = Depends(require_seller),
    db: Session = Depends(get_db),
) -> None:
    product = load_product_for_seller(db, product_id, seller.id)
    db.delete(product)
    db.commit()


@router.post("/products/{product_id}/images", response_model=ProductOut)
async def upload_images(
    product_id: str,
    files: list[UploadFile] = File(...),
    seller: User = Depends(require_seller),
    db: Session = Depends(get_db),
) -> Product:
    product = load_product_for_seller(db, product_id, seller.id)
    settings = get_settings()
    if len(product.images) + len(files) > MAX_PRODUCT_IMAGES:
        raise HTTPException(status_code=400, detail="A product can have up to 5 images")
    start_order = len(product.images)
    for index, file in enumerate(files, start=start_order):
        url = await save_product_image(file, settings.upload_dir)
        product.images.append(ProductImage(url=url, alt_text=product.name, sort_order=index))
    db.commit()
    db.refresh(product)
    return product
