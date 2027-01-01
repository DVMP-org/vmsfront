# Canonical Playwright E2E

This suite exercises the current VMS Core routes and workflows. It does not use
the retired Houses, Residents or Gate Events application model.

## Modes

The managed web server builds Next standalone output, copies `.next/static` and
`public` into the standalone runtime, and starts `server.js`. This keeps the
real client bundles available so browser scenarios exercise hydrated forms,
facets and drawers instead of only the server-rendered HTML.

Managed runs use `.next-e2e` for their build output by default. Concurrent runs
must use a distinct `E2E_BUILD_DIR` such as `.next-e2e-residential`; this keeps
Next builds from overwriting each other's manifests and assets.

### Fixture mode (default)

`E2E_MODE=fixture` installs a stateful canonical API adapter at the browser
boundary. Form submissions, redirects, permission checks, collection controls
and recovery states run through the real Next.js application without mutating a
shared tenant.

```bash
pnpm test:e2e
```

## Running the tests

Run commands from `vmsfront/`. Use Node 22 or newer and install the workspace
dependencies first. Install the browser binaries once (or again after updating
Playwright):

```bash
pnpm install --frozen-lockfile
pnpm --dir playwright exec playwright install chromium webkit
```

The normal fixture-mode command runs all enabled browser projects. Playwright
builds and starts the standalone Next server on port `3106` when no server is
already running:

```bash
pnpm test:e2e
```

If Valet proxies `vmsfront.to` to the frontend dev server on port 3000, start
that server and point Playwright at the Valet URL. The suite reuses the running
checkout and keeps its deterministic API fixtures:

```bash
env NEXT_PUBLIC_API_URL=http://localhost:8000 \
  NEXT_PUBLIC_BASE_DOMAIN=vmsfront.to \
  NEXT_PUBLIC_ENFORCE_SUBSCRIPTIONS=false \
  pnpm dev -- --hostname 0.0.0.0 --port 3000
```

In a second terminal, from `vmsfront/`:

```bash
env CI= \
  VMS_BASE_URL=http://localhost:3106 \
  VMS_BASE_DOMAIN=localhost \
  E2E_WEB_PORT=3106 \
  pnpm --dir playwright test --project=desktop-chromium
```

The test fixture's `API_BASE_URL` must match the web server's
`NEXT_PUBLIC_API_URL`; Playwright intercepts that origin with deterministic test
data. `E2E_REUSE_SERVER=1` tells Playwright to use the Valet-served checkout
instead of building and starting the standalone server on port 3106. If Valet
is not running, omit `E2E_REUSE_SERVER=1` and use the managed server command:

```bash
env CI= \
  VMS_BASE_URL=http://localhost:3106 \
  VMS_BASE_DOMAIN=localhost \
  pnpm --dir playwright test --project=desktop-chromium
```

`E2E_REUSE_SERVER=1` only skips server startup; the supplied base URL must
already serve this checkout. Do not reuse a server built from a different
branch or source revision. The config defaults to `http://localhost:3106`.
`CI=` selects local reporter behavior and disables CI retries/workers.

Useful focused commands:

```bash
# One spec, in desktop Chromium
pnpm --dir playwright test --project=desktop-chromium specs/collections.spec.ts

# Match a scenario by title
pnpm --dir playwright test --project=desktop-chromium --grep "Place assignment"

# Open Playwright UI mode
pnpm --dir playwright test:ui

# Run headed or debug a scenario
pnpm --dir playwright test:headed --project=desktop-chromium
pnpm --dir playwright test:debug --project=desktop-chromium --grep "Place assignment"
```

Fixture mode is the default and uses deterministic browser-boundary API data;
it does not need a live API or disposable tenant. Manual integration checks
need a reachable API and isolated test accounts and tenant data. Load
credentials from the local ignored env files; never put secrets in command
examples, the README or committed test data.

### Real API E2E mode

The separate `api-live.config.ts` suite sends Playwright API requests directly
to a real VMS Core API. It does not install `installCanonicalApi()` or use the
fixture adapter. Each test creates its own synthetic user and tenant
prerequisites when it needs them, so write scenarios can run independently or
one at a time. Successful requests are awaited and checked for their expected
HTTP status and response envelope. Account and tenant records remain in the
target database; run these
write scenarios against a disposable local database or isolated test tenant.

Run all real API scenarios from `vmsfront/` after starting the API:

```bash
env E2E_API_BASE_URL=http://localhost:8000 \
  pnpm --dir playwright test --config=api-live.config.ts
```

Run one scenario independently:

```bash
env E2E_API_BASE_URL=http://localhost:8000 \
  pnpm --dir playwright test --config=api-live.config.ts \
  --grep "registration, login and token verification"
```

Each scenario has an `@api-live` tag and a workflow tag. Run a workflow family
with `--grep @wallet`, `--grep @modules`, `--grep @assignments` or
`--grep @edge-cases`. Current real API scenarios cover:

- registration, login, token verification, organization membership and first
  Site creation
- unauthenticated access rejection
- Site module setting changes and persistence after a fresh read
- tagged knowledge upload, lifecycle reads, and cross-organization isolation
- Place create, read, update, archive and activate
- Party assignment to a Place and confirmation in the Site people register
- invalid Place input and the empty wallet trend for a timezone-aware date range
- workspace guide Site activation, module-gated context copy, disabled-module removal and saved guide preference

The suite rejects non-local API targets unless you explicitly set
`E2E_API_ALLOW_REMOTE_WRITES=1`; only use that opt-in with an isolated test
environment. Scenario screenshots are captured automatically under
`playwright/evidence/scenarios/api-live/`. The fixture-backed browser suite
continues to run separately with `pnpm test:e2e`.

