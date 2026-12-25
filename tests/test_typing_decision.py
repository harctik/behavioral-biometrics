"""The server alone decides allow, step-up or block from raw keystrokes."""
import jwt as pyjwt
import pytest
from typing_samples import PHRASE, events

from app.services import typing_decision as td

# Stretch factors that land clearly inside each band for the sample rhythm.
SAME, UNCLEAR, DIFFERENT = 1.02, 1.26, 2.2


def profile():
    return td.build_profile([events(), events(stretch=1.02), events(stretch=0.98)])


# ── Scoring ──────────────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    "stretch, decision, reason",
    [
        (SAME, "allow", "rhythm_matches"),
        (UNCLEAR, "step_up", "rhythm_unclear"),
        (DIFFERENT, "block", "rhythm_differs"),
    ],
)
def test_decision_bands(stretch, decision, reason):
    verdict = td.decide(profile(), events(stretch=stretch))
    assert (verdict["decision"], verdict["reason"]) == (decision, reason)


def test_same_input_gives_same_result():
    enrolled = profile()
    attempt = events(stretch=UNCLEAR)
    assert td.decide(enrolled, attempt) == td.decide(enrolled, attempt)


def test_missing_timing_never_allows_an_enrolled_account():
    verdict = td.decide(profile(), [])
    assert verdict["decision"] == "step_up"
    assert verdict["score"] is None


def test_account_still_learning_is_reported_as_such():
    verdict = td.decide(td.build_profile([events()]), events(stretch=DIFFERENT))
    assert (verdict["decision"], verdict["reason"]) == ("allow", "learning")
    assert verdict["score"] is None


def test_keyboards_without_release_events_compare_gaps_only():
    comparison = td.compare(profile(), events(holds=False))
    assert comparison["timing"] == "gaps_only"
    assert comparison["score"] >= td.ALLOW_AT


def test_phrase_match_tolerates_a_slip_only():
    assert td.text_matches(PHRASE.upper() + " ", PHRASE)
    assert td.text_matches(PHRASE.replace("quick", "quik"), PHRASE)
    assert not td.text_matches("something else entirely", PHRASE)


# ── Sign-in API ──────────────────────────────────────────────────────────────

ACCOUNT = {
    "username": "rhythm_user",
    "email": "rhythm_user@example.com",
    "password": "Rhythm#Test2026pw",
}


@pytest.fixture
def enrolled_client(client):
    resp = client.post(
        "/api/v1/auth/register",
        json={
            **ACCOUNT,
            "enrollment_seed": {"typed_prompt": PHRASE},
            "enrollment_samples": [events(), events(stretch=1.02), events()],
        },
    )
    assert resp.status_code == 200, resp.get_json()
    assert resp.get_json()["data"]["typing"]["active"] is True
    return client


def challenge(client):
    resp = client.post(
        "/api/v1/auth/login",
        json={"username": ACCOUNT["username"], "password": ACCOUNT["password"]},
    )
    assert resp.status_code == 200, resp.get_json()
    return resp.get_json()["data"]["challenge_token"]


def verify(client, token, sample, typed=PHRASE):
    return client.post(
        "/api/v1/auth/login/verify",
        json={
            "challenge_token": token,
            "typed_text": typed,
            "behavioral_data": {"keystroke_events": sample},
        },
    )


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def test_matching_rhythm_signs_in(enrolled_client):
    resp = verify(enrolled_client, challenge(enrolled_client), events(stretch=SAME))
    data = resp.get_json()["data"]
    assert (resp.status_code, data["decision"], data["mfa_required"]) == (
        200,
        "allow",
        False,
    )
    me = enrolled_client.get("/api/v1/auth/me", headers=bearer(data["access_token"]))
    assert me.status_code == 200


def test_different_rhythm_is_blocked_without_a_session(enrolled_client):
    resp = verify(
        enrolled_client, challenge(enrolled_client), events(stretch=DIFFERENT)
    )
    error = resp.get_json()["error"]
    assert (resp.status_code, error["code"]) == (403, "BEHAVIOR_BLOCKED")
    assert error["details"]["decision"] == "block"
    assert "access_token" not in resp.get_data(as_text=True)


def test_unclear_rhythm_gets_a_token_that_only_reaches_the_code_step(enrolled_client):
    resp = verify(enrolled_client, challenge(enrolled_client), events(stretch=UNCLEAR))
    data = resp.get_json()["data"]
    assert (data["decision"], data["mfa_required"]) == ("step_up", True)

    headers = bearer(data["access_token"])
    refused = enrolled_client.get("/api/v1/session/status", headers=headers)
    assert (refused.status_code, refused.get_json()["error"]["code"]) == (
        403,
        "STEP_UP_REQUIRED",
    )
    assert enrolled_client.get("/api/v1/auth/me", headers=headers).status_code == 200


def test_a_challenge_is_used_once(enrolled_client):
    token = challenge(enrolled_client)
    assert verify(enrolled_client, token, events()).status_code == 200
    again = verify(enrolled_client, token, events())
    assert (again.status_code, again.get_json()["error"]["code"]) == (
        401,
        "CHALLENGE_EXPIRED",
    )


def test_wrong_phrase_keeps_the_challenge(enrolled_client):
    token = challenge(enrolled_client)
    slip = verify(enrolled_client, token, events(), typed="not the phrase")
    assert (slip.status_code, slip.get_json()["error"]["code"]) == (
        400,
        "TEXT_MISMATCH",
    )
    assert verify(enrolled_client, token, events()).status_code == 200


def test_a_token_signed_with_another_key_is_refused(enrolled_client):
    resp = verify(enrolled_client, challenge(enrolled_client), events())
    token = resp.get_json()["data"]["access_token"]
    claims = pyjwt.decode(token, options={"verify_signature": False})
    forged = pyjwt.encode(
        claims, "another-key-that-the-server-does-not-hold", algorithm="HS256"
    )
    enrolled_client.delete_cookie("access_token_cookie")
    refused = enrolled_client.get("/api/v1/auth/me", headers=bearer(forged))
    assert refused.status_code in (401, 422)
