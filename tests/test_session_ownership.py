"""A signed-in user can only act on their own sessions."""

import pytest

from tests.conftest import enable_mfa, full_login


@pytest.fixture
def intruder(app, client, logged_in_user):
    """A second signed-in user, plus the first user's session id to aim at."""
    password = "TestPassword123!"
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "username": "second_user",
            "email": "second_user@example.com",
            "password": password,
        },
    )
    assert resp.status_code == 200
    user_id = resp.get_json()["data"]["user_id"]

    from app.extensions import get_db

    with app.app_context():
        get_db().set_email_verified(user_id)

    other = app.test_client()
    data = full_login(
        other, json={"username": "second_user", "password": password}
    ).get_json()["data"]
    return {
        "client": other,
        "user_id": user_id,
        "headers": {"Authorization": f"Bearer {data['access_token']}"},
        "victim_session": logged_in_user["session_id"],
    }


def _is_active(app, session_id):
    from app.extensions import get_db

    with app.app_context():
        return get_db().get_session(session_id) is not None


@pytest.mark.parametrize(
    "path",
    [
        "/api/v1/session/status",
        "/api/v1/session/metrics",
        "/api/v1/session/metrics/stream",
        "/api/v1/session/trust-timeline",
        "/api/v1/session/trust-timeline.csv",
    ],
)
def test_cannot_read_another_users_session(intruder, path):
    resp = intruder["client"].get(
        f"{path}?session_id={intruder['victim_session']}",
        headers=intruder["headers"],
    )
    assert resp.status_code == 403


def test_owner_can_still_read_their_session(client, logged_in_user, auth_headers):
    resp = client.get(
        f"/api/v1/session/status?session_id={logged_in_user['session_id']}",
        headers=auth_headers,
    )
    assert resp.status_code == 200


def test_cannot_raise_another_users_session_to_mfa(app, intruder):
    from app.extensions import get_db

    enable_mfa(app, intruder["user_id"])
    with app.app_context():
        get_db().store_otp(intruder["user_id"], "123456")

    resp = intruder["client"].post(
        "/api/v1/auth/mfa/verify",
        json={"session_id": intruder["victim_session"], "otp": "123456"},
        headers=intruder["headers"],
    )

    assert resp.status_code == 403
    assert "access_token" not in (resp.get_json().get("data") or {})
    # The refused request must not use up the code.
    with app.app_context():
        assert get_db().verify_otp(intruder["user_id"], "123456")


def test_logout_leaves_another_users_session_alone(app, intruder):
    resp = intruder["client"].post(
        "/api/v1/auth/logout",
        json={"session_id": intruder["victim_session"]},
        headers=intruder["headers"],
    )
    assert resp.status_code == 200
    assert _is_active(app, intruder["victim_session"])


def test_cannot_password_verify_against_another_users_session(intruder):
    intruder["client"].set_cookie("session_id", intruder["victim_session"])
    resp = intruder["client"].post(
        "/api/v1/auth/password-verify",
        json={"password": "TestPassword123!"},
        headers=intruder["headers"],
    )
    assert resp.status_code == 403


def test_cannot_sign_an_intent_for_another_users_session(app, intruder):
    enable_mfa(app, intruder["user_id"])
    from app.extensions import get_db

    with app.app_context():
        get_db().store_otp(intruder["user_id"], "123456")
    own = intruder["client"].get_cookie("session_id").value
    verified = intruder["client"].post(
        "/api/v1/auth/mfa/verify",
        json={"session_id": own, "otp": "123456"},
        headers=intruder["headers"],
    )
    assert verified.status_code == 200
    token = verified.get_json()["data"]["access_token"]

    resp = intruder["client"].post(
        "/api/v1/transaction/sign-intent",
        json={
            "session_id": intruder["victim_session"],
            "amount": 10,
            "operation": "transfer",
            "nonce": "abc",
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 403
    assert "signature" not in resp.get_json()
