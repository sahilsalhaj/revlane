import logging

from app.models.user import User

logger = logging.getLogger(__name__)


def notify_seller_application_received(seller: User) -> None:
    logger.info("Seller application received for %s", seller.email)


def notify_admin_seller_application(seller: User) -> None:
    logger.info("Seller application pending approval: %s", seller.email)
