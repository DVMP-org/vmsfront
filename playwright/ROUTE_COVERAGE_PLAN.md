# Web route, workflow and regression coverage plan

Status: active implementation plan. The current suite is a useful workflow
baseline, not complete route or interaction coverage. The Next app currently
contains 133 `page.tsx` route entry files; dynamic routes, permission gates,
operating domains and state variants need a maintained inventory before the
suite can claim full coverage.

## Coverage model

Maintain [`ROUTE_MANIFEST.md`](./ROUTE_MANIFEST.md), generated from
`src/app/**/page.tsx` by `node playwright/scripts/generate-route-manifest.mjs`.
Each route records its public URL pattern, audience/workspace, source, named
Playwright coverage and status. Extend each route's coverage notes with the
required principal and permission, operating-domain/module gate, fixture/API
dependencies and primary actions as scenarios are added. Ignore route-group
segments and represent dynamic segments as parameters. Include route handlers
and meaningful query-string states when they change the user flow.

Every supported page needs at least one deterministic browser scenario. Cover
the route's meaningful actions as separate test cases when they can be reached
independently. Shared controls (navigation, search, menus, forms, tables,
dialogs, drawers, pagination and recovery) get focused interaction cases and
are referenced from every applicable route in the manifest. Avoid a single
smoke test that visits pages without asserting their outcome.

For each workflow, cover the permitted success path and the relevant failure
boundary: invalid input, server error/retry, empty or loading state, disabled or
read-only state, and forbidden/cross-tenant access. Apply only the states that
the page actually supports. Exercise role and domain combinations from
synthetic fixtures, and assert both visible results and recorded API mutations.

Test cases must model setup dependencies explicitly. A case that needs an
organization, Site, Place, member or module assignment creates that prerequisite
through its own UI journey or deterministic API fixture; it must not depend on
another test having run first. Keep both a full chronological journey and
focused cases with isolated setup. The full journey should cover registration
or sign-in, organization creation, first organization actions, Site creation
and management, module configuration/CRUD, assignments and the resulting
permissioned workflows. Use the configured E2E environment for test accounts
and organization names when running live mode, generating unique synthetic
values per run. Never commit its credentials or reuse customer data.

Before interacting with a page, wait for a user-visible ready contract: the
expected route and heading, the primary content or empty state, and required
facets/filters and actions. For pages with split content, assert both the main
surface and the contextual side/detail surface have loaded. Do not use fixed
sleep delays. If a server-rendered form needs client hydration, wait for that
form's observable readiness before submitting it; do not infer readiness from
navigation completion alone.
Cover each modal/drawer open, validation or confirmation state, submit/cancel
path, and responsive presentation where that overlay supports it.

## Delivery stages

1. **Inventory and harness (current):** keep the existing stateful canonical
   API fixture and Page Objects; add an automatically collected screenshot to
   every scenario and publish a route manifest with explicit coverage status.
2. **Route smoke baseline:** visit every route pattern through its correct
   public, organization, Site-admin, Place-party or special-purpose shell.
   Assert the expected heading/content, absence of fatal runtime errors, and
   correct unauthenticated/unauthorized routing. Assert loading completion,
   applicable facets, primary content and contextual side surfaces. Seed one
   role/domain at a time with synthetic data.
3. **Shared interaction coverage:** cover shared shell navigation and account
   controls, register search/filter/sort/paging/columns, form validation,
   dialogs/drawers, URL state, keyboard/focus behavior, and loading/empty/error
   recovery. Keep tests at the shared component owner where the behavior is
   truly shared, with route-level smoke entries proving use.
4. **Domain workflow coverage:** build journeys by product context and
   principal: organization setup and Site management; residential, commercial,
   hospitality and mixed-use operations; Party Place self-service; access and
   invitations; money; files; notifications; integrations; and public booking.
   Include registration/sign-in → organization creation → first organization
   actions → Site actions → module CRUD → assignments. Assert lifecycle changes,
   permission denial, tenant isolation and preserved history wherever those
   contracts apply. Each prerequisite is set up within the case or its own
   deterministic fixture, never by test ordering.
5. **Regression gates:** each web UI change adds a focused unit/component
   regression test and an E2E case for the changed user behavior. Run the
   relevant regression suite and E2E scenario on every change; run the full
   route/workflow suite before merge and on broad shell/auth/API changes. Keep
   typecheck, lint and production build as separate acceptance checks.
6. **CI and maintenance:** once deterministic fixture runs are stable and
   practical, add a CI job with browser installation/cache, HTML report, trace
   and screenshot artifact retention. Until then, record direct-run evidence
   and blockers; a green unit suite does not imply browser acceptance.

## Screenshot and report behavior

The shared Playwright test fixture captures the final page for every test case
after assertions complete, on both pass and failure. It saves the latest run
under `playwright/evidence/scenarios/<project>/<spec>/<case>.png` and attaches
the same image to the HTML report. A normal rerun overwrites the case image, so
changing the UI and rerunning its E2E scenario refreshes the review image without
manual screenshot calls. Keep images synthetic and free of secrets or customer
data. Long journeys can use the shared `scenario.step()` helper to capture and
attach intermediate screens; use separate test cases when distinct outcomes
need independent setup/assertions.

Use Playwright traces and failure video for debugging. Screenshots are current
run evidence, not approved visual baselines; compare or promote visual baselines
only when explicitly requested. The generated `evidence/` directory remains
local and ignored by Git, while the HTML report and test summary provide the
review path for the run.

## Acceptance and status

Coverage is complete only when every manifest route has a passing route
scenario and all listed primary actions/states have named tests. Track blocked
routes with the missing synthetic fixture, API contract or permission setup;
do not silently skip them or label navigation-only coverage as workflow
coverage. Record run command, browser projects, passed/failed/skipped counts,
artifact location, and known gaps in the relevant delivery ledger.