After a run, inspect the generated per-scenario screenshots in
`playwright/evidence/scenarios/`. To inspect the HTML report, use:

```bash
pnpm --dir playwright report
```

The screenshot fixture refreshes each executed scenario image on every run.
Unexecuted scenarios keep their previous image, if one exists.

### Testing with a local API

The browser UI specs use `installCanonicalApi()` to intercept API requests
with deterministic fixture data. Real API workflow scenarios use the separate
`api-live.config.ts` described above. The following steps start the real API and
web app for manual browser checks as well.

#### Start the local API

In a terminal, start the local dependencies, apply migrations, then start the
API and its background worker services. Run these commands from `vmscore/`:

```bash
docker compose up -d db redis storage
docker compose run --rm api python -m alembic upgrade heads
docker compose up -d api worker scheduler
```

Wait until the API responds before starting browser tests:

```bash
until curl -fsS http://localhost:8000/docs >/dev/null; do sleep 2; done
```

The compose stack publishes the API at `http://localhost:8000`, PostgreSQL at
`localhost:5433`, Redis at `localhost:6380`, and MinIO at `localhost:9000`.
Compose starts the API's required services as dependencies. Worker and
scheduler are included because invitation and scheduled workflows may enqueue
background work. The local database uses a persistent Docker volume; these
commands do not clear it. If you need reference records, run
`docker compose exec api python -m vmscore.seeders.run_seeders` after startup.

#### Start the web app against the local API

With the API ready at `http://localhost:8000`, start the frontend in another
terminal from `vmsfront/`:

```bash
env NEXT_PUBLIC_API_URL=http://localhost:8000 \
  NEXT_PUBLIC_BASE_DOMAIN=vmsfront.to \
  NEXT_PUBLIC_ENFORCE_SUBSCRIPTIONS=false \
  pnpm dev -- --hostname 0.0.0.0 --port 3000
```

Open `https://vmsfront.to` or an organization subdomain such as
`https://harbour.vmsfront.to` to inspect the real web/API integration through
Valet's port 3000 proxy. The local API's `ENV=local` CORS policy allows
`vmsfront.to` tenant subdomains.
Configure a disposable test account and tenant; do not use customer or shared
development data.

The deterministic browser UI suite still replaces API responses with fixtures
when it reuses this dev server. The real API suite above sends direct requests
to the separately running API and verifies persisted workflows; it does not
verify browser UI-to-API wiring. Those remain distinct test modes.

## Covered contracts

- login, organizations, organization creation, plan activation and standalone
  first-Site onboarding
- current Place and organization workspace routing
- management, organization-only, occupant and guest authority boundaries
- Place directory create, search, Structure/Status facets, pagination, empty
  states, Place detail and assignment entry points
- People relationship onboarding
- visitor approval/decline
- charges and schedules
- gates and checkpoints
- organization-wide Plugins and Integrations
- Work Management work orders: creation, detail editing, lifecycle status,
  hold/resume, cancellation, assignment and revocation, task plan CRUD,
  templates, dependencies, blockers, checklist, time tracking, labour
  allocations, evidence attachments, comments, completion review and close
- account, avatar, search and workspace shell
- collection search, filters, sorting, pagination, columns, density, selection,
  bulk actions, mobile summaries, empty/loading/stale/error states

## Browser projects

- desktop Chromium, 1440×1000
- mobile Chromium, 390×844
- desktop WebKit, 1440×1000
- mobile WebKit, 390×844

## Generated artifacts

The shared test fixture takes a full-page screenshot after every scenario,
whether it passes or fails. It refreshes the corresponding image under
`playwright/evidence/scenarios/<project>/<spec>/<case>.png` on each run and
attaches the image to the HTML report. Long journeys can use the shared
`scenario.step()` fixture to capture intermediate screens automatically.
Review the local image directory or run
`pnpm --dir playwright report` to inspect the report. The evidence directory is ignored
by Git; screenshots are generated by the test framework, so specs should not
call `page.screenshot()` directly. Split materially different end states into
separate test cases to get a screenshot for each one.

Traces and failure videos remain in ignored Playwright artifact directories.
CI uploads the HTML report and failure artifacts.

Playwright is intentionally not part of repository CI yet. Run the focused E2E
scenario whenever web behavior changes, and run the full suite before merge.
The staged route and workflow coverage plan is in
[`ROUTE_COVERAGE_PLAN.md`](./ROUTE_COVERAGE_PLAN.md). The application CI remains
based on lint, typecheck, unit tests and production build until the E2E job is
made reliable and practical.

Regenerate the current page inventory after route changes with
`node playwright/scripts/generate-route-manifest.mjs`; route coverage remains
pending until a passing named Playwright case is recorded in
[`ROUTE_MANIFEST.md`](./ROUTE_MANIFEST.md).

## Authoring rules

- Use Page Objects under `pages/` and the stateful adapter under `fixtures/`.
- Assert visible outcomes and recorded mutations; never use conditional-only
  assertions.
- Set up each test's organization, Site, Place, identity and assignments in
  that case or its deterministic fixture; never depend on test order. Keep a
  full registration/sign-in → organization → Site → module CRUD/assignment
  journey in addition to focused cases.
- Before acting, assert the page heading/content, loaded facets and relevant
  side/detail surface. Assert modal/drawer open, validation/confirmation and
  submit/cancel behavior where applicable. Wait for client forms to be
  interactive (including the submit handler being attached) before submitting.
  Use locator/state waits and never fixed
  sleeps.
- Do not use `waitForTimeout` as synchronization.
- Add `data-testid` only when an accessible role, label or stable text cannot
  express the contract.
- Deterministic contract tests carry `@canonical`. Add a `@live` tag only to
  real API persistence tests with explicit tenant setup and cleanup.
