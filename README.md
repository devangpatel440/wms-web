# Warehouse Management System: Web UI

React + TypeScript (Vite, MUI) frontend for a 5×5 warehouse with load, unload, live map, shuttle status, auditor dashboard and user administration. It works together with a Django REST Framework API.

| | |
|---|---|
| UI repository | https://github.com/devangpatel440/wms-web |
| API repository | https://github.com/devangpatel440/wps-api ([setup README at the submitted commit](https://github.com/devangpatel440/wps-api/blob/09a484ba7906ab8dda4e41cb90b2e4cfcc741115/README.md)) |
| Hosted UI | https://wms-web-five.vercel.app |
| Browser login | https://wms-web-five.vercel.app/login |
| Hosted API | https://wps-api-indol.vercel.app (health check: [/health/](https://wps-api-indol.vercel.app/health/)) |
| Design | [DESIGN.md](DESIGN.md) |
| AI usage | [AI_USAGE.md](AI_USAGE.md) |

**Demo usernames:** `demo_admin`, `demo_auditor`, `demo_technician`. Hosted passwords are supplied separately and are not in this repository.

## Runtimes

- Node.js **20.19+ or 22.12+** (developed on 22.15). npm 10+.
- The API needs Python 3.12 (3.11+ works). See the API README.

## Run locally

1. Start the API. In the API repo ([wps-api](https://github.com/devangpatel440/wps-api)):

   ```bash
   python -m venv .venv && . .venv/bin/activate      # Windows: .venv\Scripts\activate
   pip install -r requirements.txt
   export SQLITE_PATH=./db.sqlite3 EVAL_ADMIN_PASSWORD=... EVAL_AUDITOR_PASSWORD=... EVAL_TECHNICIAN_PASSWORD=...
   python manage.py migrate --noinput
   python manage.py seed_demo            # idempotent: demo users, grid, shuttle, 14-day sample history
   python manage.py runserver 127.0.0.1:8000 --noreload
   ```

2. Start the UI. In this repo:

   ```bash
   npm install
   API_BASE_URL=http://127.0.0.1:8000 HOST=127.0.0.1 PORT=5173 npm start
   ```

   Open http://127.0.0.1:5173/login.

## Environment variables

| Variable | Used by | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` / `API_BASE_URL` / `REACT_APP_API_BASE_URL` | UI build/dev server | API origin. The first non-empty value in that order is used, and the default is `http://127.0.0.1:8000`. It is mapped in [vite.config.ts](vite.config.ts) |
| `HOST`, `PORT` | `npm start` | Dev server bind address (defaults `127.0.0.1:5173`, strict port) |
| `UI_BASE_URL` / `BASE_URL` | Playwright | UI under test |
| `API_BASE_URL` | Playwright | Used for test setup, cleanup and independent checks against the API |
| `EVAL_{ADMIN,AUDITOR,TECHNICIAN}_{USERNAME,PASSWORD}` | Playwright | Demo credentials. They must match the values the API's `seed_demo` used |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | Playwright | JSON report path (default `reports/playwright-results.json`) |

See [.env.example](.env.example). A local `.env` is loaded by the Playwright config for convenience. It is git-ignored and never overrides variables that are already set.

## Tests (Playwright)

```bash
npx playwright install chromium   # once
npm test                          # = playwright test; UI and API must already be running
```

- The suite uses **no `webServer`**. It expects the UI and API to be running already.
- Tests run **serially** (one worker) against the shared database.
- Each test creates uniquely numbered pallets, picks free locations from the API at runtime, and unloads what it created in `afterEach`. The suite can therefore be re-run against the same database.
- Reporters: `list`, a **full JSON** report (respects `PLAYWRIGHT_JSON_OUTPUT_FILE`), and HTML in `reports/html`.
- Projects: `chromium` (desktop) and `mobile-chromium` (Pixel 7 viewport, Chromium engine, only tests tagged `@mobile`).

| Spec | What it covers |
|---|---|
| `access.spec.ts` | Wrong password; anonymous redirect; technician cannot see the dashboard or user admin; auditor is read-only in the UI **and** the API returns 403/401; all roles see the shuttle values stored in the database |
| `stock.spec.ts` | Load through the dialog, then check the map cell, summary, details panel and API record; unload, then check the cell is free and the pallet is out of stock; client validation creates nothing; the server rejects an in-stock duplicate pallet number; a change from another session appears **within 5 s**; a stale unload is blocked in the UI and refused by the API (409) |
| `dashboard-users.spec.ts` | Dashboard counts equal live counts and today's history row; 7 history rows; admin creates a technician, who signs in and can then no longer sign in after access is removed; mobile layout (25 cells, no horizontal overflow, nav drawer) |

### Recorded results

The suite was run on 2026-11-30 on Windows 11, Node 22.15, Python 3.12.0 and Chromium (Playwright 1.56.1), against a freshly migrated and seeded SQLite database:

```
Running 13 tests using 1 worker
  13 passed (52.7s)
```

A second run against the same database (to check repeatability) also gave `13 passed`. The JSON report from the recorded run is at [docs/playwright-results.json](docs/playwright-results.json). No tests were skipped or failing in that run. Tests call `test.skip` only if the warehouse has no free locations.

The API's own suite (`python manage.py test`, 27 tests) also passes. See the API README.

## Project layout

```
src/
  api/        client.ts (fetch + bearer token + error parsing), queries.ts (TanStack Query hooks, 3 s polling), types.ts
  auth/       AuthContext.tsx (session, role checks shared by nav and route guards)
  components/ Layout, WarehouseGrid (+ legend), LocationDetails, LoadDialog, Notifier
  pages/      Login, Map, Shuttle, Dashboard, Users
e2e/          Playwright specs + helpers (API client for setup, cleanup and verification)
```

## Deployment (Vercel)

1. Import the repo into Vercel. The framework preset is Vite, and the build command is `npm run build` with output in `dist`.
2. Set `VITE_API_BASE_URL` to the hosted API URL.
3. [vercel.json](vercel.json) rewrites all paths to `index.html` so client-side routes such as `/login` work.

## Known limitations

- **Hosted API cold starts.** The hosted API is a Vercel serverless function, so the first request after an idle period can take a few seconds. The free Neon database also suspends when idle and adds a short wake-up delay.
- **Polling interval.** Live updates use 3 s polling, not push.
- **Shuttle status and battery are read-only.** They are shown from the database and cannot be edited in the app.
- **E2E users are left behind.** Users created by the E2E tests stay in the database, deactivated.
- See "Trade-offs and deferred work" in [DESIGN.md](DESIGN.md).

## Attribution

Built with React, MUI, Chart.js (react-chartjs-2), TanStack Query, React Router, Vite and Playwright (all MIT or Apache-2.0). No templates or pre-existing application code were used.
