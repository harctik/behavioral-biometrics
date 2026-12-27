"""Changing the email address or the password from the account page."""


def test_email_change_is_saved_and_audited(client, logged_in_user, auth_headers):
    res = client.put(
        "/api/v1/user/profile",
        json={"email": "changed_address@example.com"},
        headers=auth_headers,
    )
    assert res.status_code == 200

    me = client.get("/api/v1/auth/me", headers=auth_headers).get_json()
    assert (me.get("data") or me)["email"] == "changed_address@example.com"

    with client.application.app_context():
        from app.extensions import get_db

        with get_db().get_connection() as conn:
            row = conn.execute(
                "SELECT COUNT(*) AS n FROM audit_evidence WHERE user_id = ? AND action = ?",
                (logged_in_user["user_id"], "profile_updated"),
            ).fetchone()
    assert row["n"] == 1


def test_password_change_needs_the_current_password(
    client, logged_in_user, auth_headers
):
    wrong = client.put(
        "/api/v1/user/password",
        json={"currentPassword": "Not-the-one1!", "newPassword": "BrandNew123!x"},
        headers=auth_headers,
    )
    assert wrong.status_code == 401

    right = client.put(
        "/api/v1/user/password",
        json={
            "currentPassword": logged_in_user["password"],
            "newPassword": "BrandNew123!x",
        },
        headers=auth_headers,
    )
    assert right.status_code == 200

    again = client.put(
        "/api/v1/user/password",
        json={
            "currentPassword": logged_in_user["password"],
            "newPassword": "Another123!xy",
        },
        headers=auth_headers,
    )
    assert again.status_code == 401
