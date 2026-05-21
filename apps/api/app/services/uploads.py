from pathlib import Path
from posixpath import basename
from shutil import copyfile
from urllib.parse import quote, unquote, urlparse
from uuid import uuid4

import httpx
from fastapi import HTTPException, UploadFile

from app.core.config import get_settings

ALLOWED_CONTENT_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}
MAX_UPLOAD_SIZE = 5 * 1024 * 1024


class SupabaseStorageError(RuntimeError):
    pass


def storage_config() -> tuple[str, str, str]:
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise SupabaseStorageError("Supabase Storage is not configured")
    return (
        settings.supabase_url.rstrip("/"),
        settings.supabase_service_role_key,
        settings.supabase_storage_bucket,
    )


def storage_headers(service_role_key: str, content_type: str | None = None) -> dict[str, str]:
    headers = {
        "apikey": service_role_key,
        "Authorization": f"Bearer {service_role_key}",
    }
    if content_type:
        headers["Content-Type"] = content_type
    return headers


def has_valid_image_signature(data: bytes, content_type: str) -> bool:
    if content_type == "image/jpeg":
        return data.startswith(b"\xff\xd8\xff")
    if content_type == "image/png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if content_type == "image/webp":
        return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    return False


def validate_product_image(data: bytes, content_type: str) -> str:
    extension = ALLOWED_CONTENT_TYPES.get(content_type)
    if extension is None:
        raise HTTPException(status_code=400, detail="Only JPG, PNG, and WebP images are allowed")
    if len(data) > MAX_UPLOAD_SIZE:
        raise HTTPException(status_code=400, detail="Image must be 5MB or smaller")
    if not has_valid_image_signature(data, content_type):
        raise HTTPException(status_code=400, detail="Uploaded file content does not match a supported image format")
    return extension


async def save_product_image(file: UploadFile, upload_dir: str | None = None) -> str:
    content_type = file.content_type or ""
    data = await file.read()
    extension = validate_product_image(data, content_type)
    return await upload_product_image_to_supabase(data, content_type, extension)


async def upload_product_image_to_supabase(data: bytes, content_type: str, extension: str) -> str:
    try:
        supabase_url, service_role_key, bucket = storage_config()
        object_path = f"seller-products/{uuid4().hex}{extension}"
        encoded_path = quote(object_path, safe="/")
        upload_url = f"{supabase_url}/storage/v1/object/{bucket}/{encoded_path}"
        headers = storage_headers(service_role_key, content_type)
        headers["x-upsert"] = "false"
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(upload_url, content=data, headers=headers)
            response.raise_for_status()
    except (httpx.HTTPError, SupabaseStorageError) as exc:
        raise HTTPException(status_code=502, detail="Image storage upload failed") from exc
    return f"{supabase_url}/storage/v1/object/public/{bucket}/{encoded_path}"


def register_seed_product_image(source: Path, upload_dir: str, filename: str | None = None) -> str:
    if not source.is_file():
        raise FileNotFoundError(f"Seed image not found: {source}")

    content_type = content_type_for_path(source)
    if content_type:
        try:
            return upload_seed_product_image_to_supabase(source.read_bytes(), content_type, filename or source.name)
        except SupabaseStorageError:
            pass

    destination_dir = Path(upload_dir) / "products"
    destination_dir.mkdir(parents=True, exist_ok=True)
    destination_name = filename or source.name
    destination = destination_dir / destination_name
    copyfile(source, destination)
    return f"/media/products/{destination_name}"


def content_type_for_path(path: Path) -> str | None:
    extension = path.suffix.lower()
    if extension in {".jpg", ".jpeg"}:
        return "image/jpeg"
    if extension == ".png":
        return "image/png"
    if extension == ".webp":
        return "image/webp"
    return None


def upload_seed_product_image_to_supabase(data: bytes, content_type: str, filename: str) -> str:
    extension = validate_product_image(data, content_type)
    supabase_url, service_role_key, bucket = storage_config()
    safe_name = "".join(character if character.isalnum() or character in {".", "-", "_"} else "-" for character in filename)
    object_path = f"seed/{safe_name or uuid4().hex + extension}"
    encoded_path = quote(object_path, safe="/")
    upload_url = f"{supabase_url}/storage/v1/object/{bucket}/{encoded_path}"
    headers = storage_headers(service_role_key, content_type)
    headers["x-upsert"] = "true"
    try:
        with httpx.Client(timeout=30) as client:
            response = client.post(upload_url, content=data, headers=headers)
            response.raise_for_status()
    except httpx.HTTPError as exc:
        raise SupabaseStorageError("Seed image storage upload failed") from exc
    return f"{supabase_url}/storage/v1/object/public/{bucket}/{encoded_path}"


def supabase_object_path_from_public_url(url: str) -> str | None:
    settings = get_settings()
    if not settings.supabase_url:
        return None

    parsed = urlparse(url)
    expected = urlparse(settings.supabase_url)
    if parsed.netloc != expected.netloc:
        return None

    prefix = f"/storage/v1/object/public/{settings.supabase_storage_bucket}/"
    if not parsed.path.startswith(prefix):
        return None
    object_path = unquote(parsed.path.removeprefix(prefix))
    if not object_path or basename(object_path) in {"", ".", ".."}:
        return None
    return object_path


def delete_product_image_file(url: str, upload_dir: str | None = None, *, strict: bool = False) -> None:
    object_path = supabase_object_path_from_public_url(url)
    if object_path:
        delete_supabase_object(object_path, strict=strict)
        return

    if url.startswith("/media/products/"):
        delete_local_product_image(url, upload_dir or get_settings().upload_dir)


def delete_supabase_object(object_path: str, *, strict: bool = False) -> None:
    try:
        supabase_url, service_role_key, bucket = storage_config()
    except SupabaseStorageError as exc:
        if strict:
            raise HTTPException(status_code=502, detail="Image storage delete failed") from exc
        return

    delete_url = f"{supabase_url}/storage/v1/object/{bucket}"
    try:
        with httpx.Client(timeout=15) as client:
            response = client.request(
                "DELETE",
                delete_url,
                json={"prefixes": [object_path]},
                headers=storage_headers(service_role_key, "application/json"),
            )
            response.raise_for_status()
    except httpx.HTTPError as exc:
        if strict:
            raise HTTPException(status_code=502, detail="Image storage delete failed") from exc
        return


def delete_local_product_image(url: str, upload_dir: str) -> None:
    filename = Path(url).name
    if not filename:
        return

    products_dir = (Path(upload_dir) / "products").resolve()
    target = (products_dir / filename).resolve()
    if products_dir not in target.parents:
        return

    try:
        target.unlink(missing_ok=True)
    except OSError:
        return
