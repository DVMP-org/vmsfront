# VMS web UI improvement plan

Date: 2026-12-11  
Scope: `vmsfront`, with emphasis on Site Admin and Party/Place UI  
Status: UI-1 through UI-17 are merged to `master` through Front PRs #238,
#239, #242, #243, #254, #336, #341, #343, #345, #347, #348, #349, #351,
#354, #355, #357, #359 and #360. UI-18 is the current review slice: a safe,
offline navigation fallback for the installable web app.
Mobile finance summary evidence completed locally on 2026-12-13.

## Summary

Keep the existing Operations Hub dashboard structure. The strongest near-term
improvements are to make Analytics controls honest and easier to use, establish
reliable browser evidence for high-value workflows, and make navigation and
mobile register behavior consistent across Organization, Site Admin, and
Party/Place workspaces. Refactor large page components only after behavior is
covered.

The residential overview panel alignment is a local application change.
Existing edits in `src/components/layout/Sidebar.tsx` and
`src/features/dashboard/OperationsDashboard.tsx` are preserved.

## Evidence and limits

- A synthetic fixture-backed Desktop Chromium run completed with **25 passing
  and 17 failing tests**. It ran the whole `desktop-chromium` project; it is not
  a release acceptance run. Some failures look like stale assertions (for
  example, an expected attention count and a URL assertion that omits query
  state). Other failures involve tenant routing, gate creation, and Place
  workspace content; those need investigation before classifying them as test
  drift or product defects.
- The shared fixture produced screenshots under
  `playwright/evidence/scenarios/desktop-chromium/`. The Operations Hub reads
  as a coherent dashboard. The Analytics page shows a purple “Ask your data”
  affordance for a rule-based query and an empty third grid track when the
  briefing has two insight cards.
- The route manifest has 133 entries: 121 `Pending`, 12 `Partial`. These are
  documentation statuses, not a count of routes with no tests; tests exist
  for some routes still marked pending.
- The Organization picker was visible after sign-in. Choosing an organization
  opened its tenant subdomain at sign-in again. The session handoff is
  unresolved in the earlier in-app browser attempt. External Chrome later
  opened the requested tenant domain and displayed the Site Admin dashboard.
- The live dashboard retains the approved light Operations Hub, dark utility
  header, restrained accent, domain metrics, resource pulse, attention queue,
  and unit activity. At the captured desktop width, the empty Pending
  households panel stretches to the occupancy panel's height, leaving unused
  space. A fixed install prompt overlays the lower dashboard. Business values
  and identities from the live page are excluded from this plan.
- Screen-reader review and performance measurements remain unverified. Mobile
  has a focused viewport overflow check and screenshot, but the wider mobile
  dashboard layout still needs design review.

## Local refinement

The existing Site Admin sidebar edits use a thin accent marker with ink text
for the active route, following the approved navigation contract. The
residential overview now aligns panels to their content height so an empty
pending-households state does not grow to match the occupancy chart. The
install prompt follow-up is UI-9 below: keep the install action available
without a tall overlay over page content.

This is a verified local refinement, not a deployed or accepted release.

The focused Residential workspace component suite passes (16/16). The
synthetic `residential-overview.spec.ts` passes in desktop and mobile Chromium
(2/2): it asserts the empty household state, confirms the desktop panel is
shorter than occupancy, and checks for mobile horizontal overflow. The shared
fixture generated screenshots for both viewports under
`playwright/evidence/scenarios/{desktop-chromium,mobile-chromium}/residential-overview/`.
The `attention.spec.ts` Desktop Chromium run reached a Mixed-use dashboard but
failed both cases on existing assertions: the attention summary expects the
wrong remaining Billing count, and the URL check rejects a trailing slash and
preserved `site_id` query. Both were stale expectations, not product defects.
The fixture returns three Billing items and the collapsed panel shows one, so
the panel remainder is `2 more in Billing`; `AttentionQueueSection.test.tsx`
now pins the remainder rule (count minus shown) and the board link. The app
sets `trailingSlash: true` and may preserve a workspace query, so the spec now
accepts `/admin/attention/` with an optional query. Two further stale labels
were corrected: the resource-series toggle is now `Checkpoint decisions`, and
the board's repeated due-state text needs an exact match. Both cases pass in
desktop and mobile Chromium (4/4) against the canonical fixture, and the shared
fixture refreshed both viewports' screenshots. Mobile screenshot review shows
the existing metric cards stack and use large type; that is outside this
focused assertion and needs a separate responsive design pass.

