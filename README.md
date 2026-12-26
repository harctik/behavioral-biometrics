<img src="frontend/src/app/icon.svg" alt="AetherAuth logo" width="64">

# AetherAuth

AetherAuth is a demonstration of signing in by typing rhythm. After the password, you type a short phrase. The server compares how long you held each key and the pauses between keys with the rhythm you enrolled, then lets you in, asks for a one-time code, or declines.

It is a demonstration, not a security product. The scoring has not been validated against real attackers, nothing here has been audited, and it should only be used with test data. Read [Known limits](#known-limits) first.

| Home | Live demo |
|---|---|
| ![Home page](docs/screenshots/landing.png) | ![Demo after retyping the phrase](docs/screenshots/demo.png) |

| Typing step | Your rhythm |
|---|---|
| ![Typing step after the password](docs/screenshots/sign-in.png) | ![Stored rhythm and recent checks](docs/screenshots/your-rhythm.png) |

The captures come from a local run with a throwaway database. The typing was produced by a script at a steady pace, which is why the match reads 1.00. A person typing the phrase twice scores lower.

## What it does

- **Enrol.** Sign-up asks for the phrase three times and stores only timings: hold time per key and pause per pair of keys. The text is checked for typos and discarded.
- **Sign in.** Password first, then the phrase. The server decides: a match of 0.70 or higher signs in, below 0.35 is declined, and anything between asks for a code sent by email. Until an account has three enrolled samples the check cannot decline anyone. Each successful sign-in adds a sample.
- **Live demo.** `/demo` runs the same enrolment and check with no account. The server keeps no state for it.
- **Your rhythm.** The signed-in page shows the enrolled rhythm as two bar tapes and the last few decisions.
- **Account.** Change email or password, export your data, delete your account.
- **Administrator page.** Counts of users, sign-ins and decisions, a role editor, and recent sessions. Only for accounts with the admin role.

## What is real and what is simulated

| Area | Status |
|---|---|
| Password accounts, JWT cookie sessions, lockout, two-layer CSRF | Implemented. |
| Typing check at sign-in | Implemented and enforced on the server. The thresholds (0.70 and 0.35) are fixed choices, not tuned on data. |
| Keystroke capture | Hold time and key-to-key pause. On many phone keyboards key-release events are missing, so there the server scores pauses only, which is a weaker signal. Not yet checked on real devices. |
| One-time code | Implemented. Needs a mail service; without one the hosted demo cannot send codes. |
| Password reset and email verification | Implemented. Reset needs a mail service. |
| Data export and erasure | Export returns the user's own records. Erasure anonymises the account and clears stored typing data. |
| Audit table | Each record is chained to the previous one with SHA-256. This can reveal some edits; it is not tamper-proof. |
| Legacy API routes (transfers, cards, investments, beneficiaries, notifications, session risk) | Still in the API and covered by tests, but the web interface does not use them. They work on mock or simulated data and no bank is contacted. |
| Compliance report endpoints | Return fixed values, not the result of any check. |

## Architecture

```text
Browser  ->  Next.js (frontend/)  ->  Flask API (app/)  ->  PostgreSQL (SQLite locally)
             pages, proxy routes,      routes, services,    Redis (optional locally)
             session middleware        typing decision
```

The browser only talks to the web app. It proxies `/api/v1/*` and its own `/api/auth/*` handlers to the API, so cookies stay on one origin and the content security policy only needs `'self'`.

```text
app/
  api/                Flask-RESTX routes
  services/           typing decision, authentication, other services
  demo_login.py       local-only test sign-in
  database.py         database layer
  app_impl.py         application setup
  config.py           settings
frontend/src/
  app/                pages and route handlers
  components/         shared interface and the rhythm tape
  lib/                session gate, request helpers
alembic/              database migrations
benchmarks/           standalone keystroke benchmark
tests/                pytest suite
docs/                 design notes, model card, runbook, screenshots
```

The notes in `docs/` describe an earlier, larger design. Where they differ from this file, this file is right.

## Run it locally

Python 3.10 or later, Node.js 20 or later.

### API

```bash
git clone https://github.com/harctik/behavioral-biometrics.git
cd behavioral-biometrics
python -m venv .venv
source .venv/bin/activate            # PowerShell: .\.venv\Scripts\Activate.ps1
pip install -e ".[dev]"

export FLASK_ENV=development
export SECRET_KEY=$(python -c "import secrets; print(secrets.token_hex(32))")
export JWT_SECRET_KEY=$(python -c "import secrets; print(secrets.token_hex(32))")
export TXN_SIGNING_KEY=$(python -c "import secrets; print(secrets.token_hex(32))")
export MAIL_BACKEND=console          # prints codes instead of sending mail
python -m flask --app run:app --debug run --host 127.0.0.1 --port 5000 --no-debugger
```

In PowerShell, set the same variables with `$env:NAME = "value"`.

Use that command rather than `python run.py`, which listens on all interfaces. Without `--debug`, plain HTTP is redirected to HTTPS. The default database is `database/auth_system.db`; set `SQLALCHEMY_DATABASE_URI` to use another. With `MAIL_BACKEND=console` the one-time code is also returned to the page, so step-up works with no mail service. That behaviour is local only.

`BACKUP_FERNET` is optional locally. Without it the API makes a temporary key at each start and behavioural features are stored unencrypted. Other settings are in [ENV_VARS.md](ENV_VARS.md).

### Web app

In a second terminal:

```bash
cd frontend
npm ci
BACKEND_URL=http://127.0.0.1:5000 npm run dev
```

Open `http://127.0.0.1:3000`. For a production build, set `BACKEND_URL` for both `npm run build` and `npm start`: the proxy target is fixed at build time. On Windows, a deeply nested checkout can make Turbopack fail on path length; build with `npx next build --webpack` or move the repository to a shorter path.

### Local test sign-in

For testing the administrator page there is a sign-in that is off by default. Start the API with `DEMO_LOGIN=1` as well as `FLASK_ENV=development`, then sign in with the username and password defined at the top of [`app/demo_login.py`](app/demo_login.py). The typing step still follows. It opens a separate admin account with a random stored password.

The API honours it only when `FLASK_ENV` is not `production`, no hosting variable it knows about is set, the request has no proxy headers and comes from the loopback address. The web app forwards sign-ins itself, so to the API every visitor looks local: run the web app with `-H 127.0.0.1` and never enable this on a shared machine or behind a tunnel.

## Tests

```bash
pytest tests/                        # API
cd frontend
npm run lint && npx tsc --noEmit     # static checks
npm test                             # unit tests
npm run test:e2e                     # browser smoke tests, desktop and mobile
```

The browser tests need the API running and the web app built with the same `BACKEND_URL`. They cover the public pages, the redirect for protected pages (including forged cookies), the demo, and a full sign-up, sign-in, settings change and account deletion. The last full local run had 447 backend tests passing and 7 skipped. Running the tests can rewrite files under `models/`; restore them with `git checkout -- models/`.

The CI workflow in `.github/workflows/ci.yml` runs lint, the backend tests, a web build and security scanners on pushes and pull requests to `main` and `develop`. It does not run the browser tests.

## Keystroke benchmark

`benchmarks/cmu_keystroke/` evaluates standalone scikit-learn and NumPy detectors on the public CMU keystroke dataset (Killourhy and Maxion, 2009). It does not import this application's code, so **the figures say nothing about how well AetherAuth performs**.

Setup: 51 subjects with 400 repetitions each. Each detector trains on a subject's first 200 repetitions and is tested on the other 200 plus 250 impostor attempts. Hyperparameters were tuned on 10 subjects, and results are averaged over the other 41. The table matches the committed `results.json`; the benchmark was not re-run for this README.

| Detector | Default EER | Tuned EER | Tuned AUC |
|---|---|---|---|
| Isolation Forest | 8.1% | 7.2% | 0.974 |
| k-NN distance | 8.7% | 8.6% | 0.964 |
| Scaled Manhattan | 8.7% | 8.7% | 0.961 |
| One-Class SVM | 9.8% | 9.8% | 0.952 |
| Autoencoder (MLP) | 11.3% | 9.9% | 0.956 |
| Mahalanobis | 10.4% | 10.1% | 0.953 |

The application's own accuracy has not been measured.

## Known limits

Do not use this with real users or real data.

- **Accuracy.** The thresholds are not tuned on data, and nobody has tried to impersonate an enrolled rhythm against it. Typing changes with the keyboard, mood and time of day; expect false declines and false accepts.
- **Phones.** Key-release timing is unreliable on mobile keyboards. Untested on real devices.
- **Mail.** Step-up codes and password reset need a mail service. Without one, a hosted deployment returns an error for those steps.
- **Cold start.** The hosted API sleeps when idle; the first request after a quiet spell can take up to a minute.
- **Shared state.** Rate limits and challenges are per worker unless Redis is configured.
- **Not audited.** No security or regulatory audit has been done, and the compliance endpoints return fixed values.

## Author

Avvari Naga Harthikanand (Harthik), Bangalore, India.
GitHub: https://github.com/harctik
LinkedIn: https://www.linkedin.com/in/harthik
Email: harthikanand90@gmail.com
