from types import SimpleNamespace

import logging

from app.models.user import SellerProfile, User
from app.services.notifications import notify_admin_seller_application


def make_seller(db_session):
    seller = User(
        email="notify@example.com",
        full_name="Notify Garage",
        password_hash="hashed",
        role="seller",
        seller_status="pending",
    )
    db_session.add(seller)
    db_session.flush()
    db_session.add(
        SellerProfile(
            user_id=seller.id,
            shop_name="Notify Garage",
            internal_tag="APPLICATION",
            bio="Phone: 9876543210\nLocation: Mumbai",
        )
    )
    db_session.commit()
    db_session.refresh(seller)
    return seller


def test_admin_notification_falls_back_to_structured_log_when_smtp_unconfigured(
    db_session, caplog, monkeypatch
):
    seller = make_seller(db_session)
    monkeypatch.setattr(
        "app.services.notifications.get_settings",
        lambda: SimpleNamespace(
            admin_notification_email=None,
            smtp_username=None,
            smtp_password=None,
        ),
    )
    caplog.set_level(logging.INFO, logger="app.services.notifications")

    notify_admin_seller_application(seller)

    assert "Email notification skipped because SMTP is not configured" in caplog.text
    assert "Notify Garage" in caplog.text
    assert "9876543210" in caplog.text
    assert "Mumbai" in caplog.text


def test_admin_notification_sends_email_when_smtp_is_configured(db_session, monkeypatch):
    seller = make_seller(db_session)
    sent_messages = []

    class FakeSMTP:
        def __init__(self, host, port, timeout):
            assert host == "smtp.gmail.com"
            assert port == 587
            assert timeout == 10

        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, tb):
            return False

        def starttls(self):
            return None

        def login(self, username, password):
            assert username == "admin@gmail.com"
            assert password == "app-password"

        def send_message(self, message):
            sent_messages.append(message)

    monkeypatch.setattr("app.services.notifications.smtplib.SMTP", FakeSMTP)
    monkeypatch.setattr(
        "app.services.notifications.get_settings",
        lambda: SimpleNamespace(
            admin_notification_email="owner@example.com",
            smtp_host="smtp.gmail.com",
            smtp_port=587,
            smtp_username="admin@gmail.com",
            smtp_password="app-password",
            smtp_from_email=None,
            smtp_use_tls=True,
        ),
    )

    notify_admin_seller_application(seller)

    assert len(sent_messages) == 1
    message = sent_messages[0]
    assert message["To"] == "owner@example.com"
    assert message["From"] == "admin@gmail.com"
    body = message.get_content()
    assert "Notify Garage" in body
    assert "notify@example.com" in body
    assert "9876543210" in body
    assert "Mumbai" in body
