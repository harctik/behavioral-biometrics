"""The public typing demo: enrol from samples, then check another attempt."""
from tests.typing_samples import PHRASE, events

PHRASE_TEXT = PHRASE


def _enrol(client, phrase=PHRASE_TEXT, count=3):
    return client.post(
        "/api/v1/demo/enrol",
        json={
            "phrase": phrase,
            "samples": [events(phrase, start=1000.0 * (i + 1)) for i in range(count)],
            "typed_texts": [phrase] * count,
        },
    )


def test_enrol_returns_signed_profile(client):
    res = _enrol(client)
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert data["token"] and data["phrase"] == PHRASE_TEXT
    assert data["profile"]["active"] is True
    assert data["profile"]["samples"] == 3


def test_enrol_needs_three_samples(client):
    res = _enrol(client, count=2)
    assert res.status_code == 400
    assert res.get_json()["error"]["code"] == "NOT_ENOUGH_SAMPLES"


def test_enrol_rejects_short_phrase(client):
    res = _enrol(client, phrase="too short")
    assert res.status_code == 400
    assert res.get_json()["error"]["code"] == "INVALID_PHRASE"


def test_enrol_ignores_samples_with_wrong_text(client):
    res = client.post(
        "/api/v1/demo/enrol",
        json={
            "phrase": PHRASE_TEXT,
            "samples": [events(start=1000.0 * (i + 1)) for i in range(3)],
            "typed_texts": [
                PHRASE_TEXT,
                "something else entirely typed here",
                PHRASE_TEXT,
            ],
        },
    )
    assert res.status_code == 400


def test_same_rhythm_is_allowed_and_other_rhythm_is_not(client):
    token = _enrol(client).get_json()["data"]["token"]

    same = client.post(
        "/api/v1/demo/check",
        json={
            "token": token,
            "events": events(start=9000.0),
            "typed_text": PHRASE_TEXT,
        },
    )
    assert same.status_code == 200
    verdict = same.get_json()["data"]["verdict"]
    assert verdict["decision"] == "allow"
    assert verdict["track"] and verdict["track"][0]["enrolled_hold"] is not None

    other = client.post(
        "/api/v1/demo/check",
        json={
            "token": token,
            "events": events(stretch=2.4, start=9000.0),
            "typed_text": PHRASE_TEXT,
        },
    )
    assert other.get_json()["data"]["verdict"]["decision"] in {"block", "step_up"}


def test_check_rejects_wrong_text_and_bad_tokens(client):
    token = _enrol(client).get_json()["data"]["token"]
    wrong = client.post(
        "/api/v1/demo/check",
        json={
            "token": token,
            "events": events(),
            "typed_text": "completely different words",
        },
    )
    assert wrong.status_code == 400
    assert wrong.get_json()["error"]["code"] == "TEXT_MISMATCH"

    forged = client.post(
        "/api/v1/demo/check",
        json={
            "token": token[:-3] + "abc",
            "events": events(),
            "typed_text": PHRASE_TEXT,
        },
    )
    assert forged.status_code == 401
    missing = client.post("/api/v1/demo/check", json={})
    assert missing.status_code == 400


def test_typing_summary_needs_sign_in_and_returns_profile(client, auth_headers):
    assert (
        client.application.test_client().get("/api/v1/auth/typing").status_code == 401
    )
    res = client.get("/api/v1/auth/typing", headers=auth_headers)
    assert res.status_code == 200
    data = res.get_json()["data"]
    assert data["profile"]["samples_required"] == 3
    assert isinstance(data["checks"], list)
