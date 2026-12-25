"""The admin screens only report numbers that are in the database."""


def test_dashboard_stats_forbidden_for_a_regular_user(client, auth_headers):
    resp = client.get("/api/v1/admin/dashboard-stats", headers=auth_headers)
    assert resp.status_code == 403


def test_live_sessions_forbidden_for_a_regular_user(client, auth_headers):
    resp = client.get("/api/v1/admin/live-sessions", headers=auth_headers)
    assert resp.status_code == 403


def test_dashboard_stats_report_database_counts(
    app, client, mfa_logged_in_user, mfa_auth_headers
):
    from app.extensions import get_db

    with app.app_context():
        get_db().update_user_role(mfa_logged_in_user["user_id"], "admin")

    resp = client.get("/api/v1/admin/dashboard-stats", headers=mfa_auth_headers)
    assert resp.status_code == 200
    metrics = resp.get_json()["metrics"]
    assert set(metrics) == {
        "active_sessions",
        "accounts",
        "signed_in_24h",
        "asked_for_code_24h",
        "declined_24h",
    }
    assert metrics["accounts"] >= 1
    assert metrics["active_sessions"] >= 1


def test_live_sessions_lists_the_signed_in_user(
    app, client, mfa_logged_in_user, mfa_auth_headers
):
    from app.extensions import get_db

    with app.app_context():
        get_db().update_user_role(mfa_logged_in_user["user_id"], "admin")

    resp = client.get("/api/v1/admin/live-sessions", headers=mfa_auth_headers)
    assert resp.status_code == 200
    sessions = resp.get_json()["sessions"]
    assert any(s["username"] == mfa_logged_in_user["username"] for s in sessions)
    assert not {"risk", "keystroke", "pointer"} & set(sessions[0])
