"""One-time codes are only shown on a developer's own computer."""

import logging

import pytest


def _register_unverified(client):
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "username": "codeuser",
            "email": "codeuser@example.com",
            "password": "TestPassword123!",
        },
    )
    assert resp.status_code == 200
    user_id = resp.get_json()["data"]["user_id"]
    from app.extensions import get_db

    with client.application.app_context():
        with get_db().get_connection() as conn:
            conn.execute(
                "UPDATE users SET email_verified = ? WHERE user_id = ?",
                (False, user_id),
            )
            conn.commit()
    return user_id


def _resend(client, user_id, **kwargs):
    return client.post(
        "/api/v1/auth/resend-verification", json={"user_id": user_id}, **kwargs
    ).get_json()


def test_local_developer_sees_the_code(client):
    assert "verification_code" in _resend(client, _register_unverified(client))


def test_remote_caller_gets_no_code(client):
    body = _resend(
        client,
        _register_unverified(client),
        environ_overrides={"REMOTE_ADDR": "203.0.113.9"},
    )
    assert "verification_code" not in body


@pytest.mark.parametrize("name", ["FLASK_ENV", "RENDER", "VERCEL"])
def test_hosted_app_never_returns_or_logs_codes(
    app, client, auth_headers, monkeypatch, caplog, name
):
    monkeypatch.setenv(name, "production")
    caplog.set_level(logging.INFO)

    body = client.post("/api/v1/auth/send-otp-email", headers=auth_headers).get_json()
    assert "otp_code" not in body

    with app.app_context():
        sent = app.extensions["mail_service"].send(
            "a@example.com", "Reset", "token=super-secret-token"
        )
    assert sent is False
    assert "super-secret-token" not in caplog.text
