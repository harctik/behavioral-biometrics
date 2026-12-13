"""Account recovery unlocks only on separate samples that match a stored profile."""

import pytest

URL = "/api/v1/auth/account-recovery/verify"


def _samples(count=3):
    return [
        {
            "typed_text": f"a different recovery prompt {i}",
            "behavioral_data": {
                "keystroke_events": [
                    {"key": "a", "hold_time": 90 + i, "flight_time": 100}
                ]
                * 4
            },
        }
        for i in range(count)
    ]


@pytest.fixture
def recovery(monkeypatch):
    """Accept any token and record unlocks."""
    from app.services.auth_service import AuthService

    unlocked = []
    monkeypatch.setattr(AuthService, "validate_recovery_token", lambda token: 1)
    monkeypatch.setattr(AuthService, "unblock_user", unlocked.append)
    monkeypatch.setattr(AuthService, "consume_recovery_token", lambda token: None)
    return unlocked


def _with_scores(monkeypatch, scores):
    from app.api import auth
    from app.models.passive_enrollment import get_enrollment_manager

    queue = list(scores)
    monkeypatch.setattr(
        type(get_enrollment_manager()),
        "_load_digraph_state",
        lambda self, user_id: {"per_key_hold": {"a": {}}},
    )
    monkeypatch.setattr(auth, "_score_recovery_sample", lambda *a: queue.pop(0))


def _post(client, samples):
    return client.post(URL, json={"recovery_token": "t", "samples": samples})


def test_no_stored_profile_stays_locked(client, recovery):
    assert _post(client, _samples()).status_code == 401
    assert recovery == []


def test_one_matching_sample_is_not_enough(client, recovery, monkeypatch):
    _with_scores(monkeypatch, [0.9, 0.1, 0.1])
    assert _post(client, _samples()).status_code == 401
    assert recovery == []


def test_two_matching_samples_unlock(client, recovery, monkeypatch):
    _with_scores(monkeypatch, [0.9, 0.8, 0.1])
    assert _post(client, _samples()).status_code == 200
    assert recovery == [1]


@pytest.mark.parametrize("samples", [_samples(1), _samples(1) * 3])
def test_too_few_or_repeated_samples_are_rejected(client, recovery, samples):
    assert _post(client, samples).status_code == 400
    assert recovery == []
