from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models.user import SellerProfile, User
from app.schemas.auth import LoginRequest, SellerSignupRequest, SellerSignupResponse, TokenResponse, UserOut
from app.services.notifications import notify_admin_seller_application, notify_seller_application_received

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if user is None or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return TokenResponse(access_token=create_access_token(user.id, user.role))


@router.post("/seller-signup", response_model=SellerSignupResponse, status_code=201)
def seller_signup(payload: SellerSignupRequest, db: Session = Depends(get_db)) -> SellerSignupResponse:
    email = payload.email.lower()
    existing = db.scalar(select(User).where(User.email == email))
    if existing is not None:
        raise HTTPException(status_code=409, detail="A seller application or account already exists for this email")

    seller = User(
        email=email,
        full_name=payload.shop_name,
        password_hash=hash_password(payload.password),
        role="seller",
        seller_status="pending",
        is_active=True,
    )
    db.add(seller)
    db.flush()
    db.add(
        SellerProfile(
            user_id=seller.id,
            shop_name=payload.shop_name,
            internal_tag="APPLICATION",
            bio=f"Phone: {payload.phone_number}\nLocation: {payload.location}",
        )
    )
    db.commit()
    db.refresh(seller)
    notify_seller_application_received(seller)
    notify_admin_seller_application(seller)
    return SellerSignupResponse(
        id=seller.id,
        email=seller.email,
        seller_status=seller.seller_status,
        message="Seller application submitted. Approval is pending.",
    )


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> User:
    return user


@router.delete("/seller-application", status_code=204)
def withdraw_seller_application(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> None:
    if user.role != "seller" or user.seller_status != "pending":
        raise HTTPException(status_code=400, detail="Only pending seller applications can be withdrawn")
    db.delete(user)
    db.commit()
