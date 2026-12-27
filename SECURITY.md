# Security Policy

## Status

AetherAuth is a demonstration project. It has not been audited or certified against any standard, and it should only be used with test data.

## Supported Versions

Only the current `main` branch receives fixes.

## Reporting a Vulnerability

If you find a vulnerability in AetherAuth, please report it privately.

### Responsible Disclosure Process

1. **Do NOT open a public GitHub issue** for security vulnerabilities
2. **Email**: send the details to the maintainer at **harthikanand90@gmail.com**
3. **Include**:
   - Description of the vulnerability
   - Steps to reproduce
   - Potential impact assessment
   - Suggested fix (if you have one)

### Response Timeline

| Step | Target |
|------|--------|
| Acknowledgment | Within 48 hours |
| Initial assessment | Within 5 business days |
| Fix development | Within 30 days (critical: 7 days) |
| Public disclosure | After fix is released |

## How it is built

### Sign-in

1. **Password.** Stored as a bcrypt hash with a per-user salt (cost 12). Repeated failures lock the account for a while.
2. **Typing rhythm.** The server compares a typed phrase with the stored hold times and key-to-key pauses and decides: allow at a match of 0.70 or higher, ask for a one-time code between 0.35 and 0.70, decline below 0.35. Until an account has three enrolled samples the check cannot decline. The decision is made on the server; the browser only reports timings.
3. **One-time code.** Sent by email when the rhythm is uncertain. It needs a working mail service.
4. **Session.** A signed JWT in an HttpOnly cookie. The web app's middleware verifies the signature and expiry on every protected page; a cookie that fails the check is treated as no session. Token revocation on sign-out needs Redis.

### Request protection

- Write requests need two CSRF values: the cookie double-submit token (`X-CSRF-TOKEN`) and a signed per-session token (`X-App-CSRF`) from `/auth/csrf-token`.
- Rate limits are set per route in the API (for example sign-in and registration are limited to a few requests a minute). Counters are per worker unless `REDIS_URL` or `RATELIMIT_STORAGE_URI` points at a shared store.
- Input is validated with typed request models; database access uses parameterised queries.
- The API's interactive documentation is not served in production.

### Data

| Data | Handling |
|------|----------|
| Passwords | bcrypt |
| Typing samples | Only timings are stored (hold time per key, pause per key pair). The characters typed are checked for typos and discarded. |
| Behavioural features | Fernet-encrypted when `BACKUP_FERNET` is set. Production will not start without it. |
| Session cookie | HttpOnly, Secure outside debug mode, signed with `JWT_SECRET_KEY` |

Users can export their data and delete their account from the Privacy page. Deletion anonymises the account and clears stored typing data.

### Compliance

This project has not been audited or certified against RBI Master Directions, PCI DSS, the DPDP Act, GDPR or any other standard. The statuses and scores returned by the compliance report endpoints are fixed values in `app/compliance/__init__.py`, not the result of any check.

### Content Security Policy

The web app sets a CSP header in `next.config.mjs`. Every API call goes through the web app's own origin, so `connect-src` is `'self'`. Inline scripts are allowed because the framework writes small hydration scripts and no per-request nonce is used; `unsafe-eval` is allowed only in development builds. Framing is denied.

### Audit Trail

Security-relevant events are written to the `audit_evidence` table, each record chained to the previous one with SHA-256: sign-in attempts and their typing decision, password and email changes, role changes, data export and erasure. The chain can reveal some edits; the table is not immutable.

## Dependencies

CI runs `pip-audit`, Safety and Bandit on the backend. Run `npm audit` for the web app.

## Bug Bounty

There is no bug bounty programme.