### Register and finance hardening (local)

Charges navigation no longer duplicates the billed-schedule register in the
Residential and Commercial finance groups. The register keeps explicit entry
points from the charge directory and back to definitions, so removing the
duplicate navigation does not orphan the route. The charge assignment detail
now draws its remaining-balance trend with the shared `FinancialAreaChart`,
which plots the billed total as a dashed reference and repeats every value in a
disclosure table; void schedules no longer distort the month buckets. Two
chart-local `compactAmount` copies are replaced by `formatCompactAmount` in
`@/lib/currency`, with tests for compact, negative and unusable amounts. The
charge register also returns to page one when its status filter changes, so a
shorter filtered result cannot request a page past the end. Focused charge,
chart, wallet, currency and admin-route suites pass (73 tests), with
typecheck, lint and package boundaries clean.

UI-1 replaces the query field's AI-coded prompt and sparkle with a Quick query
control, states the supported filter terms, enlarges common control text and
targets, and uses two columns when the briefing contains two findings. The
Analytics component and library suites pass (34/34), the focused desktop/mobile
Playwright scenarios pass (6/6), app typecheck passes, and screenshots were
refreshed in the shared fixture evidence folders. Three stale copy expectations
were aligned with the existing domain vocabulary. Front PR #238 merged to
master after its focused checks passed.

A follow-up against the already running `localhost:3000` server did not reach
the fixture's authenticated Site Admin screen because that server uses a
different tenant-domain configuration. That run is not valid E2E evidence.

## Work sequence

## PR sequence and action log

Keep each phase independently reviewable and mergeable. The delivery ledger in
`vmscore/project-plans/ACTIONS.md` is the canonical action log; update it when a
phase starts, reaches review, merges, or gains deployment evidence. Do not
create a second UI action ledger.

