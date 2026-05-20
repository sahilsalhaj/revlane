from pathlib import Path
from shutil import copyfile
from uuid import uuid4

from fastapi import HTTPException, UploadFile

ALLOWED_CONTENT_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}
MAX_UPLOAD_SIZE = 5 * 1024 * 1024


def has_valid_image_signature(data: bytes, content_type: str) -> bool:
    if content_type == "image/jpeg":
        return data.startswith(b"\xff\xd8\xff")
    if content_type == "image/png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if content_type == "image/webp":
        return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    return False


async def save_product_image(file: UploadFile, upload_dir: str) -> str:
    content_type = file.content_type or ""
    extension = ALLOWED_CONTENT_TYPES.get(content_type)
    if extension is None:
        raise HTTPException(status_code=400, detail="Only JPG, PNG, and WebP images are allowed")

    data = await file.read()
    if len(data) > MAX_UPLOAD_SIZE:
        raise HTTPException(status_code=400, detail="Image must be 5MB or smaller")
    if not has_valid_image_signature(data, content_type):
        raise HTTPException(status_code=400, detail="Uploaded file content does not match a supported image format")

    destination_dir = Path(upload_dir) / "products"
    destination_dir.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4().hex}{extension}"
    destination = destination_dir / filename
    destination.write_bytes(data)
    return f"/media/products/{filename}"


def register_seed_product_image(source: Path, upload_dir: str, filename: str | None = None) -> str:
    if not source.is_file():
        raise FileNotFoundError(f"Seed image not found: {source}")

    destination_dir = Path(upload_dir) / "products"
    destination_dir.mkdir(parents=True, exist_ok=True)
    destination_name = filename or source.name
    destination = destination_dir / destination_name
    copyfile(source, destination)
    return f"/media/products/{destination_name}"
