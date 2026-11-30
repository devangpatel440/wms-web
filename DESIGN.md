# Design

## 1. Interpretation of the brief

- **Floor:** a 5×5 grid (columns A–E, rows 1–5). **A1** is the transfer point and never holds stock. The other **24** locations each hold at most one pallet.
- **One shuttle** does every move. Operations complete instantly and are atomic: there is no "in transit" state.
- **Load** = palletise at A1, then move to a chosen free storage location. **Unload** = move a pallet from storage back to A1, where it leaves warehouse stock at once (there is no separate tray-clear step).
- **Pallet records are kept, not deleted.** Each load creates a `Pallet` record for that stay in the warehouse. Unloading marks it `unloaded` and records when and by whom. This keeps the audit trail and is the source of the occupancy history.
- **Pallet numbers and barcodes are unique only among pallets in stock.** A physical pallet that left can come back later under the same number.

## 2. Architecture

```
React + TS (Vite, MUI, TanStack Query)  ──HTTPS/JSON, Bearer token──▶  Django + DRF  ──▶  SQLite (local) / Postgres (hosted)
            polls every 3 s                                            services.py = all state changes
```

| Layer | Responsibility |
|---|---|
| `wms-web` | Routing, role-aware UI, client-side validation (a convenience only), polling, user feedback |
| `wms-api/accounts` | Custom `User` with `role`; hashed, expiring session tokens; user administration |
| `wms-api/warehouse` | Locations, pallets, movements, shuttle; load/unload services; dashboard/history |

### Data model

```
User(role: admin|auditor|technician, is_active)
AuthToken(digest=sha256(key), user → User, expires_at)       one row per login session
Location(code, column, row, kind: transfer|storage)         25 rows, created by seed
Pallet(pallet_number, barcode, item_name, quantity,
       location → Location, status: in_stock|unloaded,
       loaded_at/by, unloaded_at/by)
Movement(kind: load|unload, pallet → Pallet, from → Location, to → Location, performed_by, created_at)
Shuttle(identifier, status, battery_percent, last_operation_at)
```

Database-level guarantees, defined as partial unique and check constraints:

- at most one `in_stock` pallet per location;
- `pallet_number` is unique among `in_stock` pallets, and so is `barcode`;
- `quantity ≥ 1`;
- `status` and `unloaded_at` always agree with each other;
- battery is between 0 and 100.

## 3. Permissions

| Capability | Admin | Auditor | Technician | Enforced by |
|---|:-:|:-:|:-:|---|
| Sign in; view map, pallet details, shuttle | ✓ | ✓ | ✓ | `IsAuthenticated` (default) |
| Load / unload | ✓ | – | ✓ | `IsTechnicianOrAdmin` on `/api/operations/*` |
| Dashboard (stats, history, inventory) | ✓ | ✓ | – | `IsAuditorOrAdmin` on `/api/dashboard/` |
| Create users, set passwords, change role, remove/restore access | ✓ | – | – | `IsAdmin` on `/api/users/*` |

The UI hides actions a role cannot use, and its route guards redirect. The API is the authority on every rule.

**Decisions on user administration:**

- **Admins can assign only `auditor` and `technician` roles.** Admin accounts are protected: they cannot be edited, demoted or deactivated through the app, including your own account. This prevents an admin from locking everyone out.
- **"Remove access" deactivates the account** (`is_active=false`) instead of deleting it. Deactivation deletes all of that user's tokens, so open sessions are rejected on their next request (within one poll, about 3 s). Their operations stay in the audit history.
- **Changing a role or setting a password also revokes the user's sessions.**
- Passwords must be at least 12 characters and pass Django's common-password and numeric-only checks.

## 4. Workflows, validation and failure handling

### Load (`POST /api/operations/load/`)

1. **Field checks**, done in the client and again on the server:
   - pallet number: 1–32 characters of `[A-Z0-9_-]`, stored in upper case;
   - barcode: 4–64 characters of `[A-Za-z0-9-]`;
   - item name: 1–120 characters, whitespace collapsed;
   - quantity: a whole number from 1 to 100000;
   - destination: an existing location code.
2. **Inside one transaction:**
   1. Lock the shuttle row. This serialises all operations, as a single shuttle would.
   2. Reject the request if the shuttle is in `maintenance` or `offline` (409).
   3. Reject A1 as a destination (400).
   4. Reject an occupied destination (409, and the message names the pallet that occupies it).
   5. Reject a pallet number or barcode that is already in stock (400 field errors that name its location).
   6. Create the pallet and a `Movement` from A1 to the destination.
3. **Last-resort guard:** if two requests still race, the partial unique constraints raise `IntegrityError`, which becomes a 409 ("refresh and try again").

### Unload (`POST /api/operations/unload/ {location, pallet_id}`)

