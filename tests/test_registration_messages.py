"""Sign-up problems come back as one plain sentence, not a validation dump."""
import pytest


def _register(client, **fields):
    body = {
        "username": "message_user",
        "email": "message_user@example.com",
        "password": "Valid1!pass",
    }
    body.update(fields)
    return client.post("/api/v1/auth/register", json=body)


@pytest.mark.parametrize(
    "fields, fragment",
    [
        ({"email": "someone@example.test"}, "valid email address"),
        ({"username": "ab"}, "3 to 50 characters"),
        ({"password": "Sh0rt!"}, "at least 8 characters"),
        ({"password": "alllowercase1!"}, "uppercase letter"),
    ],
)
def test_validation_message_is_readable(client, fields, fragment):
    res = _register(client, **fields)
    assert res.status_code == 400
    error = res.get_json()["error"]
    assert error["code"] == "VALIDATION_ERROR"
    assert fragment in error["message"]
    assert "validation error for" not in error["message"]
