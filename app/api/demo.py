"""Public typing-rhythm demo. No account, no stored data.

The enrolled profile travels inside a signed token that the browser holds, so
nothing is written to the database and the check works on any worker. The
decision is made by the same engine that guards real sign-ins.
"""
import logging

from flask import current_app, request
from flask_restx import Namespace, Resource
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from app.error_handling import make_error_response
from app.extensions import limiter
from app.services import typing_decision

logger = logging.getLogger(__name__)

demo_ns = Namespace("demo", description="Typing rhythm demo without an account")

DEFAULT_PHRASE = "pack my box with five dozen liquor jugs"
MIN_PHRASE = 12
MAX_PHRASE = 80
MAX_SAMPLES = 5
TOKEN_MAX_AGE = 2 * 60 * 60


def _serializer() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="typing-demo")


def _bad(code: str, message: str, status: int = 400):
    return make_error_response(code, message, status=status)


@demo_ns.route("/enrol")
class DemoEnrol(Resource):
    @limiter.limit("30 per minute")
    def post(self):
        """Build a throwaway profile from typed samples of one phrase."""
        payload = request.get_json(silent=True) or {}
        phrase = " ".join(str(payload.get("phrase") or DEFAULT_PHRASE).split())
        if not MIN_PHRASE <= len(phrase) <= MAX_PHRASE:
            return _bad(
                "INVALID_PHRASE",
                f"The phrase must be {MIN_PHRASE} to {MAX_PHRASE} characters.",
            )
        samples = payload.get("samples")
        if not isinstance(samples, list) or not samples:
            return _bad("NO_SAMPLES", "Type the phrase at least three times.")

        typed = payload.get("typed_texts")
        accepted = []
        for index, events in enumerate(samples[:MAX_SAMPLES]):
            if not isinstance(events, list):
                continue
            if isinstance(typed, list) and index < len(typed):
                if not typing_decision.text_matches(str(typed[index]), phrase):
                    continue
            accepted.append(events)

        profile = typing_decision.build_profile(accepted)
        if not typing_decision.is_active(profile):
            return _bad(
                "NOT_ENOUGH_SAMPLES",
                "Not enough usable attempts. Type the phrase "
                f"{typing_decision.SAMPLES_REQUIRED} times without large mistakes.",
            )

        token = _serializer().dumps({"phrase": phrase, "profile": profile})
        return {
            "data": {
                "token": token,
                "phrase": phrase,
                "profile": typing_decision.summarise(profile),
            }
        }, 200


@demo_ns.route("/check")
class DemoCheck(Resource):
    @limiter.limit("60 per minute")
    def post(self):
        """Compare one more attempt with the enrolled profile."""
        payload = request.get_json(silent=True) or {}
        token = payload.get("token")
        if not isinstance(token, str) or not token:
            return _bad("TOKEN_REQUIRED", "Enrol first.")
        try:
            held = _serializer().loads(token, max_age=TOKEN_MAX_AGE)
        except SignatureExpired:
            return _bad("TOKEN_EXPIRED", "This demo profile expired. Enrol again.", 401)
        except BadSignature:
            return _bad("TOKEN_INVALID", "This demo profile is not valid.", 401)

        phrase = held["phrase"]
        typed = payload.get("typed_text", "")
        if not typing_decision.text_matches(str(typed), phrase):
            return _bad(
                "TEXT_MISMATCH",
                "The text typed was not the enrolled phrase.",
            )

        verdict = typing_decision.decide(held["profile"], payload.get("events"))
        return {"data": {"verdict": verdict, "phrase": phrase}}, 200
