from collections.abc import Generator
import logging

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.db.url import create_engine_kwargs, describe_database_url

logger = logging.getLogger(__name__)
settings = get_settings()


logger.info("Using database backend: %s", describe_database_url(settings.database_url))
engine = create_engine(settings.database_url, **create_engine_kwargs(settings.database_url))
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
