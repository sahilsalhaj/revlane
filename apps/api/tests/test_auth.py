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
