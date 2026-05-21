from io import BytesIO

import pytest
from PIL import Image

from app.services import uploads


def make_image_bytes(size: tuple[int, int], image_format: str = "JPEG") -> bytes:
    image = Image.new("RGB", size, color=(180, 20, 20))
    output = BytesIO()
    image.save(output, format=image_format, quality=95)
    return output.getvalue()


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


def test_product_image_optimization_leaves_web_sized_images_untouched():
    data = make_image_bytes((1200, 900))

    assert uploads.optimize_product_image(data, "image/jpeg", ".jpg") == data


def test_product_image_optimization_resizes_oversized_uploads():
    data = make_image_bytes((3200, 2400))

    optimized = uploads.optimize_product_image(data, "image/jpeg", ".jpg")

    with Image.open(BytesIO(optimized)) as image:
        assert image.size == (2400, 1800)
        assert image.format == "JPEG"
    assert len(optimized) < len(data)


def test_product_image_optimization_rejects_invalid_image_bytes():
    data = b"\x89PNG\r\n\x1a\n" + b"0" * 32

    with pytest.raises(uploads.HTTPException) as exc:
        uploads.optimize_product_image(data, "image/png", ".png")

    assert exc.value.status_code == 400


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
