# Web route coverage manifest

Generated from `src/app/**/page.tsx` by `node playwright/scripts/generate-route-manifest.mjs`.

Every route stays `Pending` until a named Playwright case asserts the loaded page and its supported actions, states, facets and contextual panels. Link the test case in the Coverage column when its assertions pass. Dynamic parameters use `:name`; catch-all parameters use `*name`. This inventory does not claim workflow completion.

Routes: **138**

| Route | Audience | Coverage | Playwright case(s) | Source |
| --- | --- | --- | --- | --- |
| `/` | Public / shared | Partial | `onboarding.spec.ts` — completed first Site setup returns to Workspaces | `src/app/page.tsx` |
| `/admin/` | Site administration | Partial | `permissions-routing.spec.ts` — authorized Site administrator workspace entry; `plugin-route.spec.ts` — installed Work Management widgets at Site dashboard slots; `ai-assistant-panel.spec.ts` — Site assistant entry when setup is incomplete | `src/app/admin/page.tsx` |
| `/admin/ai-assistant/` | Site administration | Partial | `ai-assistant-panel.spec.ts` — dedicated assistant route and shared assistant panel, desktop and mobile | `src/app/admin/ai-assistant/page.tsx` |
| `/admin/analytics/` | Site administration | Partial | `analytics.spec.ts` — bounded query controls, insight layout, investigation and method drawer | `src/app/admin/analytics/page.tsx` |
| `/admin/attention/` | Site administration | Pending | — | `src/app/admin/attention/page.tsx` |
| `/admin/bookings/` | Site administration | Pending | — | `src/app/admin/bookings/page.tsx` |
| `/admin/bookings/:bookingId/` | Site administration | Pending | — | `src/app/admin/bookings/[bookingId]/page.tsx` |
| `/admin/charges/` | Site administration | Pending | — | `src/app/admin/charges/page.tsx` |
| `/admin/charges/assignments/:id/` | Site administration | Pending | — | `src/app/admin/charges/assignments/[id]/page.tsx` |
| `/admin/charges/definitions/:id/` | Site administration | Partial | `core-workflows.spec.ts` — billing summary, assignment search and status filtering | `src/app/admin/charges/definitions/[id]/page.tsx` |
| `/admin/charges/definitions/:id/assign/` | Site administration | Pending | — | `src/app/admin/charges/definitions/[id]/assign/page.tsx` |
| `/admin/charges/new/` | Site administration | Pending | — | `src/app/admin/charges/new/page.tsx` |
| `/admin/charges/schedules/` | Site administration | Pending | — | `src/app/admin/charges/schedules/page.tsx` |
| `/admin/checkpoints/:gateId/events/:eventId/` | Site administration | Pending | — | `src/app/admin/checkpoints/[gateId]/events/[eventId]/page.tsx` |
| `/admin/commercial/` | Site administration | Pending | — | `src/app/admin/commercial/page.tsx` |
| `/admin/commercial/access/` | Site administration | Pending | — | `src/app/admin/commercial/access/page.tsx` |
| `/admin/commercial/charges/` | Site administration | Pending | — | `src/app/admin/commercial/charges/page.tsx` |
| `/admin/commercial/finance/` | Site administration | Pending | — | `src/app/admin/commercial/finance/page.tsx` |
| `/admin/commercial/inventory/` | Site administration | Pending | — | `src/app/admin/commercial/inventory/page.tsx` |
| `/admin/commercial/maintenance/` | Site administration | Pending | — | `src/app/admin/commercial/maintenance/page.tsx` |
| `/admin/commercial/tenants/` | Site administration | Pending | — | `src/app/admin/commercial/tenants/page.tsx` |
| `/admin/commercial/visitors/` | Site administration | Pending | — | `src/app/admin/commercial/visitors/page.tsx` |
| `/admin/contractors/` | Site administration | Pending | — | `src/app/admin/contractors/page.tsx` |
| `/admin/documents/` | Site administration | Pending | — | `src/app/admin/documents/page.tsx` |
| `/admin/employees/` | Site administration | Partial | `site-employees.spec.ts` — workforce overview, paginated employee register, employee-audience role picker, security employee creation and CSV import queue/result/history flow | `src/app/admin/employees/page.tsx` |
| `/admin/employees/:employeeId/` | Site administration | Partial | `site-employees.spec.ts` — employee action hub, profile and permissions, activity timeline and onboarding resend | `src/app/admin/employees/[employeeId]/page.tsx` |
| `/admin/forums/` | Site administration | Pending | — | `src/app/admin/forums/page.tsx` |
| `/admin/forums/category/:categoryId/` | Site administration | Pending | — | `src/app/admin/forums/category/[categoryId]/page.tsx` |
| `/admin/forums/topic/:topicId/` | Site administration | Pending | — | `src/app/admin/forums/topic/[topicId]/page.tsx` |
| `/admin/gates/` | Site administration | Partial | `site-employees.spec.ts` — assign an active security employee to a checkpoint; `core-workflows.spec.ts` — gate creation | `src/app/admin/gates/page.tsx` |
| `/admin/gates/simulator/` | Site administration | Pending | — | `src/app/admin/gates/simulator/page.tsx` |
| `/admin/hospitality/` | Site administration | Pending | — | `src/app/admin/hospitality/page.tsx` |
| `/admin/hospitality/billing/` | Site administration | Pending | — | `src/app/admin/hospitality/billing/page.tsx` |
| `/admin/hospitality/billing/:stayId/` | Site administration | Pending | — | `src/app/admin/hospitality/billing/[stayId]/page.tsx` |
| `/admin/hospitality/calendar/` | Site administration | Pending | — | `src/app/admin/hospitality/calendar/page.tsx` |
| `/admin/hospitality/guests/` | Site administration | Pending | — | `src/app/admin/hospitality/guests/page.tsx` |
| `/admin/hospitality/guests/:guestId/` | Site administration | Pending | — | `src/app/admin/hospitality/guests/[guestId]/page.tsx` |
| `/admin/hospitality/housekeeping/` | Site administration | Pending | — | `src/app/admin/hospitality/housekeeping/page.tsx` |
| `/admin/hospitality/maintenance/` | Site administration | Pending | — | `src/app/admin/hospitality/maintenance/page.tsx` |
| `/admin/hospitality/room-categories/` | Site administration | Pending | — | `src/app/admin/hospitality/room-categories/page.tsx` |
| `/admin/hospitality/rooms/` | Site administration | Pending | — | `src/app/admin/hospitality/rooms/page.tsx` |
| `/admin/hospitality/service-requests/` | Site administration | Pending | — | `src/app/admin/hospitality/service-requests/page.tsx` |
| `/admin/hospitality/visitors/` | Site administration | Pending | — | `src/app/admin/hospitality/visitors/page.tsx` |
| `/admin/integrations/` | Site administration | Pending | — | `src/app/admin/integrations/page.tsx` |
| `/admin/integrations/:id/` | Site administration | Pending | — | `src/app/admin/integrations/[id]/page.tsx` |
| `/admin/invitations/` | Site administration | Pending | — | `src/app/admin/invitations/page.tsx` |
| `/admin/invitations/:id/` | Site administration | Pending | — | `src/app/admin/invitations/[id]/page.tsx` |
| `/admin/leases/` | Site administration | Pending | — | `src/app/admin/leases/page.tsx` |
| `/admin/managers/` | Site administration | Pending | — | `src/app/admin/managers/page.tsx` |
| `/admin/mixed-use/` | Site administration | Pending | — | `src/app/admin/mixed-use/page.tsx` |
| `/admin/mixed-use/expenses/` | Site administration | Pending | — | `src/app/admin/mixed-use/expenses/page.tsx` |
| `/admin/mixed-use/facilities/` | Site administration | Pending | — | `src/app/admin/mixed-use/facilities/page.tsx` |
| `/admin/mixed-use/maintenance/` | Site administration | Pending | — | `src/app/admin/mixed-use/maintenance/page.tsx` |
| `/admin/mixed-use/visitors/` | Site administration | Pending | — | `src/app/admin/mixed-use/visitors/page.tsx` |
| `/admin/organization/` | Site administration | Pending | — | `src/app/admin/organization/page.tsx` |
| `/admin/passages/` | Site administration | Pending | — | `src/app/admin/passages/page.tsx` |
| `/admin/passages/:eventId/` | Site administration | Pending | — | `src/app/admin/passages/[eventId]/page.tsx` |
| `/admin/people/` | Site administration | Pending | — | `src/app/admin/people/page.tsx` |
| `/admin/place-groups/` | Site administration | Pending | — | `src/app/admin/place-groups/page.tsx` |
| `/admin/places/` | Site administration | Partial | `collections.spec.ts` — register, Site context, facets, search, pagination, first Place modal, empty-state reset, retryable failed refresh | `src/app/admin/places/page.tsx` |
| `/admin/places/:id/` | Site administration | Partial | `core-workflows.spec.ts` — detail navigation and Party assignment modal | `src/app/admin/places/[id]/page.tsx` |
| `/admin/plugins/` | Site administration | Pending | — | `src/app/admin/plugins/page.tsx` |
| `/admin/reservations/` | Site administration | Pending | — | `src/app/admin/reservations/page.tsx` |
| `/admin/reservations/:bookingId/` | Site administration | Pending | — | `src/app/admin/reservations/[bookingId]/page.tsx` |
| `/admin/residential/` | Site administration | Partial | `residential-overview.spec.ts` — synthetic empty household state and desktop/mobile layout | `src/app/admin/residential/page.tsx` |
| `/admin/residential/announcements/` | Site administration | Pending | — | `src/app/admin/residential/announcements/page.tsx` |
| `/admin/residential/arrears/` | Site administration | Pending | — | `src/app/admin/residential/arrears/page.tsx` |
| `/admin/residential/finance/` | Site administration | Pending | — | `src/app/admin/residential/finance/page.tsx` |
| `/admin/residential/leases/` | Site administration | Pending | — | `src/app/admin/residential/leases/page.tsx` |
| `/admin/residential/maintenance/` | Site administration | Pending | — | `src/app/admin/residential/maintenance/page.tsx` |
| `/admin/residential/occupancies/` | Site administration | Pending | — | `src/app/admin/residential/occupancies/page.tsx` |
| `/admin/residential/occupancies/:id/` | Site administration | Pending | — | `src/app/admin/residential/occupancies/[id]/page.tsx` |
| `/admin/residential/units/` | Site administration | Pending | — | `src/app/admin/residential/units/page.tsx` |
| `/admin/residential/visitors/` | Site administration | Pending | — | `src/app/admin/residential/visitors/page.tsx` |
| `/admin/settings/` | Site administration | Pending | — | `src/app/admin/settings/page.tsx` |
| `/admin/site/configuration/` | Site administration | Partial | `site-configuration.spec.ts` — top tabs, credential formats, notification save and mobile viewport | `src/app/admin/site/configuration/page.tsx` |
| `/admin/transactions/` | Site administration | Partial | `transaction-currency.spec.ts` — currency formatting across the transaction register and detail | `src/app/admin/transactions/page.tsx` |
| `/admin/transactions/:transactionId/` | Site administration | Partial | `transaction-currency.spec.ts` — currency formatting across the transaction register and detail | `src/app/admin/transactions/[transactionId]/page.tsx` |
| `/auth/forgot-password/` | Identity / onboarding | Pending | — | `src/app/auth/forgot-password/page.tsx` |
| `/auth/login/` | Identity / onboarding | Pending | — | `src/app/auth/login/page.tsx` |
| `/auth/onboarding/` | Identity / onboarding | Pending | — | `src/app/auth/onboarding/page.tsx` |
| `/auth/register/` | Identity / onboarding | Partial | `onboarding.spec.ts` — registration validation and first-run journey | `src/app/auth/register/page.tsx` |
| `/auth/reset-password/` | Identity / onboarding | Pending | — | `src/app/auth/reset-password/page.tsx` |
| `/auth/social/:provider/callback/` | Identity / onboarding | Pending | — | `src/app/auth/social/[provider]/callback/page.tsx` |
| `/auth/verify-email-redirect/` | Identity / onboarding | Pending | — | `src/app/auth/verify-email-redirect/page.tsx` |
| `/auth/verify-email/` | Identity / onboarding | Pending | — | `src/app/auth/verify-email/page.tsx` |
| `/book/:siteSlug/` | Public / shared | Pending | — | `src/app/book/[siteSlug]/page.tsx` |
| `/community/:siteId/` | Public / shared | Pending | — | `src/app/community/[siteId]/page.tsx` |
| `/community/:siteId/topic/:topicId/` | Public / shared | Pending | — | `src/app/community/[siteId]/topic/[topicId]/page.tsx` |
| `/contact/` | Public / shared | Pending | — | `src/app/contact/page.tsx` |
| `/contractor/documents/` | Contractor | Pending | — | `src/app/contractor/documents/page.tsx` |
| `/design-system/` | Public / shared | Pending | — | `src/app/design-system/page.tsx` |
| `/features/` | Public / shared | Pending | — | `src/app/features/page.tsx` |
| `/features/:slug/` | Public / shared | Pending | — | `src/app/features/[slug]/page.tsx` |
| `/gate/pass/` | Public / shared | Pending | — | `src/app/gate/pass/page.tsx` |
| `/landing/` | Public / shared | Pending | — | `src/app/landing/page.tsx` |
| `/lobby/` | Public / shared | Pending | — | `src/app/lobby/page.tsx` |
| `/notifications/` | Public / shared | Pending | — | `src/app/notifications/page.tsx` |
| `/notifications/preferences/` | Public / shared | Pending | — | `src/app/notifications/preferences/page.tsx` |
| `/organization/` | Organization management | Pending | — | `src/app/organization/page.tsx` |
| `/organization/administrators/` | Organization management | Pending | — | `src/app/organization/administrators/page.tsx` |
| `/organization/integrations/` | Organization management | Pending | — | `src/app/organization/integrations/page.tsx` |
| `/organization/integrations/:id/` | Organization management | Pending | — | `src/app/organization/integrations/[id]/page.tsx` |
| `/organization/knowledge/` | Organization management | Partial | `knowledge-documents.spec.ts` — tagged upload and queued processing state | `src/app/organization/knowledge/page.tsx` |
| `/organization/managers/` | Organization management | Pending | — | `src/app/organization/managers/page.tsx` |
| `/organization/plugins/` | Organization management | Pending | — | `src/app/organization/plugins/page.tsx` |
| `/organization/policies/` | Organization management | Pending | — | `src/app/organization/policies/page.tsx` |
| `/organization/settings/` | Organization management | Pending | — | `src/app/organization/settings/page.tsx` |
| `/organization/settings/:section/` | Organization management | Pending | — | `src/app/organization/settings/[section]/page.tsx` |
| `/organization/sites/` | Organization management | Partial | `organization-quick-create.spec.ts` — Site drawer entry and loaded fields; `sites-directory.spec.ts` — search and status filters narrow the register | `src/app/organization/sites/page.tsx` |
| `/organization/sites/:id/` | Organization management | Pending | — | `src/app/organization/sites/[id]/page.tsx` |
| `/organization/sites/:id/edit/` | Organization management | Pending | — | `src/app/organization/sites/[id]/edit/page.tsx` |
| `/organization/sites/:id/move/` | Organization management | Pending | — | `src/app/organization/sites/[id]/move/page.tsx` |
| `/organization/sites/new/` | Organization management | Pending | — | `src/app/organization/sites/new/page.tsx` |
| `/organizations/` | Identity / onboarding | Partial | `onboarding.spec.ts` — organization creation journey after registration/login | `src/app/organizations/page.tsx` |
| `/organizations/create/` | Identity / onboarding | Partial | `onboarding.spec.ts` — organization details and plan transition | `src/app/organizations/create/page.tsx` |
| `/payment/callback/` | Public / shared | Pending | — | `src/app/payment/callback/page.tsx` |
| `/payment/success/` | Public / shared | Pending | — | `src/app/payment/success/page.tsx` |
| `/plans/` | Public / shared | Partial | `onboarding.spec.ts` — plan selection and activation | `src/app/plans/page.tsx` |
| `/platform/:slug/` | Platform | Pending | — | `src/app/platform/[slug]/page.tsx` |
| `/plugins/*slug?/` | Plugin | Partial | `plugin-route.spec.ts` — installed Camera and Electricity pages; Work Management register, detail, task workflow and declared summary widget | `src/app/plugins/[[...slug]]/page.tsx` |
| `/pricing/` | Public / shared | Pending | — | `src/app/pricing/page.tsx` |
| `/privacy/` | Public / shared | Pending | — | `src/app/privacy/page.tsx` |
| `/product/` | Public / shared | Pending | — | `src/app/product/page.tsx` |
| `/profile/` | Public / shared | Pending | — | `src/app/profile/page.tsx` |
| `/resident/onboarding/` | Public / shared | Pending | — | `src/app/resident/onboarding/page.tsx` |
| `/resources/` | Public / shared | Pending | — | `src/app/resources/page.tsx` |
| `/resources/guides/:slug/` | Public / shared | Pending | — | `src/app/resources/guides/[slug]/page.tsx` |
| `/setup/first-site/` | Public / shared | Partial | `onboarding.spec.ts` — first Site setup, reload and completed-setup recovery | `src/app/setup/first-site/page.tsx` |
| `/solutions/:slug/` | Public / shared | Pending | — | `src/app/solutions/[slug]/page.tsx` |
| `/staff/:siteId/` | Site workforce | Partial | `site-employees.spec.ts` — assigned maintenance work, status transition, employee checkpoint console and role-specific staff dashboards for security, maintenance, cleaning and generic access | `src/app/staff/[siteId]/page.tsx` |
| `/staff/:siteId/settings/` | Site workforce | Partial | `site-employees.spec.ts` — staff settings and self-service checkpoint badge view | `src/app/staff/[siteId]/settings/page.tsx` |
| `/terms/` | Public / shared | Pending | — | `src/app/terms/page.tsx` |
| `/use-cases/` | Public / shared | Pending | — | `src/app/use-cases/page.tsx` |
| `/workspace/:placeId/` | Party / Place | Pending | — | `src/app/workspace/[placeId]/page.tsx` |
| `/workspace/:placeId/:section/` | Party / Place | Partial | `ai-assistant-panel.spec.ts` — Party workspace assistant entry and Place-scoped chat, desktop and mobile | `src/app/workspace/[placeId]/[section]/page.tsx` |
| `/workspace/:placeId/forums/` | Party / Place | Pending | — | `src/app/workspace/[placeId]/forums/page.tsx` |
| `/workspace/:placeId/forums/topic/:topicId/` | Party / Place | Pending | — | `src/app/workspace/[placeId]/forums/topic/[topicId]/page.tsx` |
| `/workspace/:placeId/movements/:visitorKey/` | Party / Place | Pending | — | `src/app/workspace/[placeId]/movements/[visitorKey]/page.tsx` |
| `/workspace/:placeId/wallet/` | Party / Place | Pending | — | `src/app/workspace/[placeId]/wallet/page.tsx` |
