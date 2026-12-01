# AI usage

## Tools

- **Claude Code** (Anthropic, model Claude Opus 5.5), run as the VS Code extension with access to the local terminal.
- No other AI tools were used.

## What it was used for

| Task | How AI was involved |
|---|---|
| Reading the brief and planning | Turned the brief into a plan. I chose the stack and hosting: MUI, Vercel, and the repo names. |
| API (Django/DRF) | Generated the models, constraints, services, permissions, views, seed and reset commands, and the Django tests |
| UI (React/MUI) | Generated the pages, components, API client, polling hooks and Vite environment mapping |
| Playwright suite | Generated the config, helpers and specs |
| Documentation | Drafted the READMEs, DESIGN.md and this file. I reviewed them against the code. |
| Tooling | Installed the GitHub CLI, created the virtualenv, installed dependencies, ran the servers and tests |

## How outputs were checked

- **API tests.** `python manage.py test` ran 27 tests, all passing. They cover permissions per role, load/unload rules, duplicate and occupied conflicts, stale-unload refusal, the shuttle-unavailable block, expired tokens, deactivation revoking sessions, history maths, and seed idempotency.
- **Seed idempotency, by hand.** I ran `seed_demo` twice on a fresh SQLite file. The second run created nothing and kept the history. I printed the 7-day history to confirm the values are plausible and that today equals the live count.
- **Type check.** `tsc -b` reports no errors.
- **Playwright.** I ran it against freshly started servers: 13 passed. A second run against the same database also gave 13 passed, which confirms cleanup and re-runs work. I confirmed separately that `PLAYWRIGHT_JSON_OUTPUT_FILE` controls where the JSON report is written.
- **Checks against the brief.** I compared the evaluation conventions with the brief: `SQLITE_PATH`, `migrate --noinput`, `runserver --noreload`, `HOST`/`PORT`, the API URL variable mapping, no Playwright `webServer`, the JSON reporter, `EVAL_*` credentials, and a `/health/` endpoint that needs no login.

## Corrections made during development

- **Wrong time-zone API.** The first history code used `django.utils.timezone.UTC`, which does not exist. I replaced it with `datetime.timezone.utc` before the tests ran.
- **Dangerous seed fix-up removed.** The seed simulation first included a "fix ordering" step that could put an unloaded pallet back in stock at a location that had already been reused. That would have violated the one-pallet-per-location constraint. I checked the generation order: each day's unloads use the earliest time slots and only touch pallets from earlier days. That ordering already guarantees `unloaded_at > loaded_at`, so the fix-up was not needed and I removed it.
- **Login throttle.** It was first wired through `get_throttles()`. I simplified it to DRF's standard `throttle_classes` and `throttle_scope`.
- **Clearer E2E check.** One assertion made an awkward inline login request to check the auditor's 403 on `/api/users/`. I replaced it with a helper method and added an unauthenticated 401 check.

## Remaining uncertainty

- **Hosted deployment** (Vercel Python runtime + Neon Postgres) was set up after the local verification. The Playwright numbers above come from local runs. The hosted site was checked by hand (login as each role, load/unload, dashboard), not by the automated suite.
- **Concurrency on Postgres.** Row locking on Postgres was not load-tested. The Django tests run on SQLite, where `select_for_update` does nothing. The partial unique constraints are the guarantee that applies on both databases.
- **Accessibility.** I checked semantic roles and text labels, but did not run a screen reader.
