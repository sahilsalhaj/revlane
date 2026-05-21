from app.services import uploads


def test_supabase_public_url_path_extraction(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    uploads.get_settings.cache_clear()
    try:
        url = "https://example.supabase.co/storage/v1/object/public/products/seller-products/image.png"
        assert uploads.supabase_object_path_from_public_url(url) == "seller-products/image.png"
        assert uploads.supabase_object_path_from_public_url("/media/products/local.png") is None
    finally:
        uploads.get_settings.cache_clear()


def test_product_image_validation_allows_supabase_10mb_limit():
    data = b"\x89PNG\r\n\x1a\n" + b"0" * (6 * 1024 * 1024)

    assert uploads.validate_product_image(data, "image/png") == ".png"


def test_seed_image_uses_supabase_when_configured(monkeypatch, tmp_path):
    image = tmp_path / "seed.png"
    image.write_bytes(b"\x89PNG\r\n\x1a\n" + b"0" * 32)
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "service-role-key")
    uploads.get_settings.cache_clear()

    class Response:
        def raise_for_status(self):
            return None

    class Client:
        def __init__(self, timeout):
            self.timeout = timeout

        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, traceback):
            return None

        def post(self, url, content, headers):
            assert url == "https://example.supabase.co/storage/v1/object/products/seed/seed.png"
            assert headers["Authorization"] == "Bearer service-role-key"
            assert headers["x-upsert"] == "true"
            assert content == image.read_bytes()
            return Response()

    monkeypatch.setattr(uploads.httpx, "Client", Client)
    try:
        assert (
            uploads.register_seed_product_image(image, str(tmp_path), "seed.png")
            == "https://example.supabase.co/storage/v1/object/public/products/seed/seed.png"
        )
    finally:
        uploads.get_settings.cache_clear()
