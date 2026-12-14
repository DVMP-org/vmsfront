# Site Admin leases page refinement

Date: 2026-12-12
Status: In progress on `feat/tenure-billing-ui`; metric rails implemented.

## Finding

The lease portfolio cards currently show four values with no visual comparison.
The page has current lease rows but no lease history series, so trend sparklines
would imply data the API does not provide. Currency totals are also intentionally
kept separate.

## Change

- Use the existing `MetricStrip` proportion rails for live leases, drafts to
  confirm, and expiring leases. Derive each numerator and denominator from the
  same `allRows` set used by the page, and label the relationship accessibly.
- Keep the monthly plan value as a by-currency comparison with its existing
  explanation; do not add a pie or combine currencies.
- Preserve status filters, lease permissions, current empty/error states, and
  the responsive register below the cards.

## Expanded scope

- Consolidate the standalone status chips into the DataTable toolbar and add
  searchable party/space/reference text plus agreement type, currency, and
  lease-status filters. Keep filter state shareable in the URL and reset the
  page when criteria change.
- Improve the lease register hierarchy and mobile summary so Party, Place,
  term/expiry, billing and current status are easy to scan without duplicating
  the detail drawer actions.
- Inspect the drawer's cadence chart against its actual data contract. The
  current source groups planned charge lines by cadence and visualizes per
  payment amounts; it does not contain paid schedule totals. Do not label plan
  values as paid analytics. Use real paid/schedule data if the existing lease
  API provides it; otherwise simplify the duplicated visualization and make
  the planned amounts clear in the charge summary.

## Verification

- Add focused regression coverage for lease summary proportions, filter
  combinations, and the drawer's accurate plan/payment labels.
- Run the lease-focused component suite, lint and typecheck.
- Add or extend a fixture-backed Playwright scenario for the admin leases page
  at desktop and mobile widths; refresh screenshots through the shared fixture.

### Current run

The summary proportion assertions and fixture-backed desktop/mobile scenario
are written; the browser scenario selects an agreement-type filter, reloads,
and verifies that the filter and portfolio-wide summary persist. The scenario
now follows the mobile filter drawer: open it before selection, close it before
reload, and reopen it to inspect the persisted value. Its filtered empty state
uses DataTable's shared “Nothing matches the current search and filters” copy.
Filter definitions are memoized so URL query state receives a stable contract.
Focused lease/component tests, TypeScript, ESLint and package-boundary checks
pass. An isolated lease-only Playwright run passed desktop and mobile (2/2),
including persisted agreement-type filtering and portfolio-wide summaries.
The shared fixture refreshed both screenshots, and review confirms the desktop
register and mobile filter drawer render correctly. The prior mixed run that
overlapped other Next builds and reported artifact `ENOENT` is excluded from
acceptance. The earlier dedicated lease/currency run also passed 4/4.
Place workspace browser acceptance is complete: the focused financial overview
scenario passed **8/8** Desktop and Mobile Chromium cases against a freshly
built standalone app on 2026-12-13. The shared fixture refreshed the desktop
and mobile screenshots under
`playwright/evidence/scenarios/{desktop-chromium,mobile-chromium}/place-workspace-financial-overview/`.

The Place home hierarchy follow-up in Front PR #336 removes the same next
charge from the “Coming up” list because the payment panel already provides
the amount, due date, status and action. “Coming up” now covers visits and
service requests; the section is omitted when neither module is available.
The focused suite passed **31/31**, the desktop/mobile scenario passed **8/8**,
and both shared fixture screenshots were refreshed and reviewed.
Screenshot review found that the home page kept “Coming up” in a half-width,
280px-minimum card when no agreement or notice card was present. The section now
uses the full row in that state and sizes to its content. The mobile navigation
assertion also closes the drawer before the fixture captures the final screen.
The Place route suite passed **22/22** Vitest cases.

The first bounded Phase 4 extraction is merged in Front PR #254: Place home
quick-action markup moved into `PlaceQuickActions`; action eligibility and
domain-specific labels remain owned by `PlaceWorkspacePage`. Its focused Place
route/shell suite passed **29/29**, ESLint and `git diff --check` passed, and a
fresh standalone browser build passed the same **8/8** desktop/mobile scenario.

The second bounded Phase 4 extraction is in Front PR #336: Recent activity
presentation moved into `PlaceRecentActivity`; aggregation, permissions,
domain event mapping and route selection remain owned by `PlaceWorkspacePage`.
Focused component/route/shell coverage passed **31/31**, targeted ESLint,
TypeScript and `git diff --check` passed, and the fresh standalone
desktop/mobile browser run passed **8/8**. The shared fixture refreshed both
screenshots under
`playwright/evidence/scenarios/{desktop-chromium,mobile-chromium}/place-workspace-financial-overview/`.

## Next

Continue with one bounded Place home hierarchy or presentation improvement.
Keep aggregation, permissions, domain event mapping and route selection with
their current owners. Preserve existing desktop/mobile fixture screenshots and
route behavior.
