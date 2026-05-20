from sqlalchemy import Boolean, Enum, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.mixins import IdMixin, TimestampMixin

UserRole = Enum("customer", "seller", "admin", name="user_role")
SellerStatus = Enum("pending", "approved", "rejected", name="seller_status")


class User(IdMixin, TimestampMixin, Base):
    __tablename__ = "users"

    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    role: Mapped[str] = mapped_column(UserRole, nullable=False, default="customer")
    seller_status: Mapped[str] = mapped_column(SellerStatus, nullable=False, default="pending")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    seller_profile: Mapped["SellerProfile | None"] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    products = relationship("Product", back_populates="seller")


class SellerProfile(IdMixin, TimestampMixin, Base):
    __tablename__ = "seller_profiles"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), unique=True, nullable=False)
    shop_name: Mapped[str] = mapped_column(String(160), nullable=False)
    internal_tag: Mapped[str | None] = mapped_column(String(80), nullable=True)
    bio: Mapped[str | None] = mapped_column(Text, nullable=True)

    user: Mapped[User] = relationship(back_populates="seller_profile")
