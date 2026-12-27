"""Production must not start on SQLite, and must not publish the API explorer."""
import pytest

from app.app_impl import create_app


def test_production_refuses_a_non_postgres_database(monkeypatch):
    monkeypatch.setenv("SQLALCHEMY_DATABASE_URI", "sqlite:///:memory:")
    with pytest.raises(RuntimeError, match="PostgreSQL"):
        create_app("production")


def test_production_refuses_a_missing_database(monkeypatch):
    monkeypatch.setenv("SQLALCHEMY_DATABASE_URI", "")
    with pytest.raises(RuntimeError, match="PostgreSQL"):
        create_app("production")


def test_api_explorer_is_available_outside_production(client):
    assert client.get("/api/v1/").status_code == 200
