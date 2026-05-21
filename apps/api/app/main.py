import logging
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.routes import admin, auth, catalog, checkout, products, seller
from app.core.config import get_settings
from app.core.rate_limit import InMemoryRateLimitMiddleware
from app.db.url import describe_database_url

logger = logging.getLogger(__name__)


def create_app() -> FastAPI:
    settings = get_settings()
    logger.info("Starting RevLane API with database backend: %s", describe_database_url(settings.database_url))
    Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
    app = FastAPI(title="RevLane API", version="0.1.0")

    app.add_middleware(InMemoryRateLimitMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.backend_cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.mount("/media", StaticFiles(directory=settings.upload_dir), name="media")

    app.include_router(auth.router, prefix="/api")
    app.include_router(catalog.router, prefix="/api")
    app.include_router(products.router, prefix="/api")
    app.include_router(checkout.router, prefix="/api")
    app.include_router(seller.router, prefix="/api")
    app.include_router(admin.router, prefix="/api")

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}
    
    

    return app


app = create_app()
