"""Health check endpoint for monitoring, load balancers, and uptime probes."""
import datetime
import logging
import os

from flask_restx import Namespace, Resource

logger = logging.getLogger(__name__)

health_ns = Namespace("health", description="System health checks")

_start_time = datetime.datetime.now(datetime.timezone.utc)


@health_ns.route("")
class HealthCheck(Resource):
    def get(self):
        """
        Returns system health status.

        Checks:
          - Database connectivity
          - Redis availability
          - Task queue, when deployed
          - Version, uptime, environment
        """
        uptime_delta = datetime.datetime.now(datetime.timezone.utc) - _start_time
        status = {
            "status": "healthy",
            "version": os.environ.get("APP_VERSION", "2.0.0"),
            "environment": os.environ.get("FLASK_ENV", "development"),
            "uptime_seconds": round(uptime_delta.total_seconds(), 1),
            "checks": {},
        }

        # 1. Database check
        try:
            from app.extensions import get_db

            db = get_db()
            with db.get_connection() as conn:
                conn.execute("SELECT 1").fetchone()
            status["checks"]["database"] = {
                "status": "up",
                "type": "postgresql" if getattr(db, "is_pg", False) else "sqlite",
            }
        except Exception as e:
            logger.error("Health check — database failed: %s", e)
            status["checks"]["database"] = {"status": "down"}
            status["status"] = "degraded"

        # 2. Redis check
        try:
            from flask import current_app

            rc = current_app.extensions.get("redis_client")
            if rc:
                rc.ping()
                status["checks"]["redis"] = {"status": "up"}
            else:
                status["checks"]["redis"] = {"status": "not_configured"}
        except Exception as e:
            logger.error("Health check — redis failed: %s", e)
            status["checks"]["redis"] = {"status": "down"}
            status["status"] = "degraded"

        # 3. Task queue, only where one is deployed
        from app.tasks import celery_app, celery_enabled

        if celery_enabled():
            try:
                ping = celery_app.control.inspect(timeout=0.5).ping()
                status["checks"]["celery"] = (
                    {"status": "up", "workers": len(ping)}
                    if ping
                    else {"status": "degraded", "note": "No workers responding"}
                )
            except Exception:
                status["checks"]["celery"] = {"status": "unavailable"}
        else:
            status["checks"]["celery"] = {"status": "not_configured"}

        http_code = 200 if status["status"] == "healthy" else 503
        return status, http_code


@health_ns.route("/ready")
class ReadinessCheck(Resource):
    def get(self):
        """Kubernetes-style readiness probe. Returns 200 only when DB is connected."""
        try:
            from app.extensions import get_db

            db = get_db()
            with db.get_connection() as conn:
                conn.execute("SELECT 1").fetchone()
            return {"ready": True}, 200
        except Exception:
            logger.error("Readiness check failed", exc_info=True)
            return {"ready": False}, 503


@health_ns.route("/info")
class SystemInfo(Resource):
    def get(self):
        """Service name, version and uptime."""
        uptime_delta = datetime.datetime.now(datetime.timezone.utc) - _start_time
        return {
            "service": "behavioral-auth-api",
            "version": os.environ.get("APP_VERSION", "2.0.0"),
            "uptime_seconds": round(uptime_delta.total_seconds(), 1),
        }, 200