The client sends the **pallet ID it was looking at**. If another session has since swapped the pallet at that location, the API refuses with 409 `pallet_changed` instead of unloading a pallet the user never saw. Unloading an empty location also returns 409.

The confirm dialog watches the live data and disables itself with a warning if the location changes while it is open.

### UI feedback

- Every success and every server error appears in a notification.
- Field errors from the server are shown under the matching inputs.
- The load dialog's destination list only offers locations that are currently free. If the selected destination is taken while the dialog is open, it is flagged immediately.
- If polling fails, the map shows a "live updates are failing" banner rather than silently showing stale data.
- A 401 response (expired, revoked or deactivated session) returns the user to the login page.

### Live updates

TanStack Query polls the map, dashboard and shuttle every **3 s**, which keeps changes from other sessions inside the 5 s requirement. Polling pauses in background tabs and refetches when the tab regains focus. After the user's own operation, the affected queries are invalidated so they refresh immediately. Polling was chosen over WebSockets because it works on serverless hosting and is easy to reason about.

## 5. Dashboard and historical chart

- **Current figures:** occupied and free counts (they always add up to 24), occupancy %, units in stock, stock grouped by item, the five longest-stored pallets, occupancy per column, a searchable in-stock pallet list, and the 15 most recent operations.
- **The chart:** one stacked bar per day for the last **7 UTC calendar days**, ending today.
  - **Past days** show the number of storage locations occupied at **the end of that day (23:59:59.999999 UTC)**. A pallet counts as occupying its location if `loaded_at ≤ moment` and it either has not been unloaded or was unloaded after that moment.
  - **Today** shows occupancy **now**, so the last bar always equals the live map.
  - **Free** = 24 − occupied.
  - The table under the chart lists the same numbers plus each day's load and unload counts, for accessibility and for exact reading.
- **Why derive the history instead of storing snapshots:**
  - It needs no scheduler (serverless hosting has none).
  - It can never disagree with pallet records.
  - Real operations change the history automatically.
  - *Cost:* the history is only as correct as the pallet timestamps, and editing timestamps would rewrite history. That is acceptable here because no feature edits them.
- **Sample history:**
  - `seed_demo` runs a deterministic simulation (fixed seed `20261201`) over the **14 days before the seed date**: daily loads and unloads by `demo_technician`, plus matching `Movement` rows.
  - The pallets still in stock at the end of the simulation *are* the current warehouse state. History and present are therefore one consistent dataset.
  - The simulation is anchored to the date of seeding, so on a newly seeded database the chart is always populated. Re-running the seed on a database that already has pallets changes nothing.

## 6. Authentication

- `POST /api/auth/login/` returns a random 256-bit token. Only its SHA-256 digest is stored in the database.
- The client sends `Authorization: Bearer <token>`.
- Tokens expire after `TOKEN_TTL_HOURS` (12 by default). Logout deletes the token for that session only.
- Login is rate-limited (`LOGIN_THROTTLE_RATE`, 60/min by default). The rate is per process, so it is a basic safeguard rather than strong protection.
- **Why bearer tokens instead of cookies:** the UI and API are on different hosted domains. Bearer tokens avoid third-party-cookie and CSRF problems.
- **Trade-off:** the token is kept in `localStorage`, so an XSS bug could steal it. The UI renders no untrusted HTML, and React escapes output.

## 7. Local vs hosted

| | Local / evaluation | Hosted |
|---|---|---|
| DB | SQLite at `SQLITE_PATH` | Postgres via `DATABASE_URL` (Neon free tier through Vercel) |
| API | `runserver` | Vercel Python serverless function (`vercel.json`). Cold starts of a few seconds |
| UI | Vite dev server (`npm start`) | Static Vite build on Vercel with an SPA rewrite |
| Concurrency | SQLite serialises writers; `select_for_update` has no effect, but the constraints still hold | Shuttle row lock serialises operations |
| Migrations/seed | Evaluator runs `migrate` then `seed_demo` (`evaluation.json`) | Run once from a developer machine against `DATABASE_URL` |

## 8. Trade-offs and deferred work

- **Shuttle status, battery and editing.** The values are read-only, as the brief allows. They change only through the database or the Django shell. Operations update `last_operation_at`, and unavailable statuses block operations.
- **No pagination** on the in-stock list (capacity is 24) or on users. The pallet list is capped at 500 and movements at 100.
- **No per-session UI for active logins.** Admins cannot see who is signed in.
- **Time zone.** History days are UTC days. A site time zone would be a single setting, but it is not exposed.
- **The login throttle uses an in-memory cache.** On serverless, each instance has its own counter.
- **Users created by the E2E tests** (`e2e_tech_*`) are left in the database in a deactivated state, because there is no hard-delete by design.
- **Deferred:**
  - moving a pallet between storage locations;
  - editing pallet details;
  - bulk import;
  - an audit-log page for every movement (the API already provides `/api/movements/`);
  - WebSocket push;
  - a separate API test run in CI.