| PR | Phase | Scope | Status |
| --- | --- | --- | --- |
| UI-0 | Planning and baseline | Preserve the residential fix, route evidence, and phase acceptance criteria | Logged; prior changes are already on `master` |
| UI-1 | Analytics clarity | Honest query language, readable controls, responsive insight-card layout, focused tests and screenshots | Merged as Front PR #238 |
| UI-2 | Workspace navigation | Place active-parent routing, accessible selected state, and drawer behavior | Merged as Front PR #239 |
| UI-3 | Mobile operations | Chart data access and decision-critical mobile register summaries | Merged as Front PRs #242 and #243; post-merge finance screenshots remain pending |
| UI-4 | Place quick actions | Extract the Place home quick-action strip behind existing permission and route ownership | Merged in Front PR #254; 29 focused route/shell tests and 8 desktop/mobile Playwright cases passed |
| UI-5 | Place recent activity | Extract recent-activity presentation while retaining aggregation, permissions, event mapping, and route selection in the page | Merged in Front PR #336; 31 focused tests and 8 desktop/mobile Playwright cases pass; screenshots included |
| UI-6 | Place home priority | Remove the repeated next-charge row from “Coming up”; keep the payment panel as the single next-charge summary and action | Merged in Front PR #336; focused Place suite 31/31 and desktop/mobile Playwright 8/8 pass; screenshots included |
| UI-7 | Place home action hierarchy | Use the shared near-black primary action for next-charge navigation while preserving the charge destination and payment behavior | Merged in Front PR #341; focused Place tests pass (22), desktop/mobile Playwright passes (2), and scenario screenshots are refreshed. |
| UI-8 | Place activity on mobile | Reflow recent-activity rows so mobile shows date/time and full event details without truncation; preserve the desktop timeline | Merged in Front PR [#343](https://github.com/DVMP-org/vmsfront/pull/343); 24 focused Place tests pass, desktop/mobile Playwright passes (2), and scenario screenshots are refreshed. |
| UI-9 | Compact PWA install prompt | Keep installation discoverable in a compact, safe-area-aware prompt that does not cover workspace content; expand iOS instructions only on request; persist dismissal per signed-in account | Merged in Front PR [#345](https://github.com/DVMP-org/vmsfront/pull/345); authenticated dismissal survives reload in desktop/mobile PWA scenarios. Paired Core Redis API: [#406](https://github.com/DVMP-org/vmscore/pull/406). |
| UI-10 | Mobile operational metric hierarchy | Show residential and commercial overview metrics in a readable two-column grid at phone widths while retaining a single column below 360px and existing desktop spans | Merged as Front PR [#347](https://github.com/DVMP-org/vmsfront/pull/347); focused component tests (4), desktop/mobile overview scenarios (8 passed, 4 skipped), lint and typecheck pass; desktop sizing covered; 390px and 320px screenshots included. |
| UI-11 | Place charges section | Extract the Place charges workspace section into its own module and remove the charge activity chart from the charge detail view | Merged as Front PR [#348](https://github.com/DVMP-org/vmsfront/pull/348); focused component tests (2), Place page tests (22), typecheck, lint, package boundaries and `git diff --check` pass; browser E2E not run. |
| UI-12 | Place maintenance section | Extract the Place maintenance workspace section into its own module and move the shared Place state wrapper into the shared UI module | Merged as Front PR [#349](https://github.com/DVMP-org/vmsfront/pull/349); focused component tests (2), Place workspace suite (55), typecheck, lint, package boundaries and `git diff --check` pass; browser E2E not run. |
| UI-13 | Place announcements section | Extract the Place announcements workspace section and shared priority helpers into their own modules, and remove the unused announcement alert card | Previously merged into the stacked UI branch by Front PR [#351](https://github.com/DVMP-org/vmsfront/pull/351); promoted directly to `master` by Front PR [#355](https://github.com/DVMP-org/vmsfront/pull/355). Component tests (2), Place route tests (22), and the desktop/mobile announcements scenario (2) pass; refreshed screenshots are included. |
| UI-14 | Place overview section | Extract the Place workspace overview into its own module and move its query/payment ownership to existing feature query hooks without changing routes, gates, cache keys, or UI | Previously merged into the stacked UI branch by Front PR [#354](https://github.com/DVMP-org/vmsfront/pull/354); promoted directly to `master` by Front PR [#355](https://github.com/DVMP-org/vmsfront/pull/355). Component and Place route tests (24), typecheck, focused lint, package boundaries, and desktop/mobile Place scenarios (10) pass; refreshed screenshots are included. |
| UI-15 | Residential overview activity panels | Extract Unit activity and Recent activity presentation into feature components while leaving scoped data aggregation, permission gates, and event mapping in the overview | Merged to `master` by Front PR [#357](https://github.com/DVMP-org/vmsfront/pull/357). Component tests (4), desktop/mobile Residential overview Playwright (5 passed, 1 expected 320px skip), typecheck, focused lint, package boundaries, and build passed; refreshed screenshots are included. |
| UI-16 | Commercial overview panels | Extract the five commercial operational panels into presentational feature components while keeping Site-scoped queries, aggregation, and first-use gating in the page | Merged in Front PR #359 on 2026-12-17. Panel tests (5), Commercial workspace tests (13), desktop/mobile Playwright (5 passed, 3 expected project skips), typecheck, focused lint, package boundaries, and Next production build passed; refreshed screenshots included. |
| UI-17 | Hospitality stay URL state | Persist the validated stay-status filter and shared-table pagination in the URL; preserve unrelated query state and reset pagination when the status changes | Merged in Front PR [#360](https://github.com/DVMP-org/vmsfront/pull/360); 9 component tests and desktop/mobile Playwright scenarios pass; screenshots included. |
| UI-18 | Offline navigation fallback | Cache one static, accessible offline page and serve it only when a same-origin document navigation cannot reach the network; keep authenticated responses and writes online-only | Current PR. Service-worker contract test and desktop/mobile Chromium scenarios pass; screenshots included. |

Do not combine these PRs into a broad redesign. If a phase discovers a separate
behavior or authorization defect, log it and give it its own acceptance case.

### Phase 0 — Establish the trustworthy baseline

**Purpose:** sort real behavior issues from stale or incomplete assertions
before broad UI changes.

**Scope:**

- Investigate base-domain sign-in through organization choice into the tenant
  subdomain. Confirm expected cookie/session scope and redirects with a
  synthetic identity.
- Triage the 17 desktop failures. For each, compare the intended product
  contract, fixture/API state, route behavior, and selector. Update a test only
  when its expectation is stale; fix product behavior when the contract is
  violated.
- Reconcile route manifest entries with existing specs. Add isolated,
  synthetic scenarios for the most important gaps: one overview for each
  operating domain, a Party/Place nested route, Analytics, and Attention.
- Record current screenshots at desktop and 390px mobile through the shared
  Playwright fixture.

**Likely files:** `playwright/specs/**`, `playwright/ROUTE_MANIFEST.md`,
`playwright/ROUTE_COVERAGE_PLAN.md`, and only the source files implicated by a
confirmed behavior defect.

**Acceptance:** each triaged failure has a documented classification; focused
journeys pass alone with synthetic setup; each covered route has an asserted
ready state and outcome; screenshots come from the shared fixture. Do not
mark manifest rows complete from route visits alone.

**Baseline triage (2026-12-11, local):** a fresh desktop-Chromium run of the
canonical suite produced 32 passed, 15 failed, 1 flaky and 1 skipped in 29.2m.

- Stale assertions, fixed: Place home scope for repeated charge titles, the
  `Charge activity · <currency>` chart and definition table, the wallet chart's
  single activity group, the attention series label and exact due-state text,
  gate/management URL patterns accepting the preserved query, and the
  organization plugin route (`/organization/plugins`).
- Test-support drift, fixed: the canonical fixture mocked `POST /admin/gates`
  while the client posts to `/admin/gate/create`; management cards share the
  `Open <title> workspace` label with personal cards, so the workspaces helper
  now requires the "Site administrator" role line.
- **Product defects, fixed:**
  1. The base-domain → tenant session handoff never carried the auth cookie:
     `createCookieUtilities` omits `Domain` for `localhost`, so a tenant
     subdomain could not read it. The suite now runs on `lvh.me`, which resolves
     to the loopback address and accepts `.lvh.me` cookies, and the first-run
     flow completes through organization creation and the plan step.
  2. Every host-root `next/link` rendered on a tenant host prefetched across
     origins; the host-canonicalization redirect blocked the RSC fetch and the
     App Router threw into the app-level boundary, replacing recoverable states
     such as `Access Denied` with "Something went wrong". Each lobby and
     organization entry point now opts out of prefetch, and the organization
     switcher's current-row action stays disabled until the slug is known.
  3. The canonical fixture gave every role a Super Admin profile, so a member
     reached organization administration. Only an administratorship carries that
     role now, and `activationNextStep` degrades to "no next step" for a payload
     without milestones instead of taking the surface down.
  4. The permission specs answered with raw `page.route` responses that carried
     no CORS headers, so the browser rejected them and the guard reported a
     failed verification. The fixture owns both denial shapes
     (`organizationAccessDenied`, `emptyOrganizationIndex`) and answers
     preflights the way the API does.
- **Test drift, closed:** the charge-definition journey now follows the
  tenure-shaped form — the amount is the total for the tenure and the drawer
  asks when the tenure ends instead of carrying the old cadence fields — and the
  fixture serves the definition detail so the journey reads back what it wrote.
- **Result after the fixes:** 49 passed, 0 failed, 0 flaky, in 56s.

### Phase 1 — Make Analytics clear and comfortable to operate

**Observed issue:** “Ask your data” plus a sparkle suggests generative
interpretation, while `interpretQuestion` handles a bounded set of rules. The
filter labels and signal chips are very small, and the segmented control is
short. Two insight cards also leave a visually prominent empty third column.

**Changes to consider:**

- Describe the supported query behavior plainly while preserving its useful
  shortcuts, URL state, “Read as…” confirmation, and methodology disclosure.
- Replace the AI-coded sparkle/purple treatment with a neutral query or filter
  cue.
- Raise interactive copy to at least 12px, common control heights toward
  36–40px, and mobile touch targets toward 44px.
- Make the insight grid adapt to the number of cards so two cards use the
  available width without an empty track.

**Likely files:** `src/features/analytics/AnalyticsControlBar.tsx`,
`src/features/analytics/lib.ts`, `src/features/analytics/AnalyticsInsightBriefing.tsx`,
and their component and Playwright specs.

**Acceptance:** supported and unsupported query behavior is explicit; selected
query state remains readable and persists as designed; keyboard focus and
wrapping work at 320, 390, 768, 1024, and 1440px; no horizontal overflow; the
two-card layout has no unused third track; shared fixture screenshots are
refreshed.

### Phase 2 — Make workspace navigation preserve orientation

**Observed issue:** Place navigation uses exact-path matching, so nested topic
and movement routes can lose their selected parent. Place active rows also use
a filled coral style that differs from the text-led Site Admin and Organization
navigation direction.

**Changes to consider:**

- Match nested detail routes to their owning Place section and expose the
  selected link accessibly.
- Align selected-state, label case, spacing, and touch size across workspace
  shells while retaining distinct Organization, Site Admin, and Party/Place
  navigation and permission boundaries.
- Verify mobile drawer background isolation, focus containment/restoration,
  Escape, backdrop dismissal, and nested-overlay behavior. Reuse the shared
  dialog focus behavior if the current drawer fails those checks.

**Likely files:** `src/features/place-workspace/PlaceSidebar.tsx`,
`src/features/place-workspace/navigation.ts`, `src/components/layout/Sidebar.tsx`,
`src/components/layout/OrganizationShell.tsx`, and the mobile drawer helpers.

**Acceptance:** overview links remain active only on the overview; nested forum
topic and movement journey routes select their owning links; selected state uses
`aria-current`; denied routes remain hidden; the mobile drawer isolates the
background, contains focus, closes by Escape and backdrop, and restores focus.
Focused Vitest coverage passes 12/12; desktop/mobile Chromium scenarios pass
3/3 executed cases and refresh shared screenshots.

### Phase 3 — Improve chart and mobile register access

**Observed issue:** the Operations Pulse chart identifies its topic and series
but does not expose all plotted daily values in an equivalent data table.
Generic DataTable mobile summaries may omit task-critical fields or actions on
some operational registers.

**UI-3a completed locally:**

- The chart now has a “View data” disclosure with a semantic daily table built
  directly from its existing plotted series. Dates, domain-specific labels,
  formatted values and visible legend series stay in sync with the chart.
- Browser coverage opens the data table, checks the first date/value, hides a
  series and confirms its column disappears. The shared fixture refreshed
  desktop and mobile screenshots for both the disclosure and filtered states.
- Focused component tests pass 9/9; ESLint and `git diff --check` pass; the
  residential overview spec passes 2/2 targeted desktop/mobile scenarios and
  its existing compact-panel case passes 2/2 from the same full-spec run.

**UI-3b follow-up:**

- Audit mobile summaries for finance, access, leases, guests, visitors, and
  maintenance. Add explicit summaries where identity, status, key amount/date,
  and next action are not preserved by generic column selection. Keep this as a
  separate behavior-covered slice after the chart data change is reviewed.
- Audit result: maintenance, leases, guests, visitors, employee access,
  invitations, checkpoints and billed schedules already show identity, status,
  a key date or amount, and an action. The residential and commercial finance
  assignment cards lacked the due date/schedule count and collection label the
  desktop register shows. Both now state the collection badge, balance, open
  schedule count or next due date, assignment status and an `Open assignment`
  action. The residential finance suite passes (3/3, including a new row-summary
  assertion), the adjacent residential/commercial suites pass (52/52), and
  typecheck, ESLint and package boundaries pass. A synthetic Playwright scenario
  now checks both finance summaries at 320px and 390px, including identity,
  collection state, balance, due/schedule detail, action links and overflow.
  The focused Mobile Chromium suite passes 7/7: populated residential and
  commercial rows at 320px/390px, an empty residential register, a searchable
  empty commercial result with clear-and-recover behavior, and a commercial
  permission error with a retry action. The shared fixture refreshed responsive
  screenshots under
  `playwright/evidence/scenarios/mobile-chromium/mobile-finance-summaries/`.
  TypeScript, focused ESLint and `git diff --check` pass. This is synthetic
  fixture evidence; live tenant behavior and deployment remain unverified.

**Likely files:** `src/features/dashboard/OperationsPulsePanel.tsx`,
`src/components/ui/DataTable.tsx`, `src/components/ui/DataTableResults.tsx`,
and the relevant route specs.

**Acceptance:** UI-3a's table values match the chart and selected date range;
hidden series are removed from the table, with at least one series remaining
plotted. UI-3b finance summary acceptance is satisfied locally at 320px and
390px for populated rows and at 320px/390px across empty, filtered, and
permission-denied states. Other register families retain their separate route
coverage; this does not claim every module has been exhaustively tested in each
state.

### Phase 4 — Refactor page modules behind behavior baselines

**Observed structure:** `PlaceWorkspacePage.tsx` and several domain overview
components combine multiple visible sections and data/UI concerns. `DataTable`
also owns substantial state and assembly logic.

**Changes to consider:**

- Extract one visible section or stable ownership boundary at a time, beginning
  with a self-contained Place workspace section and then the largest overview
  modules.
- Keep authorization, query ownership, domain-specific empty/error states,
  and public component behavior with their current owners.
- Split DataTable state transitions only where a clear boundary improves
  maintainability; preserve URL, selection, filtering, sorting, and pagination
  behavior.

**UI-4 first slice:** `PlaceQuickActions` now owns the accessible navigation
markup and link presentation for Place home actions. `PlaceWorkspacePage` still
derives actions from the Place's allowed modules, so permission gating and
domain-specific labels remain in the page. The visual treatment and routes are
unchanged. Focused route/shell tests passed 29/29 and the fixture-backed
desktop/mobile Place financial overview passed 8/8 on 2026-12-13.

**UI-5:** `PlaceRecentActivity` now owns the Recent activity section's visual
presentation, including loading, empty, source-error, and populated states.
`PlaceWorkspacePage` retains source aggregation, permission gates, event
mapping, and route choice. Focused component/route/shell tests passed 31/31;
the fixture-backed desktop/mobile Place financial overview passed 8/8 on
2026-12-14 and refreshed both screenshots. The extraction preserves the
existing visible design and navigation behavior.

**UI-6:** the next due charge remains in the prominent payment panel, which
already provides its amount, due date, status and action. Removed the duplicate
charge row from “Coming up”; that section now focuses on scheduled visits and
open service requests and is hidden when neither applies. Focused Place tests
passed 31/31 and the fixture-backed desktop/mobile Place financial overview
passed 8/8 on 2026-12-14. The shared fixture refreshed both screenshots.

**UI-11:** `PlaceChargesSection` now owns the Place charges workspace, including
charge definitions, schedule selection, payment and frequency acknowledgement.
`PlaceWorkspacePage` only dispatches the section. The charge detail view no
longer renders the charge activity chart and now goes from the summary straight
to the schedule table; the definitions register keeps the chart. Focused
component tests (2) and Place page tests (22) pass; Playwright and browser checks
were not run.

**UI-12:** `PlaceMaintenanceSection` now owns the Place maintenance section,
including status tabs, filters, request submission, pagination and the request
details drawer. The shared `State` loading and error wrapper moved to `ui.tsx`
for Announcements and Maintenance. Focused component tests (2) and the Place
workspace suite (55) pass; Playwright and browser checks were not run.

**UI-13:** `PlaceAnnouncementsSection` now owns the announcements workspace,
including status tabs, search, the notice list and the selected notice detail.
The shared announcement priority helpers live in `announcements.ts`. Removed the
unused `AnnouncementAlert` card and its dead style fields. Focused component
tests (2) and the Place workspace suite (57) pass; Playwright and browser checks
were not run.

**UI-14:** `PlaceOverviewSection` now owns the resident Place home composition,
including query state for announcements, charges, invitations, maintenance and
movements, payment checkout, quick actions, upcoming work, announcements and
recent activity. Query keys, module gates, retry behavior and the rendered
layout stay the same. The financial overview Playwright fixture now generates
an upcoming visit relative to run time, so it continues to exercise the
upcoming state after the original hard-coded visit expires. Place workspace
tests passed (22), typecheck and focused lint passed, and desktop/mobile
Playwright passed (8/8) with refreshed scenario screenshots.

**UI-15:** `ResidentialUnitActivity` and `ResidentialRecentActivity` now own
the two presentation sections from the Site Admin overview. The page continues
to own Organization/Site scoping, query state, permission gates, resident and
maintenance aggregation, announcement mapping, and route selection. The
extraction preserves the existing layout and responsive table behavior.
Focused component tests pass (4), the fixture-backed desktop/mobile overview
scenario passes (5) with the expected 320px-only skip, app typecheck, focused
lint and package boundaries pass, and refreshed scenario screenshots are
included. The production build passed before the final assertion-only E2E
adjustment.

**UI-16:** the Commercial overview's occupancy, lease expiry, outstanding
charges, maintenance, and contractor access panels are being moved into
focused presentational components. `CommercialOverview` remains responsible
for Site and Place scope, query ownership, derived counts, first-use state, and
permission gating. The extraction removes an unused legacy lease table
definition that was never rendered. Visual and workflow behavior should remain
unchanged. Focused component tests pass (5), the existing Commercial workspace
suite passes (13), desktop/mobile Playwright passes (5 with 3 project-specific
skips), app typecheck, focused lint, package boundaries, and the E2E production
build pass. The shared fixture refreshed desktop and mobile screenshots.

**UI-17:** the Hospitality stay-status filter and server-side table pagination
now persist in URL query state. Invalid statuses are ignored, changing status
resets the page in the same URL update, and drawer selection plus unrelated
query parameters remain intact. Focused component tests pass (9), desktop and
mobile Chromium coverage passes (2), and app typecheck passes. The E2E scenario
starts on page two, changes status, verifies page one, reloads, and confirms the
filtered list remains selected; shared screenshots are included. Focused lint
could not initialize because of duplicate `@next/next` plugin resolution in
this nested worktree.

**UI-18:** the installable web app now pre-caches a small static offline page.
Same-origin document navigations remain network-first and show that page only
when the network request fails. The worker does not intercept API requests,
cache authenticated HTML, or queue writes. The offline page explains that
account data is intentionally unavailable offline and offers a retry action.
The service-worker contract test passes (1), and focused desktop/mobile
Chromium scenarios pass (2) with refreshed screenshots. This closes the
navigation fallback gap; full offline workspace data and offline writes remain
out of scope until they have a tenant-safe synchronization and conflict model.

**Likely files:** `src/features/place-workspace/PlaceWorkspacePage.tsx`,
`src/features/{residential,commercial,hospitality,mixed-use}/*Overview.tsx`,
and `src/components/ui/DataTable.tsx`.

**Acceptance:** refactors have no intended visual or behavior change; focused
component and route scenarios pass; shared screenshots show equivalent
content and state; no new generic dashboard engine is introduced to erase
domain distinctions.

### Phase 5 — Keep PWA installation available without covering content

**Observed issue:** the global install prompt is a tall fixed card that can
cover lower-page content and actions. It repeats a long explanation beside an
action whose purpose is already clear.

**UI-9:** use a compact, single-row install surface with the existing Enfold
icon, a short label, an install action and a 44px dismiss control. Respect the
mobile safe-area inset and retain the shared surface, border, focus and button
tokens. Keep supporting copy on wider screens; reveal iOS install steps only
after the user asks for them. Preserve native install-event handling,
installed-state behavior and dismissal behavior.

**Acceptance:** the prompt is visible only on eligible devices, fits within
mobile and desktop viewports without horizontal overflow, stays under 80px tall
before iOS instructions expand, exposes install and dismiss actions to keyboard
and touch. A signed-in user's explicit dismissal is persisted in Redis through
the authenticated Core preference API with no expiry, so it remains dismissed
across reloads and devices. Do not persist closing the native install dialog;
that remains a session-level action. If preference persistence fails, retain
the prompt and report the failure so dismissal is never silently lost. The PWA
scenario captures the visible prompt through the shared screenshot fixture on
desktop and mobile and verifies dismissal after reload.

### Phase 6 — Make operating overview metrics scan well on phones

**Observed issue:** the residential and commercial overview summaries place
their operating metrics in one vertical column below the `sm` breakpoint. At
phone widths this pushes the operational charts and priority sections farther
below the fold, despite the design system treating the metrics as one divided
strip.

**UI-10:** add an explicit two-column mobile layout option to `MetricStrip` and
use it on residential and commercial overview summaries. Activate the second
column at 360px, compact the cell typography, labels and padding at that width,
and retain a single full-width metric column at 320px so labels and operational
counts remain easy to scan. Preserve the existing desktop breakpoints and
shared one-surface/divider treatment.

**Acceptance:** residential and commercial operating metrics occupy two
columns at 390px, one column at 320px, remain fully labelled, and introduce no
horizontal overflow. Capture both domains and viewport states through the
shared Playwright fixture; other MetricStrip consumers keep their current
layout unless they opt into the mobile variant.

### Phase 7 — Give installed Enfold a safe offline entry point

**Observed issue:** the PWA manifest and install flow exist, but a network
failure during page navigation produces the browser's generic connection error.
The worker previously removed app-cache entries, and no offline page existed.

**UI-18:** pre-cache a single static HTML fallback in the existing
OneSignal-compatible service worker. Keep document navigations network-first;
on a failed same-origin navigation, serve the fallback without changing the
requested URL. Do not cache API responses or authenticated page HTML, and do
not queue mutations. The fallback uses the Enfold neutral surface, readable
type, safe-area padding, a keyboard-visible retry button and reduced-motion
support.

**Acceptance:** the manifest and offline page load; a connected API failure
still shows the API error; a failed navigation shows the offline fallback on
desktop and mobile; API requests are not intercepted; OneSignal registration
and existing install dismissal still work. Shared Playwright fixture captures
the offline state. Full offline account data, cross-device synchronization and
offline writes require a separate tenant-safe product and conflict-resolution
design.

## Measurement and regression gates

Capture a pre-change baseline in Phase 0 before performance comparisons.
For each UI phase, run the focused component suite and its Playwright journeys
on desktop and mobile, then refresh screenshots using the shared fixture.
For broad shell, routing, or authorization changes, run the full route/workflow
suite. Run typecheck, lint, and production build as separate acceptance checks
when implementation begins.

Record mobile page LCP for the Analytics and primary workspace journey at
390px, and desktop at 1440px, using the same synthetic fixture and environment
before and after each relevant phase. Use the median of five runs; flag a
regression above 10% from baseline. If baseline is above 2.5 seconds, also
require improvement or a written cause before claiming performance acceptance.
No performance sample was collected for this audit.

## PStack review principles applied

- **Experience First:** keep the coherent Operations Hub and prioritize clear
  query behavior, readable controls, and orientation in a task over a broad
  visual redesign.
- **Prove It Works:** distinguish source observations, synthetic browser
  evidence, and authenticated tenant behavior; do not call unresolved test
  failures fixed or accepted.
- **Sequence Verifiable Units:** establish baselines first, make focused UI
  improvements next, and refactor only behind passing behavior coverage.
