import logging
import smtplib
from email.message import EmailMessage

from app.core.config import get_settings
from app.models.user import User

logger = logging.getLogger(__name__)


def notify_seller_application_received(seller: User) -> None:
    logger.info("Seller application received for %s", seller.email)


def notify_admin_seller_application(seller: User) -> None:
    settings = get_settings()
    details = seller_application_details(seller)
    if not settings.admin_notification_email or not settings.smtp_username or not settings.smtp_password:
        logger.info(
            "Seller application pending approval. Email notification skipped because SMTP is not configured. %s",
            details,
        )
        return

    message = EmailMessage()
    message["Subject"] = "RevLane seller application pending approval"
    message["From"] = settings.smtp_from_email or settings.smtp_username
    message["To"] = settings.admin_notification_email
    message.set_content(
        "\n".join(
            [
                "A new RevLane seller application is pending approval.",
                "",
                f"Shop name: {details['shop_name']}",
                f"Email: {details['email']}",
                f"Phone: {details['phone']}",
                f"Location: {details['location']}",
                f"Signup timestamp: {details['signup_timestamp']}",
            ]
        )
    )

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
            if settings.smtp_use_tls:
                smtp.starttls()
            smtp.login(settings.smtp_username, settings.smtp_password)
            smtp.send_message(message)
    except Exception:
        logger.exception(
            "Seller application email notification failed. Falling back to structured server log. %s",
            details,
        )
        return

    logger.info("Seller application email notification sent to %s for %s", settings.admin_notification_email, seller.email)


def seller_application_details(seller: User) -> dict[str, str]:
    return {
        "shop_name": seller.shop_name or seller.full_name,
        "email": seller.email,
        "phone": seller.phone_number or "Not provided",
        "location": seller.location or "Not provided",
        "signup_timestamp": seller.created_at.isoformat(),
    }
