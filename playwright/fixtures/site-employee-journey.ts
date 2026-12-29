import type { BrowserContext, Page } from "@playwright/test";

import { vmsConfig } from "../configs/vms.config";
import {
  installCanonicalApi,
  seedSession,
  type FixtureOptions,
} from "./canonical-api";

type Json = Record<string, unknown>;

const SITE_ID = "site-harbour";
const SITE_NAME = "Harbour Residences";
const PLACE_ID = "place-harbour-2b";
const PLACE_NAME = "Flat 2B";
const GATE_ID = "gate-main";
const GATE_NAME = "Main Gate";
const EMPLOYEE_ID = "employee-field-ops";
const EMPLOYEE_NUMBER = "STAFF-042";
const EMPLOYEE_USER_ID = "user-nia-field";
const EMPLOYEE_NAME = "Nia Field";
const EMPLOYEE_EMAIL = "nia.field@example.test";

export interface SiteEmployeeJourneyOptions {
  generic?: boolean;
}

function makeSite() {
  return {
    id: SITE_ID,
    organization_id: "org-harbour",
    parent_site_id: null,
    name: SITE_NAME,
    slug: "harbour-residences",
    use_case: "residential",
    description: "Residential operations",
    address: "19 Marina Road, Lagos",
    timezone: "Africa/Lagos",
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

function makePlace() {
  return {
    id: PLACE_ID,
    site_id: SITE_ID,
    site_name: SITE_NAME,
    parent_id: "place-harbour-building",
    name: PLACE_NAME,
    slug: "flat-2b",
    kind: "unit",
    building_type: "residential",
    use_case: "residential",
    effective_use_case: "residential",
    description: "Two-bedroom residence",
    address: "19 Marina Road, Lagos",
    is_active: true,
    updated_at: "2026-11-08T04:20:00Z",
    ancestors: [],
    children: [],
  };
}

function makeGate() {
  return {
    id: GATE_ID,
    name: GATE_NAME,
    slug: "main-gate",
    site_id: SITE_ID,
    is_default: true,
    admin_ids: [],
    dependency_id: null,
    created_at: "2026-11-01T08:00:00Z",
    updated_at: "2026-11-08T07:00:00Z",
    gate_admins: [],
    dependencies: [],
  };
}

function makeUser() {
  return {
    id: EMPLOYEE_USER_ID,
    first_name: "Nia",
    last_name: "Field",
    name: EMPLOYEE_NAME,
    email: EMPLOYEE_EMAIL,
    phone: "+2348010000042",
    address: null,
    location: null,
    is_active: true,
    email_verified_at: "2026-01-01T00:00:00Z",
    avatar_url: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

function makeSecurityRole() {
  return {
    id: "role-field-security",
    name: "Security officer",
    code: "security_officer",
    description: "Checks visitors and records checkpoint passages",
    audience: "employee",
    domain: "security",
    maintenance_categories: [] as string[],
    permissions: [
      "visitors.list",
      "visitors.show",
      "visit_authorizations.list",
      "visit_authorizations.show",
      "checkpoint_events.list",
      "checkpoint_events.show",
      "checkpoint_events.record",
    ],
    permissions_parsed: [
      "visitors.list",
      "visitors.show",
      "visit_authorizations.list",
      "visit_authorizations.show",
      "checkpoint_events.list",
      "checkpoint_events.show",
      "checkpoint_events.record",
    ],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

function makeMaintenanceRole() {
  return {
    id: "role-field-maintenance",
    name: "Maintenance technician",
    code: "maintenance_technician",
    description: "Handles maintenance work orders",
    audience: "employee",
    domain: "maintenance",
    maintenance_categories: ["electrical", "plumbing", "hvac"],
    permissions: [
      "maintenance_work.list",
      "maintenance_work.show",
      "maintenance_work.update",
      "maintenance_work.resolve",
    ],
    permissions_parsed: [
      "maintenance_work.list",
      "maintenance_work.show",
      "maintenance_work.update",
      "maintenance_work.resolve",
    ],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

function makeGenericRole() {
  return {
    id: "role-field-operations",
    name: "Operations associate",
    code: "operations_associate",
    description: "Reviews site records without dedicated work areas",
    audience: "employee",
    domain: "operations",
    maintenance_categories: [] as string[],
    permissions: ["profile.show", "visitors.list"],
    permissions_parsed: ["profile.show", "visitors.list"],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

function makeEmployee(generic = false) {
  const roles = generic
    ? [makeGenericRole()]
    : [makeSecurityRole(), makeMaintenanceRole()];
  const effective_permissions = roles.flatMap((role) => role.permissions);
  const maintenance_categories = roles.flatMap(
    (role) => role.maintenance_categories,
  );
  return {
    id: EMPLOYEE_ID,
    organization_id: "org-harbour",
    site_id: SITE_ID,
    employee_number: EMPLOYEE_NUMBER,
    status: "active",
    started_at: "2026-01-01T00:00:00Z",
    ended_at: null,
    roles,
    effective_permissions,
    maintenance_categories,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    user: makeUser(),
  };
}

function makeMaintenanceRequest(employee: Json) {
  return {
    id: "maintenance-field-1",
    site_id: SITE_ID,
    place: { id: PLACE_ID, name: PLACE_NAME },
    domain: "residential",
    request_type: "request",
    category: "electrical",
    title: "Broken corridor light",
    description: "Replace the ballast in the second-floor corridor light.",
    priority: "high",
    status: "assigned",
    assigned_to_employee: {
      id: employee.id,
      user_id: EMPLOYEE_USER_ID,
      display_name: EMPLOYEE_NAME,
      email: EMPLOYEE_EMAIL,
      avatar_url: null,
      employee_number: EMPLOYEE_NUMBER,
    },
    reported_by: null,
    created_by_site_admin: null,
    contractor: null,
    approval_status: "not_required",
    scheduled_for: null,
    due_at: null,
    resolved_at: null,
    closed_at: null,
    resolution_notes: null,
    cost_estimate: null,
    actual_cost: null,
    currency: "NGN",
    requires_access_authorization: false,
    affects_room_availability: false,
    expense_allocation_required: false,
    created_at: "2026-12-27T09:00:00Z",
    updated_at: "2026-12-27T09:00:00Z",
    attachment_count: 0,
    attachment_thumbnail: null,
    activities: [],
  };
}

function makePassages(): Json[] {
  return [
    {
      id: "staff-passage-1",
      organization_id: "org-harbour",
      visit_authorization_id: "invitation-1",
      visit_session_id: "session-1",
      visit_guest_id: "guest-1",
      party_id: null,
      subject_site_employee_id: null,
      person_name: "Daniel Visitor",
      subject_type: "visitor",
      gate_id: GATE_ID,
      gate_name: GATE_NAME,
      next_gate_id: null,
      next_gate_name: null,
      place_id: PLACE_ID,
      place_name: PLACE_NAME,
      lane_id: null,
      direction: "entry",
      outcome: "allowed",
      reason_code: "authorization_valid",
      credential_type: "invitation_code",
      credential_reference: "INV-2048-001",
      state_before: "not_checked_in",
      state_after: "checked_in",
      policy_version: 1,
      operator_site_employee_id: EMPLOYEE_ID,
      operator_name: EMPLOYEE_NAME,
      device_id: null,
      manual_override: false,
      override_reason: null,
      idempotency_key: "seed-passage-1",
      occurred_at: "2026-12-28T11:30:00Z",
      created_at: "2026-12-28T11:30:00Z",
      replayed: false,
    },
    {
      id: "staff-passage-2",
      organization_id: "org-harbour",
      visit_authorization_id: null,
      visit_session_id: null,
      visit_guest_id: null,
      party_id: null,
      subject_site_employee_id: EMPLOYEE_ID,
      person_name: EMPLOYEE_NAME,
      subject_type: "site_employee",
      gate_id: GATE_ID,
      gate_name: GATE_NAME,
      next_gate_id: null,
      next_gate_name: null,
      place_id: PLACE_ID,
      place_name: PLACE_NAME,
      lane_id: null,
      direction: "exit",
      outcome: "allowed",
      reason_code: "badge_valid",
      credential_type: "badge_qr",
      credential_reference: "badge_qr",
      state_before: "checked_in",
      state_after: "checked_out",
      policy_version: 1,
      operator_site_employee_id: EMPLOYEE_ID,
      operator_name: EMPLOYEE_NAME,
      device_id: null,
      manual_override: false,
      override_reason: null,
      idempotency_key: "seed-passage-2",
      occurred_at: "2026-12-28T16:45:00Z",
      created_at: "2026-12-28T16:45:00Z",
      replayed: false,
    },
  ];
}

export function createSiteEmployeeJourney(options: SiteEmployeeJourneyOptions = {}) {
  const generic = Boolean(options.generic);
  const site = makeSite();
  const place = makePlace();
  const gate = makeGate();
  const employee = makeEmployee(generic);
  const maintenanceRequest = makeMaintenanceRequest(employee as Json);
  const fixtureOptions: FixtureOptions = {
    role: "employee",
    useCase: "residential",
    sessionUser: employee.user,
    sites: [site],
    places: [place],
    gates: [gate],
    employees: [employee],
    maintenanceRequests: generic ? [] : [maintenanceRequest],
    staffPassages: makePassages(),
    staffMovementLogScope: "assigned_gate",
    selectedSite: { id: SITE_ID, name: SITE_NAME },
  };
  return {
    data: {
      site,
      place,
      gate,
      employee,
      maintenanceRequest,
      tenantPath: `/staff/${SITE_ID}?site_id=${SITE_ID}`,
    },
    options: fixtureOptions,
  };
}

export async function setupSiteEmployeeJourney(
  context: BrowserContext,
  page: Page,
  options: SiteEmployeeJourneyOptions = {},
) {
  const journey = createSiteEmployeeJourney(options);
  const api = await installCanonicalApi(page, journey.options);
  await context.addInitScript(() => {
    try {
      Object.defineProperty(navigator, "onLine", {
        configurable: true,
        get: () => true,
      });
    } catch {
      // The browser may already expose a non-configurable getter.
    }
  });
  const tenant = await seedSession(context, journey.options);
  return { ...journey, api, tenant };
}
