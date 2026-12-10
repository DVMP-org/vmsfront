# Place workspace home redesign

The current direction is [desktop-v2.png](desktop-v2.png) and
[mobile-v2.png](mobile-v2.png). These are visual concepts for the residential
Party workspace, not implemented UI. The older `desktop.png` and `mobile.png`
are retained for comparison.

## Source and mapping

The concept follows `Overview` in
`src/features/place-workspace/PlaceWorkspacePage.tsx`, `PartyBadgeStrip.tsx`,
`AgreementCard.tsx`, `src/config/domains/residential.json`, and the approved
`design-audit/DESIGN-SYSTEM.md`.

| Existing behavior | Proposed placement |
| --- | --- |
| Place name, kind, Party roles, status, address, badge QR/id/copy/mask | Compact context strip before actions; no property image |
| Priority-sorted, dismissible announcements | Slim notice ribbon below the context strip |
| Next due charge, recurrence and conditional payment action | First item in **Needs attention** |
| Lease agreement status, documents, terms and acceptance/activation tasks | Second item in **Needs attention**; `View agreement` expands the existing detail flow |
| Permission-gated Invite visitor and Request maintenance actions | Two action rows beneath the priority items |
| Other open charges, additional installment count and View all charges | Separate, compact installment list |
| Upcoming invitations and non-closed maintenance requests | **Coming up** with each item's status and destination |
| Date-grouped access, charge and invitation events | Recent access and account activity feed |

The images show a synthetic populated state as of December 10, 2026. The
implementation must still honor module and permission gates, the `can_pay`
condition, badge availability, agreement expansion, timezone-aware dates,
announcement dismissal, and existing loading, empty, error and retry states.
Only actions backed by the current workspace routes appear in the concept.
