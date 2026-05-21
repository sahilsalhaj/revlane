import re
import unicodedata
import logging

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import require_seller
from app.core.config import get_settings
from app.db.session import get_db
from app.models.catalog import Brand, Scale, Tag, VehicleBrand
from app.models.product import Product, ProductImage
from app.models.user import User
from app.schemas.product import ProductCreate, ProductImageOrderUpdate, ProductOut, ProductUpdate
from app.seed import tombstone_seed_product_delete
from app.services.search import build_search_document_text
from app.services.uploads import delete_product_image_file, save_product_image

router = APIRouter(prefix="/seller", tags=["seller"])
MAX_PRODUCT_IMAGES = 5
SLUG_PATTERN = re.compile(r"[^a-z0-9]+")
logger = logging.getLogger(__name__)


def load_product_for_seller(db: Session, product_id: str, seller_id: str) -> Product:
    product = db.scalar(
        select(Product)
        .options(
            selectinload(Product.brand),
            selectinload(Product.vehicle_brand),
            selectinload(Product.scale),
            selectinload(Product.tags),
            selectinload(Product.images),
        )
        .where(Product.id == product_id, Product.seller_id == seller_id)
    )
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


def slugify(value: str) -> str:
    ascii_value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    return SLUG_PATTERN.sub("-", ascii_value.lower()).strip("-") or "product"


def unique_product_slug(db: Session, value: str, product_id: str | None = None) -> str:
    base = slugify(value)
    candidate = base
    suffix = 2
    while True:
        existing = db.scalar(select(Product).where(Product.slug == candidate))
        if existing is None or existing.id == product_id:
            return candidate
        candidate = f"{base}-{suffix}"
        suffix += 1


def apply_product_payload(db: Session, product: Product, payload: ProductCreate | ProductUpdate) -> None:
    data = payload.model_dump(exclude_unset=True)
    tag_ids = data.pop("tag_ids", None)
    data.pop("is_featured", None)
    if isinstance(payload, ProductCreate):
        data.setdefault("condition", "New")
        data["is_featured"] = False
    if data.get("slug") is None:
        data.pop("slug", None)
    if "slug" in data:
        data["slug"] = unique_product_slug(db, data["slug"], product.id)
    elif "name" in data and (not getattr(product, "slug", None) or data["name"] != getattr(product, "name", None)):
        data["slug"] = unique_product_slug(db, data["name"], product.id)
    if "brand_id" in data and db.get(Brand, data["brand_id"]) is None:
        raise HTTPException(status_code=400, detail="Unknown brand")
    if "vehicle_brand_id" in data and db.get(VehicleBrand, data["vehicle_brand_id"]) is None:
        raise HTTPException(status_code=400, detail="Unknown vehicle brand")
    if "scale_id" in data and db.get(Scale, data["scale_id"]) is None:
        raise HTTPException(status_code=400, detail="Unknown scale")
    for field, value in data.items():
        setattr(product, field, value)
    if tag_ids is not None:
        product.tags = list(db.scalars(select(Tag).where(Tag.id.in_(tag_ids), Tag.is_active.is_(True))))
    refresh_product_search_document(db, product)


def refresh_product_search_document(db: Session, product: Product) -> None:
    brand = product.brand or db.get(Brand, product.brand_id)
    vehicle_brand = product.vehicle_brand or db.get(VehicleBrand, product.vehicle_brand_id)
    scale = product.scale or db.get(Scale, product.scale_id)
    product.search_document = build_search_document_text(
        name=product.name,
        slug=product.slug,
        description=product.description,
        brand=brand.name if brand else "",
        vehicle_brand=vehicle_brand.name if vehicle_brand else "",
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
                selectinload(Product.vehicle_brand),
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
    product = Product(seller_id=seller.id)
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
    settings = get_settings()
    for image in product.images:
        delete_product_image_file(image.url, settings.upload_dir, strict=True)
    tombstone_seed_product_delete(db, product)
    db.delete(product)
    db.commit()


@router.post("/products/{product_id}/images", response_model=ProductOut)
async def upload_images(
    product_id: str,
    response: Response,
    files: list[UploadFile] = File(...),
    seller: User = Depends(require_seller),
    db: Session = Depends(get_db),
) -> Product:
    product = load_product_for_seller(db, product_id, seller.id)
    settings = get_settings()
    logger.info(
        "seller_image_upload.request product_id=%s seller_id=%s existing_images=%s file_count=%s filenames=%s content_types=%s",
        product.id,
        seller.id,
        len(product.images),
        len(files),
        [file.filename for file in files],
        [file.content_type for file in files],
    )
    if len(product.images) + len(files) > MAX_PRODUCT_IMAGES:
        raise HTTPException(status_code=400, detail="A product can have up to 5 images")
    start_order = len(product.images)
    failures: list[tuple[int, str]] = []
    for index, file in enumerate(files, start=start_order):
        try:
            url = await save_product_image(file, settings.upload_dir)
        except HTTPException as exc:
            failures.append((exc.status_code, str(exc.detail)))
            logger.warning(
                "seller_image_upload.file_failed product_id=%s filename=%r content_type=%s status=%s detail=%r",
                product.id,
                file.filename,
                file.content_type,
                exc.status_code,
                exc.detail,
            )
            continue
        product.images.append(ProductImage(url=url, alt_text=product.name, sort_order=index - len(failures)))
    if failures and len(failures) == len(files):
        first_status, first_detail = failures[0]
        raise HTTPException(status_code=first_status, detail=first_detail)
    if failures:
        response.headers["X-Image-Upload-Failed-Count"] = str(len(failures))
        logger.warning("seller_image_upload.partial_success product_id=%s saved=%s failed=%s", product.id, len(files) - len(failures), len(failures))
    db.commit()
    db.refresh(product)
    return product


@router.delete("/products/{product_id}/images/{image_id}", response_model=ProductOut)
def delete_image(
    product_id: str,
    image_id: str,
    seller: User = Depends(require_seller),
    db: Session = Depends(get_db),
) -> Product:
    product = load_product_for_seller(db, product_id, seller.id)
    image = next((item for item in product.images if item.id == image_id), None)
    if image is None:
        raise HTTPException(status_code=404, detail="Image not found")

    image_url = image.url
    delete_product_image_file(image_url, get_settings().upload_dir, strict=True)
    remaining_images = [item for item in product.images if item.id != image_id]
    db.delete(image)
    db.flush()
    for index, item in enumerate(remaining_images):
        item.sort_order = index
    db.commit()
    db.refresh(product)
    return product


@router.patch("/products/{product_id}/images/order", response_model=ProductOut)
def reorder_images(
    product_id: str,
    payload: ProductImageOrderUpdate,
    seller: User = Depends(require_seller),
    db: Session = Depends(get_db),
) -> Product:
    product = load_product_for_seller(db, product_id, seller.id)
    existing_ids = {image.id for image in product.images}
    requested_ids = set(payload.image_ids)
    if existing_ids != requested_ids:
        raise HTTPException(status_code=400, detail="Image order must include all product images")

    order = {image_id: index for index, image_id in enumerate(payload.image_ids)}
    for image in product.images:
        image.sort_order = order[image.id]
    db.commit()
    db.refresh(product)
    return product
