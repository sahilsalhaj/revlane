from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import Select, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.db.session import get_db
from app.models.catalog import Brand, Scale, Tag, VehicleBrand
from app.models.product import Product
from app.schemas.product import ProductLikeOut, ProductLikeUpdate, ProductListResponse, ProductOut
from app.services.search import SearchDocument, normalize_query, rank_documents, tokenize

router = APIRouter(tags=["products"])


def product_options():
    return (
        selectinload(Product.brand),
        selectinload(Product.vehicle_brand),
        selectinload(Product.scale),
        selectinload(Product.tags),
        selectinload(Product.images),
    )


def apply_product_filters(
    statement: Select[tuple[Product]],
    brand: str | None,
    vehicle_brand: str | None,
    scale: str | None,
    condition: str | None,
    in_stock: bool | None,
    tags: list[str],
    min_price: float | None,
    max_price: float | None,
) -> Select[tuple[Product]]:
    statement = statement.where(Product.is_active.is_(True))
    if brand:
        statement = statement.join(Product.brand).where(Brand.slug == brand)
    if vehicle_brand:
        statement = statement.join(Product.vehicle_brand).where(VehicleBrand.slug == vehicle_brand)
    if scale:
        statement = statement.join(Product.scale).where(Scale.slug == scale)
    if condition:
        statement = statement.where(Product.condition == condition)
    if in_stock is True:
        statement = statement.where(Product.quantity_remaining > 0)
    if in_stock is False:
        statement = statement.where(Product.quantity_remaining == 0)
    if min_price is not None:
        statement = statement.where(Product.price >= min_price)
    if max_price is not None:
        statement = statement.where(Product.price <= max_price)
    if tags:
        statement = statement.join(Product.tags).where(Tag.slug.in_(tags)).group_by(Product.id)
    return statement


@router.get("/products", response_model=ProductListResponse)
def list_products(
    brand: str | None = None,
    vehicle_brand: str | None = None,
    scale: str | None = None,
    condition: str | None = None,
    in_stock: bool | None = None,
    tags: list[str] = Query(default_factory=list),
    min_price: float | None = None,
    max_price: float | None = None,
    limit: int = Query(default=24, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> ProductListResponse:
    statement = apply_product_filters(
        select(Product).options(*product_options()),
        brand,
        vehicle_brand,
        scale,
        condition,
        in_stock,
        tags,
        min_price,
        max_price,
    ).order_by(Product.is_featured.desc(), Product.created_at.desc())
    total_statement = statement.with_only_columns(func.count()).order_by(None)
    total = db.scalar(total_statement) or 0
    products = list(db.scalars(statement.limit(limit).offset(offset)).unique())
    return ProductListResponse(items=products, total=total)


@router.get("/products/{slug}", response_model=ProductOut)
def get_product(slug: str, db: Session = Depends(get_db)) -> Product:
    product = db.scalar(
        select(Product).options(*product_options()).where(Product.slug == slug, Product.is_active.is_(True))
    )
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@router.get("/search", response_model=ProductListResponse)
def search_products(
    q: str,
    brand: str | None = None,
    vehicle_brand: str | None = None,
    scale: str | None = None,
    condition: str | None = None,
    in_stock: bool | None = None,
    tags: list[str] = Query(default_factory=list),
    min_price: float | None = None,
    max_price: float | None = None,
    limit: int = Query(default=24, ge=1, le=100),
    db: Session = Depends(get_db),
) -> ProductListResponse:
    statement = apply_product_filters(
        select(Product).options(*product_options()),
        brand,
        vehicle_brand,
        scale,
        condition,
        in_stock,
        tags,
        min_price,
        max_price,
    )
    normalized = normalize_query(q)
    query_tokens = tokenize(q)
    if not normalized:
        total_statement = statement.with_only_columns(func.count()).order_by(None)
        total = db.scalar(total_statement) or 0
        products = list(
            db.scalars(statement.order_by(Product.is_featured.desc(), Product.created_at.desc()).limit(limit)).unique()
        )
        return ProductListResponse(items=products, total=total)

    candidate_terms = []
    if len(normalized) >= 2:
        candidate_terms.append(normalized)
    candidate_terms.extend(token for token in query_tokens if len(token) >= 2)
    candidate_terms = list(dict.fromkeys(candidate_terms))
    search_clauses = [Product.search_document.ilike(f"%{term}%") for term in candidate_terms]
    ordered_statement = statement.order_by(Product.is_featured.desc(), Product.updated_at.desc()).limit(500)
    candidates = list(db.scalars(ordered_statement.where(or_(*search_clauses))).unique()) if search_clauses else []
    docs = [
        SearchDocument(
            id=product.id,
            name=product.name,
            slug=product.slug,
            description=product.description,
            brand=product.brand.name,
            vehicle_brand=product.vehicle_brand.name,
            scale=product.scale.name,
            tags=[tag.name for tag in product.tags],
            seller_internal_tag=product.seller_internal_tag,
            price=product.price,
            quantity_remaining=product.quantity_remaining,
        )
        for product in candidates
    ]
    ranked_ids = [doc.id for doc, _score in rank_documents(q, docs)]
    product_map = {product.id: product for product in candidates}
    ranked_products = [product_map[product_id] for product_id in ranked_ids[:limit]]
    return ProductListResponse(items=ranked_products, total=len(ranked_ids))


@router.post("/products/{product_id}/likes", response_model=ProductLikeOut)
def update_product_like(
    product_id: str,
    payload: ProductLikeUpdate,
    db: Session = Depends(get_db),
) -> ProductLikeOut:
    product = db.scalar(select(Product).where(Product.id == product_id, Product.is_active.is_(True)))
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")

    delta = 1 if payload.liked else -1
    product.like_count = max(0, product.like_count + delta)
    db.commit()
    db.refresh(product)
    return ProductLikeOut(product_id=product.id, like_count=product.like_count, liked=payload.liked)
