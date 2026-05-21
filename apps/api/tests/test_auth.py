from app.core.security import create_access_token, decode_access_token, hash_password, verify_password
from app.models.user import User
from app.seed import SAHIL_SELLER_PASSWORD


def test_password_hashing_roundtrip():
    hashed = hash_password("seller123")

    assert verify_password("seller123", hashed)
    assert not verify_password("wrong", hashed)


def test_jwt_contains_subject_and_role():
    token = create_access_token("user-id", "seller", expires_minutes=5)
    payload = decode_access_token(token)

    assert payload is not None
    assert payload["sub"] == "user-id"
    assert payload["role"] == "seller"


def test_sahil_seed_password_uses_updated_secret():
    hashed = hash_password(SAHIL_SELLER_PASSWORD)

    assert verify_password("Sahil786#", hashed)
    assert not verify_password("sahil123", hashed)


def test_sahil_login_accepts_updated_password_and_rejects_old(client, db_session):
    db_session.add(
        User(
            email="sahil@revlane.in",
            full_name="Sahil",
            password_hash=hash_password(SAHIL_SELLER_PASSWORD),
            role="seller",
            seller_status="approved",
        )
    )
    db_session.commit()

    old_password = client.post("/api/auth/login", json={"email": "sahil@revlane.in", "password": "sahil123"})
    new_password = client.post("/api/auth/login", json={"email": "sahil@revlane.in", "password": "Sahil786#"})

    assert old_password.status_code == 401
    assert new_password.status_code == 200


def test_inactive_user_cannot_login(client, db_session):
    db_session.add(
        User(
            email="inactive@revlane.in",
            full_name="Inactive Seller",
            password_hash=hash_password("password"),
            role="seller",
            seller_status="approved",
            is_active=False,
        )
    )
    db_session.commit()

    response = client.post("/api/auth/login", json={"email": "inactive@revlane.in", "password": "password"})

    assert response.status_code == 401


def test_seller_signup_creates_pending_application(client, db_session):
    response = client.post(
        "/api/auth/seller-signup",
        json={
            "shop_name": "Fresh Scale Garage",
            "email": "fresh@example.com",
            "password": "SellerPass123",
            "confirm_password": "SellerPass123",
            "phone_number": "9876543210",
            "location": "Mumbai",
        },
    )

    assert response.status_code == 201
    assert response.json()["seller_status"] == "pending"

    seller = db_session.query(User).filter_by(email="fresh@example.com").one()
    assert seller.role == "seller"
    assert seller.seller_status == "pending"
    assert verify_password("SellerPass123", seller.password_hash)
    assert not verify_password("wrong-password", seller.password_hash)
    assert seller.seller_profile.shop_name == "Fresh Scale Garage"
    assert "9876543210" in (seller.seller_profile.bio or "")
    assert "Mumbai" in (seller.seller_profile.bio or "")

    login = client.post("/api/auth/login", json={"email": "fresh@example.com", "password": "SellerPass123"})
    assert login.status_code == 200


def test_seller_signup_rejects_mismatched_passwords(client):
    response = client.post(
        "/api/auth/seller-signup",
        json={
            "shop_name": "Mismatch Garage",
            "email": "mismatch@example.com",
            "password": "SellerPass123",
            "confirm_password": "SellerPass124",
            "phone_number": "9876543210",
            "location": "Mumbai",
        },
    )

    assert response.status_code == 422


def test_seller_signup_rejects_duplicate_email(client, db_session):
    db_session.add(
        User(
            email="taken@example.com",
            full_name="Taken",
            password_hash=hash_password("password"),
            role="seller",
            seller_status="pending",
        )
    )
    db_session.commit()

    response = client.post(
        "/api/auth/seller-signup",
        json={
            "shop_name": "Taken Shop",
            "email": "taken@example.com",
            "password": "SellerPass123",
            "confirm_password": "SellerPass123",
            "phone_number": "9876543210",
            "location": "Delhi",
        },
    )

    assert response.status_code == 409


def test_pending_seller_can_withdraw_application(client, db_session):
    seller = User(
        email="withdraw@example.com",
        full_name="Withdraw Seller",
        password_hash=hash_password("password"),
        role="seller",
        seller_status="pending",
    )
    db_session.add(seller)
    db_session.commit()

    response = client.delete(
        "/api/auth/seller-application",
        headers={"Authorization": f"Bearer {create_access_token(seller.id, seller.role)}"},
    )

    assert response.status_code == 204
    assert db_session.get(User, seller.id) is None


def test_approved_seller_cannot_withdraw_application(client, db_session):
    seller = User(
        email="approved-withdraw@example.com",
        full_name="Approved Seller",
        password_hash=hash_password("password"),
        role="seller",
        seller_status="approved",
    )
    db_session.add(seller)
    db_session.commit()

    response = client.delete(
        "/api/auth/seller-application",
        headers={"Authorization": f"Bearer {create_access_token(seller.id, seller.role)}"},
    )

    assert response.status_code == 400
    assert db_session.get(User, seller.id) is not None
