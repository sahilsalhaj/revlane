from app.core.security import create_access_token, decode_access_token, hash_password, verify_password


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
