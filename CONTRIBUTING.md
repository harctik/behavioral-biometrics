# Contributing

Bug reports and small, focused pull requests are welcome. For anything larger, open an issue first so the approach can be agreed before you spend time on it.

## Set up

The README has the steps for running the API and the web interface locally. In short:

```bash
pip install -e ".[dev]"          # backend and test tools
cd frontend && npm ci            # web interface
```

## Before you open a pull request

Backend:

```bash
pytest tests/
black --check app tests
ruff check app tests
```

Web interface (from `frontend/`):

```bash
npm run lint
npx tsc --noEmit
npm test                          # unit tests
npm run build
npm run test:e2e                  # browser smoke tests, needs the API running
```

The browser tests start the built web app on port 4106 and expect the API at `BACKEND_URL` (default `http://127.0.0.1:5000`). The proxy target is fixed when the app is built, so build with the same `BACKEND_URL` you test with. Set `E2E_CHROMIUM` to the path of a Chromium executable if Playwright's own download is not available.

## Guidelines

- Keep a change to one concern, and add or update a test for behaviour you change.
- Do not commit secrets, `.env` files, databases or trained per-user model files.
- Keep user-facing text plain and accurate. If a screen describes what the server does, it should match the code.
- Anything that sends or stores typing data needs a note in the privacy page and in the README.
- Report security problems privately, as described in [SECURITY.md](SECURITY.md), not in a public issue.
