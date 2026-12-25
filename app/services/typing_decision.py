"""Typing-rhythm comparison and the allow / step-up / block decision.

Everything here is computed on the server from raw keystroke events, and it is
deterministic: the same enrolled profile and the same events always give the
same score. Nothing in this module reads a score or a profile sent by a client.

Features
    hold  - how long a key stays down, per key
    gap   - time from one key press to the next, per key pair

A sample that has no hold times (some on-screen keyboards do not report key
releases) is compared on gaps only.
"""
from __future__ import annotations

import difflib
import math
import re
from statistics import median
from typing import Any, Dict, List, Optional, TypeGuard

from app.models.digraph_profile import _categorize_key

PROFILE_VERSION = 1

#: Samples needed before the rhythm check is applied to sign-in.
SAMPLES_REQUIRED = 3
#: Score at or above this signs in.
ALLOW_AT = 0.70
#: Score below this is refused. Anything between asks for an email code.
BLOCK_BELOW = 0.35
#: A sample with fewer timed gaps than this cannot be judged.
MIN_GAPS = 8

MIN_HOLD_MS, MAX_HOLD_MS = 10, 700
MIN_GAP_MS, MAX_GAP_MS = 20, 1500
MAX_EVENTS = 400

# Smallest spread assumed for one key or pair. Three short samples understate how
# much a person really varies, so the observed spread is never trusted below this.
_HOLD_FLOOR_MS, _HOLD_FLOOR_REL = 14.0, 0.18
_GAP_FLOOR_MS, _GAP_FLOOR_REL = 35.0, 0.28
_Z_CAP = 3.0
# Distance at which the score is exactly one half, and how sharply it falls.
_HALF_DISTANCE = 1.2
_FALLOFF = 5
# Older samples fade out once a key or pair has this many observations.
_MAX_WEIGHT = 30


def _number(value: Any) -> Optional[float]:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    value = float(value)
    return value if math.isfinite(value) else None


