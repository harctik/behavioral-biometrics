"""Admin API blueprint."""
import logging

from flask import request
from flask_jwt_extended import jwt_required
from flask_restx import Namespace, Resource

from app.api.helpers import (
    get_current_user_id,
    get_session_cached,
    require_aal,
    require_mfa,
    require_role,
    validate_session_ownership,
)
from app.extensions import get_db, limiter

logger = logging.getLogger(__name__)

admin_ns = Namespace("admin", description="Administrative operations")


def serialize_dates(obj):
    from datetime import date, datetime

    if isinstance(obj, dict):
        return {k: serialize_dates(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [serialize_dates(x) for x in obj]
    elif isinstance(obj, (datetime, date)):
        return obj.isoformat()
    return obj


@admin_ns.route("/users/role")
class AdminSetUserRole(Resource):
    @jwt_required()
    @require_mfa
    @limiter.limit("15 per minute")
    def post(self):
        if not require_role("admin"):
            return {"error": "Forbidden"}, 403
        payload = request.get_json() or {}
        role = (payload.get("role") or "").lower()
        if role not in {"user", "analyst", "admin"}:
            return {"error": "Invalid role"}, 400
        try:
            tid = int(payload.get("user_id"))
        except Exception:
            return {"error": "Invalid user_id"}, 400
        db = get_db()
        db.update_user_role(tid, role)
        db.log_audit_evidence(
            action="admin_set_role",
            status="ok",
            user_id=get_current_user_id(),
            session_id=payload.get("session_id"),
            resource="/api/admin/users/role",
            metadata={"target_user_id": tid, "role": role},
            retention_tag="compliance",
        )
        return {"success": True}, 200


@admin_ns.route("/audit-evidence")
class AdminAuditEvidence(Resource):
    @jwt_required()
    @limiter.limit("30 per minute")
    def get(self):
        if not require_role("admin", "analyst"):
            return {"error": "Forbidden"}, 403
        sid = request.args.get("session_id")
        if not sid:
            return {"error": "Missing session_id"}, 400
        s = get_session_cached(sid)
        if not s:
            return {"error": "Invalid session"}, 404
        if not require_aal(s, "mfa"):
            return {"error": "MFA required"}, 403
        err = validate_session_ownership(s)
        if err:
            return err

        target_uid = request.args.get("target_user_id")
        uid_to_query = int(target_uid) if target_uid else None

        evidence = get_db().get_audit_evidence(user_id=uid_to_query, limit=200)
        return serialize_dates({"evidence": evidence}), 200


@admin_ns.route("/audit-evidence/verify")
class AdminAuditEvidenceVerify(Resource):
    @jwt_required()
    @limiter.limit("20 per minute")
    def get(self):
        if not require_role("admin", "analyst"):
            return {"error": "Forbidden"}, 403
        sid = request.args.get("session_id")
        if not sid:
            return {"error": "Missing session_id"}, 400
        s = get_session_cached(sid)
        if not s:
            return {"error": "Invalid session"}, 404
        if not require_aal(s, "mfa"):
            return {"error": "MFA required"}, 403
        err = validate_session_ownership(s)
        if err:
            return err

        db = get_db()
        result = db.verify_audit_chain(limit=5000)
        db.log_audit_evidence(
            action="audit_chain_verified",
            status="ok",
            user_id=get_current_user_id(),
            metadata={
                "is_valid": result["is_valid"],
                "verified_count": result["verified_count"],
            },
            retention_tag="compliance",
        )
        return result, 200


@admin_ns.route("/duress-check")
class DuressCheck(Resource):
    @jwt_required()
    @limiter.limit("30 per minute")
    def get(self):
        if not require_role("admin", "analyst"):
            return {"error": "Forbidden"}, 403
        sid = request.args.get("session_id")
        if not sid:
            return {"error": "Missing session_id"}, 400
        s = get_session_cached(sid)
        if not s:
            return {"error": "Invalid session"}, 404

        db = get_db()
        uid = s["user_id"]
        feats = [
            r["features"]
            for r in db.get_user_behavioral_data(user_id=uid, limit=20)
            if r.get("features")
        ]
        if not feats:
            return {
                "duress_score": 0.0,
                "alert_level": "normal",
                "message": "No data",
            }, 200
        try:
            from app.models.duress_detector import DuressDetector

            d = DuressDetector()
            d.set_user_baseline(uid, feats[5:])
            result = d.compute_duress_score(
                uid, keystroke_features=feats[-1], mouse_features=feats[-1]
            )
        except Exception:
            logger.exception("Duress check failed")
            result = {"duress_score": 0.0, "alert_level": "normal"}
        return result, 200


@admin_ns.route("/live-sessions")
class AdminLiveSessions(Resource):
    @jwt_required()
    @limiter.limit("30 per minute")
    def get(self):
        """The 20 most recently active sessions, as the database holds them."""
        if not require_role("admin", "analyst"):
            return {"error": "Forbidden"}, 403

        db = get_db()
        with db.get_connection() as conn:
            rows = conn.execute(
                """
                SELECT s.session_id, s.user_id, s.ip_address, s.user_agent,
                       s.assurance_level, s.last_activity, u.username, u.role
                FROM sessions s
                JOIN users u ON s.user_id = u.user_id
                ORDER BY s.last_activity DESC
                LIMIT 20
                """
            ).fetchall()

        sessions = [
            {
                "user_id": r["user_id"],
                "username": r["username"],
                "role": r["role"],
                "ip": r["ip_address"],
                "device": (r["user_agent"] or "Unknown")[:60],
                "level": r["assurance_level"] or "unknown",
                "last_activity": serialize_dates(r["last_activity"]),
            }
            for r in rows
        ]
        return {"sessions": sessions}, 200


@admin_ns.route("/dashboard-stats")
class AdminDashboardStats(Resource):
    @jwt_required()
    @limiter.limit("30 per minute")
    def get(self):
        """Counts taken straight from the sessions, users and sign-in records."""
        if not require_role("admin", "analyst"):
            return {"error": "Forbidden"}, 403

        from datetime import datetime as _dt
        from datetime import timedelta, timezone

        db = get_db()
        now = _dt.now(timezone.utc)
        stamp = "%Y-%m-%d %H:%M:%S"
        recent = (now - timedelta(minutes=15)).strftime(stamp)
        day_ago = (now - timedelta(days=1)).strftime(stamp)

        with db.get_connection() as conn:
            active = conn.execute(
                "SELECT COUNT(*) AS n FROM sessions WHERE is_active AND last_activity > ?",
                (recent,),
            ).fetchone()["n"]
            accounts = conn.execute(
                "SELECT COUNT(*) AS n FROM users WHERE is_active"
            ).fetchone()["n"]
            outcomes = {
                row["action"]: row["n"]
                for row in conn.execute(
                    """
                    SELECT action, COUNT(*) AS n FROM audit_evidence
                    WHERE created_at > ?
                      AND action IN ('login_success', 'step_up_required', 'login_blocked')
                    GROUP BY action
                    """,
                    (day_ago,),
                ).fetchall()
            }

        return {
            "metrics": {
                "active_sessions": active,
                "accounts": accounts,
                "signed_in_24h": outcomes.get("login_success", 0),
                "asked_for_code_24h": outcomes.get("step_up_required", 0),
                "declined_24h": outcomes.get("login_blocked", 0),
            }
        }, 200
