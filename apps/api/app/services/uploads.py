from pathlib import Path
from posixpath import basename
from io import BytesIO
from shutil import copyfile
from urllib.parse import quote, unquote, urlparse
from uuid import uuid4
import logging

import httpx
from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.config import get_settings

ALLOWED_CONTENT_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}
MAX_UPLOAD_SIZE = 10 * 1024 * 1024
MAX_WEB_IMAGE_EDGE = 2400
logger = logging.getLogger(__name__)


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
        logger.warning("image_upload.validation_failed reason=unsupported_content_type content_type=%s size=%s", content_type, len(data))
        raise HTTPException(status_code=400, detail="Only JPG, PNG, and WebP images are allowed")
    if len(data) > MAX_UPLOAD_SIZE:
        logger.warning("image_upload.validation_failed reason=size_limit content_type=%s extension=%s size=%s max_size=%s", content_type, extension, len(data), MAX_UPLOAD_SIZE)
        raise HTTPException(status_code=400, detail="Image must be 10MB or smaller")
    if not has_valid_image_signature(data, content_type):
        logger.warning("image_upload.validation_failed reason=signature_mismatch content_type=%s extension=%s size=%s", content_type, extension, len(data))
        raise HTTPException(status_code=400, detail="Uploaded file content does not match a supported image format")
    return extension


def optimize_product_image(data: bytes, content_type: str, extension: str) -> bytes:
    try:
        with Image.open(BytesIO(data)) as candidate:
            candidate.verify()
        with Image.open(BytesIO(data)) as source:
            image = ImageOps.exif_transpose(source)
            width, height = image.size
            longest_edge = max(width, height)
            if longest_edge <= MAX_WEB_IMAGE_EDGE:
                return data

            scale = MAX_WEB_IMAGE_EDGE / longest_edge
            target_size = (max(1, round(width * scale)), max(1, round(height * scale)))
            resized = image.resize(target_size, Image.Resampling.LANCZOS)

            output = BytesIO()
            if content_type == "image/jpeg":
                if resized.mode not in {"RGB", "L"}:
                    resized = resized.convert("RGB")
                resized.save(output, format="JPEG", quality=92, optimize=True, progressive=True)
            elif content_type == "image/png":
                resized.save(output, format="PNG", optimize=True, compress_level=6)
            elif content_type == "image/webp":
                resized.save(output, format="WEBP", quality=92, method=4)
            else:
                return data
    except (OSError, UnidentifiedImageError) as exc:
        logger.warning(
            "image_upload.validation_failed reason=decode_failed content_type=%s extension=%s size=%s",
            content_type,
            extension,
            len(data),
        )
        raise HTTPException(status_code=400, detail="Uploaded file content does not match a supported image format") from exc

    optimized = output.getvalue()
    logger.info(
        "image_upload.optimized content_type=%s extension=%s original_size=%s optimized_size=%s original_dimensions=%sx%s optimized_dimensions=%sx%s",
        content_type,
        extension,
        len(data),
        len(optimized),
        width,
        height,
        target_size[0],
        target_size[1],
    )
    return optimized


async def save_product_image(file: UploadFile, upload_dir: str | None = None) -> str:
    content_type = file.content_type or ""
    data = await file.read()
    extension = validate_product_image(data, content_type)
    upload_data = optimize_product_image(data, content_type, extension)
    logger.info(
        "image_upload.file_received filename=%r content_type=%s extension=%s size=%s upload_size=%s payload_shape=multipart_field_files",
        file.filename,
        content_type,
        extension,
        len(data),
        len(upload_data),
    )
    return await upload_product_image_to_supabase(upload_data, content_type, extension, filename=file.filename)


async def upload_product_image_to_supabase(data: bytes, content_type: str, extension: str, filename: str | None = None) -> str:
    object_path = f"seller-products/{uuid4().hex}{extension}"
    try:
        supabase_url, service_role_key, bucket = storage_config()
        encoded_path = quote(object_path, safe="/")
        upload_url = f"{supabase_url}/storage/v1/object/{bucket}/{encoded_path}"
        headers = storage_headers(service_role_key, content_type)
        headers["x-upsert"] = "false"
        logger.info(
            "image_upload.supabase_start filename=%r content_type=%s extension=%s object_path=%s size=%s upsert=false",
            filename,
            content_type,
            extension,
            object_path,
            len(data),
        )
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(upload_url, content=data, headers=headers)
            response_text = response.text[:1000]
            logger.info(
                "image_upload.supabase_response filename=%r object_path=%s status=%s body=%r duplicate_collision=%s",
                filename,
                object_path,
                response.status_code,
                response_text,
                response.status_code == 409,
            )
            response.raise_for_status()
    except (httpx.HTTPError, SupabaseStorageError) as exc:
        logger.exception("image_upload.supabase_failed filename=%r object_path=%s content_type=%s extension=%s", filename, object_path, content_type, extension)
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
