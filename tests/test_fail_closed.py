"""Production secrets and transfer checks refuse rather than pass."""

import pytest
from flask_jwt_extended import create_access_token

from app.config import Settings

REAL = {
    "FLASK_ENV": "production",
    "SECRET_KEY": "s" * 48,
    "JWT_SECRET_KEY": "j" * 48,
    "TXN_SIGNING_KEY": "t" * 48,
    "BACKUP_FERNET": "q6_y4a2o_2o14-vR0J7w0QzQ3gE7D7_w5UfL8Z7u5Z8=",
}


@pytest.fixture
def env(monkeypatch):
    for name, value in REAL.items():
        monkeypatch.setenv(name, value)
    return monkeypatch


def test_production_starts_with_real_secrets(env):
    assert Settings(_env_file=None).FLASK_ENV == "production"


@pytest.mark.parametrize("name", [n for n in REAL if n != "FLASK_ENV"])
def test_production_refuses_an_unset_secret(env, name):
    env.delenv(name)
    with pytest.raises(ValueError, match=name):
        Settings(_env_file=None)


def test_production_refuses_an_example_secret(env):
    env.setenv("SECRET_KEY", "change-me-to-a-secure-random-32-byte-string")
    with pytest.raises(ValueError, match="SECRET_KEY"):
        Settings(_env_file=None)


class BrokenDB:
    is_pg = False

    def get_connection(self):
        raise RuntimeError("database is down")


def test_limit_checks_block_when_the_database_fails(app):
    from app.services.transaction_service import TransactionService

    with app.app_context():
        assert TransactionService._check_velocity(BrokenDB(), 1)[0] is False
        assert TransactionService._check_daily_limit(BrokenDB(), 1, 10.0)[0] is False


def test_limit_checks_pass_for_a_normal_transfer(app):
    from app.extensions import get_db
    from app.services.transaction_service import TransactionService

    with app.app_context():
        db = get_db()
        assert TransactionService._check_velocity(db, 1) == (True, "")
        assert TransactionService._check_daily_limit(db, 1, 10.0) == (True, "")


def test_corporate_approval_refused_without_a_verdict(app, client):
    with app.app_context():
        token = create_access_token(identity="1")
    response = client.post(
        "/api/v1/transaction/corporate/approve",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "txn_id": "x",
            "maker_session_features": [{"a": 1}],
            "checker_session_features": [{"a": 2}],
        },
    )
    assert response.status_code == 503
