# Environment Variables Reference

Environment variables read by the API and the web app. Defaults are the ones in `app/config.py` and the frontend code at the time of writing; check them there if something behaves differently.

---

## Frontend (Next.js / Vercel)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `BACKEND_URL` | **Yes** (production) | `http://127.0.0.1:5000` | Address of the API. The browser never calls it directly: the web app proxies `/api/v1/*` and its own `/api/auth/*` routes to it. It is read at **build time** (the rewrite target is fixed then) and at start, so set it for both. `NEXT_PUBLIC_API_URL` is accepted as a fallback. |
| `JWT_SECRET_KEY` | **Yes** (production) | _(none)_ | Must equal the API's `JWT_SECRET_KEY`. The middleware uses it to verify the session cookie. If it is missing, the middleware asks the API (`/auth/me`) instead, which is slower. |
| `NODE_ENV` | No | `development` | `development` \| `production` \| `test` |
| `E2E_PORT`, `E2E_BASE_URL`, `E2E_CHROMIUM` | No | `4106`, _(derived)_, _(Playwright's own)_ | Only for `npm run test:e2e`: where the built app listens, an already-running site to test, and a Chromium executable to use. |

---

## Backend (Flask / Render)

### Core Application

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `SECRET_KEY` | **Yes** | `dev-secret-key` | Flask secret key. **Must be cryptographically random in production.** |
| `JWT_SECRET_KEY` | **Yes** | `jwt-dev-key` | JWT signing secret. Generate with `python -c "import secrets; print(secrets.token_hex(64))"`. |
| `JWT_PREVIOUS_SECRET_KEY` | No | `""` | Previous JWT secret for zero-downtime key rotation. |
| `JWT_ACCESS_TOKEN_EXPIRES_MINUTES` | No | `30` | JWT access token expiry in minutes. |
| `DEBUG` | No | `false` | Enable Flask debug mode. **Never true in production.** |
| `DEMO_LOGIN` | No | _(unset)_ | `1` enables the local test sign-in (see the README). Only honoured when `FLASK_ENV` is not `production`, no hosting variable is present and the request is from the loopback address. Never set it on a hosted service. |
| `CELERY_ENABLED` | No | _(unset)_ | `1` queues model training on a Celery worker. Leave unset unless a worker is deployed; otherwise requests would wait on a queue nobody reads. |
| `FLASK_ENV` | No | `development` | `development` \| `production`. In production the API checks its configuration at start and exits if a required value is missing. |
| `PORT` | No | `5000` | HTTP port. Render sets this automatically. |
| `APP_VERSION` | No | `2.0.0` | Application version shown in health endpoint. |

### Database

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `SQLALCHEMY_DATABASE_URI` | **Yes** (production) | `sqlite:///database/auth_system.db` | Database URL. PostgreSQL format: `postgresql://user:pass@host:port/db`. In production the API refuses to start without it, because a SQLite file on a hosted disk is lost on redeploy. |

### Redis

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `REDIS_URL` | Recommended | `""` | Redis connection URL for session caching and ensemble score caching. Format: `redis://host:6379/0` |
| `SESSION_CACHE_TTL_SECONDS` | No | `3600` | Session cache TTL in Redis. |

### Security

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `CSRF_ENABLED` | No | `true` | Enable the application's own signed CSRF token on write requests. The web app fetches the token from `/auth/csrf-token` and sends it as `X-App-CSRF`. The cookie double-submit check from the JWT library (`X-CSRF-TOKEN`) is separate and always on. |
| `CSRF_HEADER_NAME` | No | `X-App-CSRF` | Header carrying the signed per-session CSRF token from `/auth/csrf-token`. The cookie double-submit token travels separately in `X-CSRF-TOKEN`. |
| `HSTS_MAX_AGE` | No | `31536000` | HSTS max-age in seconds (1 year). |
| `REFERRER_POLICY` | No | `strict-origin-when-cross-origin` | Referrer-Policy header value. |
| `CSP_POLICY` | No | _(auto-generated)_ | Custom Content-Security-Policy header. |
| `CORS_ORIGINS` | **Yes** (production) | `*` | Comma-separated list of allowed CORS origins. Example: `https://your-app.vercel.app` |
| `IP_ALLOWLIST` | No | `""` | Comma-separated IPs to allowlist. Empty = allow all. |
| `IP_DENYLIST` | No | `""` | Comma-separated IPs to block. |
| `TXN_SIGNING_KEY` | Recommended | `""` | HMAC key for transaction signing. |
| `TXN_SIGNING_PREVIOUS_KEY` | No | `""` | Previous transaction signing key for rotation. |
| `TRANSACTION_SIGNING_REQUIRED` | No | `false` | Enforce transaction HMAC signatures. |
| `BACKUP_FERNET` | No | `""` | Backup Fernet encryption key. |

### Risk Thresholds

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `RISK_HIGH_THRESHOLD` | No | `0.65` | Risk score threshold for HIGH classification. |
| `RISK_MEDIUM_THRESHOLD` | No | `0.35` | Risk score threshold for MEDIUM classification. |
| `STEP_UP_RISK_SCORE_THRESHOLD` | No | `0.6` | Risk score that triggers step-up authentication. |

### Session Context

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `SESSION_CONTEXT_STRICT` | No | `true` | Enforce strict session context validation. |
| `TRUST_TIMELINE_DEFAULT_WINDOW_MINUTES` | No | `30` | Default trust timeline window. |
| `TRUST_TIMELINE_MAX_WINDOW_MINUTES` | No | `180` | Maximum allowed trust timeline window. |

### Email (Password Reset)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `MAIL_BACKEND` | No | `smtp` | `smtp` \| `ses` \| `resend` \| `console` (prints the message and returns the code to the caller; local use only). Without a working mail service on a hosted deployment, one-time codes and password reset return 503 `EMAIL_UNAVAILABLE`. |
| `MAIL_SERVER` | No | `""` | SMTP server hostname. |
| `MAIL_PORT` | No | `587` | SMTP server port. |
| `MAIL_USE_TLS` | No | `true` | Use TLS for SMTP. |
| `MAIL_USERNAME` | No | `""` | SMTP username. |
| `MAIL_PASSWORD` | No | `""` | SMTP password. |
| `MAIL_DEFAULT_SENDER` | No | `""` | Default sender email address. |
| `AWS_REGION` | No | `""` | AWS region for SES. |
| `RESEND_API_KEY` | No | `""` | Resend API key. |
| `RESET_URL_BASE` | No | `""` | Base URL for password reset links. |

### Access Control

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `ADMIN_USERNAMES` | No | `""` | Comma-separated admin usernames. |
| `ANALYST_USERNAMES` | No | `""` | Comma-separated analyst usernames. |

---

## Production Deployment Checklist

All of these must be in place before the hosted demo works end to end.

1. Generate unique `SECRET_KEY`, `JWT_SECRET_KEY`, `TXN_SIGNING_KEY` and `BACKUP_FERNET`.
2. Set `SQLALCHEMY_DATABASE_URI` to a PostgreSQL database.
3. Set `CORS_ORIGINS` and `FRONTEND_URL` to the web app's address.
4. On the web host, set `BACKEND_URL` (before the build) and the same `JWT_SECRET_KEY` as the API.
5. Set `DEBUG=false` and `FLASK_ENV=production`. Do not set `DEMO_LOGIN`.
6. Set `REDIS_URL` so challenges and rate limits are shared across workers.
7. Configure a mail service (`MAIL_BACKEND` and its credentials) for step-up codes and password reset.
8. Use only test data. This is a demonstration project.
