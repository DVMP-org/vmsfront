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
are now written; the browser scenario also selects an agreement-type filter,
reloads, and verifies that the filter and portfolio-wide summary persist.
Filter definitions are memoized so the DataTable's URL query state does not
receive a new filter contract on every render. Focused lease/component tests
pass (15 lease helper and plan-summary cases within the 74-test focused suite),
and TypeScript, ESLint, and package-boundary checks pass. A broad serial
desktop/mobile run completed with 19 failures and 7 skips while other Next
builds were running against this shared checkout; most pages remained at
"Loading Enfold" and artifact writes failed with `ENOENT`. A later dedicated
desktop/mobile run passed the lease portfolio and transaction-currency
scenarios (4/4) and refreshed their fixture screenshots. The lease filter,
URL persistence and portfolio-wide summary are verified at both viewport
sizes. The Place workspace financial overview remains pending a clean run.

## Next

Review the refreshed lease and finance screenshots for any remaining mobile
readability issue. Only take a second UI slice if the evidence shows a concrete
readability or workflow issue.
