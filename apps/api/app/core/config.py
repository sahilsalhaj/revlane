import json
import os
from functools import lru_cache

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

SQLITE_FALLBACK_URL = "sqlite:///./dev.db"
RENDER_ENV_MARKERS = ("RENDER", "RENDER_SERVICE_ID", "RENDER_EXTERNAL_HOSTNAME", "RENDER_INSTANCE_ID")


def running_on_render() -> bool:
    return any(os.getenv(marker) for marker in RENDER_ENV_MARKERS)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore", enable_decoding=False
    )

    database_url: str = SQLITE_FALLBACK_URL
    jwt_secret: str = "dev-secret-change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7
    backend_cors_origins: list[str] = Field(
        default_factory=lambda: [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "https://revlane.pages.dev",
        ]
    )
    whatsapp_number: str = "917975897308"
    upload_dir: str = "uploads"
    supabase_url: str | None = None
    supabase_service_role_key: str | None = None
    supabase_storage_bucket: str = "products"
    rate_limit_per_minute: int = 120
    admin_notification_email: str | None = None
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_from_email: str | None = None
    smtp_use_tls: bool = True

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_database_url(cls, value: str | None) -> str:
        if value is None or not str(value).strip():
            return SQLITE_FALLBACK_URL
        value = str(value).strip()
        if value.startswith("postgres://"):
            return f"postgresql+psycopg://{value.removeprefix('postgres://')}"
        if value.startswith("postgresql://"):
            return f"postgresql+psycopg://{value.removeprefix('postgresql://')}"
        return value

    @model_validator(mode="after")
    def require_persistent_database_in_production(self) -> "Settings":
        if running_on_render() and self.database_url.startswith("sqlite"):
            raise ValueError("DATABASE_URL must be set to a persistent Postgres URL on Render.")
        if running_on_render() and (not self.supabase_url or not self.supabase_service_role_key):
            raise ValueError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set for persistent uploads on Render.")
        return self

    @field_validator("backend_cors_origins", mode="before")
    @classmethod
    def split_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            if value.strip().startswith("["):
                decoded = json.loads(value)
                if isinstance(decoded, list):
                    return decoded
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()