def normalise_text(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", "", (text or "").lower())).strip()


def text_matches(typed: str, prompt: str) -> bool:
    """True when the typed text is the prompt, allowing a few typing slips."""
    a, b = normalise_text(typed), normalise_text(prompt)
    if not a or not b:
        return False
    return difflib.SequenceMatcher(None, a, b, autojunk=False).ratio() >= 0.9


def strokes_from_events(events: Any) -> List[Dict[str, Any]]:
    """Turn raw events into ordered strokes of ``{key, hold, gap, pair}``.

    ``hold`` and ``gap`` are ``None`` when they are missing or out of range.
    Corrections (backspace) are skipped and break the pair around them.
    """
    if not isinstance(events, list):
        return []
    strokes: List[Dict[str, Any]] = []
    previous: Optional[Dict[str, Any]] = None
    for event in events[:MAX_EVENTS]:
        if not isinstance(event, dict):
            previous = None
            continue
        raw_key = event.get("key")
        key = _categorize_key(raw_key) if isinstance(raw_key, str) else None
        if key is None:
            continue  # modifiers do not interrupt a pair
        if key == "key_backspace" or event.get("is_backspace"):
            previous = None
            continue

        hold = _number(event.get("hold_time"))
        pressed_at = _number(event.get("timestamp"))
        gap = None
        pair = None
        if previous is not None:
            if pressed_at is not None and previous["at"] is not None:
                gap = pressed_at - previous["at"]
            else:
                flight = _number(event.get("flight_time"))
                if flight is not None and previous["raw_hold"] is not None:
                    gap = previous["raw_hold"] + flight
            if gap is not None and MIN_GAP_MS <= gap <= MAX_GAP_MS:
                pair = f"{previous['key']}__{key}"
            else:
                gap = None

        strokes.append(
            {
                "key": key,
                "hold": hold
                if hold is not None and MIN_HOLD_MS <= hold <= MAX_HOLD_MS
                else None,
                "gap": gap,
                "pair": pair,
            }
        )
        previous = {"key": key, "at": pressed_at, "raw_hold": hold}
    return strokes


def gap_count(strokes: List[Dict[str, Any]]) -> int:
    return sum(1 for s in strokes if s["gap"] is not None)


def empty_profile() -> Dict[str, Any]:
    return {"version": PROFILE_VERSION, "samples": 0, "keys": {}, "pairs": {}}


def _observe(table: Dict[str, Dict[str, float]], name: str, value: float) -> None:
    """Running mean and sum of squares (Welford), capped so the profile adapts."""
    stat = table.get(name) or {"n": 0, "mean": 0.0, "m2": 0.0}
    n, mean, m2 = stat["n"], stat["mean"], stat["m2"]
    if n >= _MAX_WEIGHT:
        m2 *= (_MAX_WEIGHT - 1) / n
        n = _MAX_WEIGHT - 1
    n += 1
    delta = value - mean
    mean += delta / n
    m2 += delta * (value - mean)
    table[name] = {"n": n, "mean": round(mean, 3), "m2": round(m2, 3)}


def add_sample(profile: Optional[Dict[str, Any]], events: Any) -> Dict[str, Any]:
    """Return a copy of ``profile`` with one more sample folded in.

    A sample with too little usable timing leaves the profile unchanged.
    """
    base = profile if _is_profile(profile) else empty_profile()
    strokes = strokes_from_events(events)
    if gap_count(strokes) < MIN_GAPS:
        return base
    keys = {k: dict(v) for k, v in base["keys"].items()}
    pairs = {k: dict(v) for k, v in base["pairs"].items()}
    for stroke in strokes:
        if stroke["hold"] is not None:
            _observe(keys, stroke["key"], stroke["hold"])
        if stroke["pair"] is not None:
            _observe(pairs, stroke["pair"], stroke["gap"])
    return {
        "version": PROFILE_VERSION,
        "samples": base["samples"] + 1,
        "keys": keys,
        "pairs": pairs,
    }


def build_profile(samples: List[Any]) -> Dict[str, Any]:
    profile = empty_profile()
    for events in samples:
        profile = add_sample(profile, events)
    return profile


def _is_profile(profile: Any) -> TypeGuard[Dict[str, Any]]:
    return isinstance(profile, dict) and profile.get("version") == PROFILE_VERSION


def is_active(profile: Any) -> bool:
    return _is_profile(profile) and profile["samples"] >= SAMPLES_REQUIRED


def _scale(stat: Dict[str, float], floor_ms: float, floor_rel: float) -> float:
    sd = math.sqrt(stat["m2"] / (stat["n"] - 1)) if stat["n"] > 1 else 0.0
    return max(sd, floor_rel * stat["mean"], floor_ms)


def _distance(
    observed: Dict[str, List[float]],
    enrolled: Dict[str, Dict[str, float]],
    floor_ms: float,
    floor_rel: float,
) -> tuple:
    """Weighted mean of capped z-scores, and how many observations were matched."""
    total = 0.0
    weight = 0
    for name, values in observed.items():
        stat = enrolled.get(name)
        if not stat:
            continue
        mean = sum(values) / len(values)
        z = abs(mean - stat["mean"]) / _scale(stat, floor_ms, floor_rel)
        total += min(z, _Z_CAP) * len(values)
        weight += len(values)
    return (total / weight if weight else None), weight


def compare(profile: Dict[str, Any], events: Any) -> Dict[str, Any]:
    """Score one attempt against an enrolled profile. Nothing is stored."""
    strokes = strokes_from_events(events)
    holds: Dict[str, List[float]] = {}
    gaps: Dict[str, List[float]] = {}
    track = []
    for stroke in strokes:
        key_stat = profile["keys"].get(stroke["key"])
        pair_stat = profile["pairs"].get(stroke["pair"]) if stroke["pair"] else None
        if stroke["hold"] is not None:
            holds.setdefault(stroke["key"], []).append(stroke["hold"])
        if stroke["pair"] is not None:
            gaps.setdefault(stroke["pair"], []).append(stroke["gap"])
        track.append(
            {
                "key": _label(stroke["key"]),
                "hold": _round(stroke["hold"]),
                "gap": _round(stroke["gap"]),
                "enrolled_hold": _round(key_stat["mean"]) if key_stat else None,
                "enrolled_gap": _round(pair_stat["mean"]) if pair_stat else None,
            }
        )

    hold_d, hold_n = _distance(holds, profile["keys"], _HOLD_FLOOR_MS, _HOLD_FLOOR_REL)
    gap_d, gap_n = _distance(gaps, profile["pairs"], _GAP_FLOOR_MS, _GAP_FLOOR_REL)

    result: Dict[str, Any] = {
        "score": None,
        "matched_holds": hold_n,
        "matched_gaps": gap_n,
        "timing": "holds_and_gaps" if hold_d is not None else "gaps_only",
        "hold_distance": None if hold_d is None else round(hold_d, 3),
        "gap_distance": None if gap_d is None else round(gap_d, 3),
        "median_hold": _median(s["hold"] for s in strokes),
        "median_gap": _median(s["gap"] for s in strokes),
        "track": track,
    }
    if gap_n < MIN_GAPS:
        return result

    distance = gap_d if hold_d is None else (hold_d + gap_d) / 2
    result["score"] = round(1.0 / (1.0 + (distance / _HALF_DISTANCE) ** _FALLOFF), 4)
    return result


def decide(profile: Optional[Dict[str, Any]], events: Any) -> Dict[str, Any]:
    """Decide one sign-in attempt: ``allow``, ``step_up`` or ``block``.

    An account without enough enrolled samples is still learning, so it is
    allowed and reported as such. An enrolled account is never allowed on
    missing or unusable timing.
    """
    samples = profile["samples"] if _is_profile(profile) else 0
    base = {
        "samples": samples,
        "samples_required": SAMPLES_REQUIRED,
        "allow_at": ALLOW_AT,
        "block_below": BLOCK_BELOW,
    }
    if profile is None or not is_active(profile):
        return {**base, "decision": "allow", "reason": "learning", "score": None}

    comparison = compare(profile, events)
    score = comparison["score"]
    if score is None:
        decision, reason = "step_up", "not_enough_typing"
    elif score >= ALLOW_AT:
        decision, reason = "allow", "rhythm_matches"
    elif score < BLOCK_BELOW:
        decision, reason = "block", "rhythm_differs"
    else:
        decision, reason = "step_up", "rhythm_unclear"
    return {**base, **comparison, "decision": decision, "reason": reason}


def summarise(profile: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    """The enrolled profile in a form the account page can draw."""
    data = profile if _is_profile(profile) else empty_profile()

    def rows(table: Dict[str, Dict[str, float]], label) -> List[Dict[str, Any]]:
        ordered = sorted(table.items(), key=lambda kv: (-kv[1]["n"], kv[0]))[:12]
        return [
            {
                "name": label(name),
                "mean": round(stat["mean"]),
                "seen": int(stat["n"]),
            }
            for name, stat in ordered
        ]

    return {
        "samples": data["samples"],
        "samples_required": SAMPLES_REQUIRED,
        "active": is_active(data),
        "allow_at": ALLOW_AT,
        "block_below": BLOCK_BELOW,
        "holds": rows(data["keys"], _label),
        "gaps": rows(
            data["pairs"],
            lambda name: " ".join(_label(part) for part in name.split("__")),
        ),
    }


def _label(category: str) -> str:
    if category == "key_space":
        return "space"
    for prefix in ("alpha_", "digit_"):
        if category.startswith(prefix):
            return category[len(prefix) :]
    return "symbol"


def _round(value: Optional[float]) -> Optional[int]:
    return None if value is None else int(round(value))


def _median(values) -> Optional[int]:
    present = [v for v in values if v is not None]
    return int(round(median(present))) if present else None
