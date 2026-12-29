import type { BrowserContext, Page, Route } from "@playwright/test";

import { vmsConfig } from "../configs/vms.config";
import {
  installCanonicalApi,
  seedSession,
  type FixtureOptions,
} from "./canonical-api";

type Json = Record<string, unknown>;

const ORGANIZATION_SLUG = vmsConfig.organizationSlug;
const ORGANIZATION_ID = `org-${ORGANIZATION_SLUG}`;
const SITE_ID = "site-harbour";
const SITE_NAME = "Harbour Residences";
const BUILDING_ID = "place-harbour-building";
const PLACE_ID = "place-harbour-2b";
const PLACE_NAME = "Flat 2B";
const ADDRESS = "19 Marina Road, Lagos";
const SITE_TIMEZONE = "Africa/Lagos";
const GATE_ID = "gate-main";
const GATE_NAME = "Main Gate";
const ADMIN_USER_ID = "user-e2e";
const ADMIN_NAME = "Ada Okafor";
const PARTY_ID = "party-ada-okafor";
const PARTY_NAME = "Ada Okafor";
const NOW = "2026-12-29T09:00:00Z";

function record(value: unknown): Json {
  return value && typeof value === "object" ? (value as Json) : {};
}

function paginated(items: Json[], page = 1, pageSize = 25) {
  const total = items.length;
  const totalPages = total ? Math.ceil(total / pageSize) : 0;
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page,
    page_size: pageSize,
    total,
    total_pages: totalPages,
    has_next: start + pageSize < total,
    has_previous: page > 1,
  };
}

async function fulfill(route: Route, data: unknown, status = 200) {
  const origin = route.request().headers().origin;
  await route.fulfill({
    status,
    contentType: "application/json",
    headers: {
      ...(origin ? { "access-control-allow-origin": origin } : {}),
      "access-control-allow-credentials": "true",
    },
    body: JSON.stringify({ success: true, data }),
  });
}

async function fulfillRaw(route: Route, data: unknown, status = 200) {
  const origin = route.request().headers().origin;
  await route.fulfill({
    status,
    contentType: "application/json",
    headers: {
      ...(origin ? { "access-control-allow-origin": origin } : {}),
      "access-control-allow-credentials": "true",
    },
    body: JSON.stringify(data),
  });
}

function makeSite() {
  return {
    id: SITE_ID,
    organization_id: ORGANIZATION_ID,
    parent_site_id: null,
    name: SITE_NAME,
    slug: "harbour-residences",
    use_case: "residential",
    description: "Residential operations on Marina Road.",
    address: ADDRESS,
    timezone: SITE_TIMEZONE,
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

function makePlace(
  id: string,
  name: string,
  kind: string,
  parentId: string | null,
  slug: string,
) {
  return {
    id,
    site_id: SITE_ID,
    site_name: SITE_NAME,
    parent_id: parentId,
    name,
    slug,
    kind,
    building_type: kind === "building" ? "residential" : null,
    use_case: "residential",
    effective_use_case: "residential",
    description: kind === "building" ? "Main residential building" : "Two-bedroom residence",
    address: ADDRESS,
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
    admin_ids: ["admin-e2e"],
    dependency_id: null,
    created_at: "2026-11-01T08:00:00Z",
    updated_at: "2026-11-08T07:07:00Z",
    gate_admins: [],
    dependencies: [],
  };
}

function makeParty(id = PARTY_ID, name = PARTY_NAME, email = "ada.okafor@example.test") {
  return {
    id,
    kind: "person",
    display_name: name,
    email,
    avatar_url: null,
    is_active: true,
    organization_id: ORGANIZATION_ID,
  };
}

function makeInvitation() {
  return {
    id: "invitation-visit",
    site_id: SITE_ID,
    host_party_id: PARTY_ID,
    destination_place_id: PLACE_ID,
    code: "VIS-3001",
    qr_code_url: null,
    status: "ready",
    display_status: "ready",
    valid_from: "2026-12-29T08:00:00Z",
    valid_to: "2026-12-30T18:00:00Z",
    uses_count: 0,
    max_uses: 2,
    purpose: "Family visit",
    additional_information: null,
    decline_reason: null,
    requested_at: "2026-12-28T12:00:00Z",
    decided_at: null,
    host_party: makeParty(),
    destination_place: {
      id: PLACE_ID,
      name: PLACE_NAME,
      kind: "unit",
      address: ADDRESS,
    },
    guests: [
      {
        id: "guest-maya",
        display_name_snapshot: "Maya Okafor",
        email_snapshot: "maya.okafor@example.test",
        phone_snapshot: "+2348010000111",
        suffix: "A",
        state: "checked_out",
      },
    ],
  };
}

function makeChargeDefinition() {
  return {
    id: "charge-service-fee",
    site_id: SITE_ID,
    name: "Quarterly service charge",
    description: "Shared facility upkeep",
    amount: "60000.00",
    currency: "NGN",
    recurrence: "quarterly",
    start_date: "2026-01-01T00:00:00Z",
    end_date: "2026-12-31T00:00:00Z",
    is_active: true,
    is_flexible: false,
    created_by_site_admin_id: "admin-e2e",
    created_at: "2026-01-02T00:00:00Z",
    updated_at: "2026-01-02T00:00:00Z",
  };
}

function makeAssignment(definition: Json) {
  return {
    id: "assignment-flat-2b",
    charge_definition_id: definition.id,
    charge_definition: definition,
    target_site_id: SITE_ID,
    target_place: { id: PLACE_ID, name: PLACE_NAME },
    target_place_group_id: null,
    target_place_group_name: null,
    current_responsibility: {
      id: "responsibility-ada",
      created_by_site_admin_id: "admin-e2e",
      responsible_party: {
        id: PARTY_ID,
        kind: "person",
        display_name: PARTY_NAME,
        email: "ada.okafor@example.test",
      },
    },
    outstanding_amount: "30000.00",
    acknowledged_cadence: null,
    schedule_count: 1,
    open_schedule_count: 1,
    next_due_date: "2026-12-31",
    status: "active",
    effective_from: "2026-01-01T00:00:00Z",
    created_by_site_admin_id: "admin-e2e",
  };
}

function makeSchedule(
  definition: Json,
  assignment: Json,
  overrides: Json = {},
) {
  return {
    id: "schedule-q4",
    charge_assignment_id: assignment.id,
    due_date: "2026-12-31",
    amount: "60000.00",
    amount_paid: "30000.00",
    waived_amount: "0.00",
    balance: "30000.00",
    currency: "NGN",
    status: "scheduled",
    charge_definition: definition,
    target_place: assignment.target_place,
    current_responsibility: assignment.current_responsibility,
    adjustments: [],
    ...overrides,
  };
}

function makeFolder() {
  return {
    id: "folder-lease",
    site_id: SITE_ID,
    parent_folder_id: null,
    name: "Leases",
    document_count: 1,
    created_at: "2026-02-01T00:00:00Z",
    updated_at: "2026-02-01T00:00:00Z",
  };
}

function makeDocument() {
  return {
    id: "document-handbook",
    site_id: SITE_ID,
    place_id: null,
    folder_id: "folder-lease",
    file_id: "file-handbook",
    template_document_id: null,
    title: "Resident handbook",
    description: "Site rules and escalation contacts",
    category: "policy",
    is_template: false,
    requires_acknowledgement: true,
    expires_on: null,
    original_name: "resident-handbook.pdf",
    mime_type: "application/pdf",
    size_bytes: 184320,
    url: "/files/file-handbook",
    created_at: "2026-02-02T00:00:00Z",
    updated_at: "2026-02-02T00:00:00Z",
    acknowledged: null,
    acknowledged_at: null,
    acknowledgement_count: 1,
    linked_record_count: 0,
  };
}

function makeAccessEvent() {
  return {
    id: "access-event-7",
    organization_id: ORGANIZATION_ID,
    visit_authorization_id: "invitation-visit",
    visit_session_id: "session-maya-1",
    visit_guest_id: "guest-maya",
    party_id: null,
    subject_site_employee_id: null,
    person_name: "Maya Okafor",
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
    credential_reference: "VIS-3001-A",
    state_before: "not_checked_in",
    state_after: "checked_in",
    policy_version: 1,
    operator_site_employee_id: "employee-e2e",
    operator_name: "Gate Guard",
    device_id: null,
    manual_override: false,
    override_reason: null,
    idempotency_key: "seed-visit-entry",
    occurred_at: "2026-12-28T10:15:00Z",
    created_at: "2026-12-28T10:15:00Z",
    replayed: false,
  };
}

function makeIntegration() {
  return {
    id: "integration-paystack",
    name: "paystack",
    provider: "payment",
    description: "Collect charge payments",
    logo_url: null,
    capabilities: ["process_payment", "webhook"],
    enabled: true,
    configured: true,
    configured_credentials: ["secret_key"],
    credential_values: { public_key: "pk_test_harbour" },
    payment_endpoints: { callback_url: null, webhook_url: null },
    is_running: true,
    last_synced_at: "2026-12-29T08:00:00Z",
    version: "1.0",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-12-20T09:00:00Z",
    config: {
      name: "Paystack",
      description: "Collect charge payments",
      logo_url: null,
      website_url: "https://paystack.com",
      docs_url: "https://paystack.com/docs",
      type: "payment",
      capabilities: ["process_payment", "webhook"],
      credentials: {
        public_key: {
          type: "string",
          description: "Public key used by the payment widget.",
          required: true,
        },
        secret_key: {
          type: "password",
          description: "Secret key used to charge cards.",
          required: true,
        },
      },
    },
  };
}

function makePlan() {
  return {
    id: "plan-pro",
    name: "Pro Plan",
    slug: "pro",
    description: "Residential operations for growing communities",
    price_monthly: 50000,
    price_yearly: 500000,
    currency: "NGN",
    features: {
      max_admins: 5,
      max_residents: 500,
      max_gates: 10,
      priority_support: true,
    },
    trial_days: 14,
    is_active: true,
    sort_order: 1,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

function makeSubscription() {
  return {
    id: "subscription-e2e",
    organization_id: ORGANIZATION_ID,
    plan_id: "plan-pro",
    status: "active",
    billing_cycle: "monthly",
    current_period_start: "2026-12-01T00:00:00Z",
    current_period_end: "2027-01-01T00:00:00Z",
    cancel_at_period_end: false,
    trial_ends_at: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    plan: makePlan(),
    usage: { max_admins: 2, max_residents: 120, max_gates: 3 },
  };
}

function makeTheme() {
  return {
    id: "theme-harbour",
    name: "Harbour Classic",
    primary_color: "#213928",
    secondary_color: "#64748b",
    logo_url: null,
    dark_logo_url: null,
    favicon_url: null,
    custom_css: null,
    custom_js: null,
    active: true,
    created_at: "2026-01-10T00:00:00Z",
    updated_at: "2026-01-10T00:00:00Z",
  };
}

function makeGateway() {
  return {
    name: "Paystack",
    description: "Card and bank payments",
    api_key: "pk_test_harbour",
    secret_key: "sk_test_harbour",
    secret_hash: null,
    contract_code: null,
    client_id: null,
    client_secret: null,
    public_key: null,
    base_url: null,
    redirect_url: null,
    sandbox_mode: true,
    active: true,
  };
}

function buildJourneyData() {
  const site = makeSite();
  const building = makePlace(BUILDING_ID, "Harbour Building", "building", null, "harbour-building");
  const unit = makePlace(PLACE_ID, PLACE_NAME, "unit", BUILDING_ID, "flat-2b");
  const gate = makeGate();
  const definition = makeChargeDefinition();
  const assignment = makeAssignment(definition);
  const schedule = makeSchedule(definition, assignment);
  const invitation = makeInvitation();
  const accessEvent = makeAccessEvent();
  const integration = makeIntegration();
  const subscription = makeSubscription();
  const theme = makeTheme();
  const gateway = makeGateway();
  const folder = makeFolder();
  const document = makeDocument();

  const options: FixtureOptions = {
    role: "admin",
    useCase: "residential",
    sites: [site],
    places: [building, unit],
    gates: [gate],
    invitations: [invitation],
    charges: [definition],
    assignments: [assignment],
    selectedSite: { id: SITE_ID, name: SITE_NAME },
  };

  return {
    site,
    building,
    unit,
    gate,
    definition,
    assignment,
    schedule,
    invitation,
    accessEvent,
    integration,
    subscription,
    theme,
    gateway,
    folder,
    document,
    options,
    tenantPath: "/admin",
  };
}

export function createSiteAdminJourney() {
  const data = buildJourneyData();
  const options = data.options;
  const state = {
    mutations: [] as string[],
    organization: {
      id: ORGANIZATION_ID,
      name: vmsConfig.organizationName,
      slug: ORGANIZATION_SLUG,
      description: "Residential and mixed-use operations",
      use_case: "residential",
      needs_first_site: false,
      subscription: { status: "active" },
      sites: [data.site],
    } as Json,
    definitions: [structuredClone(data.definition)] as Json[],
    assignments: [structuredClone(data.assignment)] as Json[],
    schedules: [structuredClone(data.schedule)] as Json[],
    invitations: [structuredClone(data.invitation)] as Json[],
    accessEvents: [structuredClone(data.accessEvent)] as Json[],
    folders: [structuredClone(data.folder)] as Json[],
    documents: [structuredClone(data.document)] as Json[],
    integration: structuredClone(data.integration) as Json,
    paymentSelection: null as Json | null,
    gateways: [structuredClone(data.gateway)] as Json[],
    themes: [structuredClone(data.theme)] as Json[],
    mailer: {
      smtp_host: "smtp.example.test",
      smtp_port: 587,
      smtp_user: "mailer@example.test",
      smtp_password: "smtp-secret",
      from_email: "noreply@example.test",
    } as Json,
    plan: structuredClone(data.subscription.plan) as Json,
    subscription: structuredClone(data.subscription) as Json,
    invoices: [
      {
        id: "invoice-0001abcd",
        subscription_id: "subscription-e2e",
        organization_id: ORGANIZATION_ID,
        amount_due: 50000,
        amount_paid: 50000,
        currency: "NGN",
        due_date: "2026-12-01",
        status: "paid",
        period_start: "2026-12-01",
        period_end: "2027-01-01",
        paid_at: "2026-12-01T10:00:00Z",
        created_at: "2026-12-01T09:00:00Z",
        updated_at: "2026-12-01T10:00:00Z",
      },
    ] as Json[],
    billing: {
      billing_email: "billing@harbour.test",
      billing_name: "Harbour Operations",
      address_line1: "19 Marina Road",
      address_line2: null,
      city: "Lagos",
      state: "Lagos",
      postal_code: "100001",
      country: "NG",
      tax_id: "NG-TAX-001",
    } as Json,
    paymentMethods: [
      {
        id: "pm-harbour-1",
        type: "card",
        last4: "4242",
        brand: "Visa",
        exp_month: "12",
        exp_year: "2029",
        is_default: true,
        created_at: "2026-01-01T00:00:00Z",
      },
    ] as Json[],
    forumCategories: [
      {
        id: "category-notices",
        name: "Property notices",
        description: "Operational updates",
        topic_count: 1,
      },
    ] as Json[],
    forumTopics: [
      {
        id: "topic-water",
        category_id: "category-notices",
        category_name: "Property notices",
        title: "Water shutdown on Friday",
        author_id: ADMIN_USER_ID,
        author_name: ADMIN_NAME,
        is_pinned: false,
        is_locked: false,
        posts_count: 1,
        created_at: "2026-12-27T09:00:00Z",
        last_post_at: "2026-12-27T09:00:00Z",
        is_unread: false,
      },
    ] as Json[],
    forumPosts: {
      "topic-water": [
        {
          id: "forum-post-water-1",
          author_id: ADMIN_USER_ID,
          author_name: ADMIN_NAME,
          content: "Water will be off from 09:00 while the pump is serviced.",
          is_deleted: false,
          posted_by_admin: true,
          created_at: "2026-12-27T09:00:00Z",
          edited_at: null,
        },
      ],
    } as Record<string, Json[]>,
    lastCreatedThemeId: null as string | null,
  };
  return { data, options, state };
}

async function installSiteAdminJourneyApi(
  page: Page,
  input: ReturnType<typeof createSiteAdminJourney>,
) {
  const { data, state } = input;

  await page.addInitScript(() => {
    try {
      Object.defineProperty(navigator, "onLine", {
        configurable: true,
        get: () => true,
      });
    } catch {
      // The browser may already expose a non-configurable getter.
    }
  });

  await page.route(`${vmsConfig.apiOrigin}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method();

    if (method === "OPTIONS") {
      await route.fallback();
      return;
    }
    let payload: Json = {};
    if (method !== "GET" && method !== "HEAD") {
      try {
        payload = record(request.postDataJSON());
      } catch {
        payload = {};
      }
    }

    // Organization administration (org profile, not tenant bootstrap).
    if (method === "GET" && path === "/admin/organization") {
      return fulfill(route, state.organization);
    }
    if (method === "PATCH" && path === "/admin/organization") {
      state.mutations.push("organization.update");
      if (typeof payload.name === "string") state.organization.name = payload.name;
      if ("description" in payload) {
        state.organization.description = payload.description;
      }
      return fulfill(route, state.organization);
    }
    if (method === "GET" && path === `/organizations/${ORGANIZATION_SLUG}`) {
      return fulfill(route, state.organization);
    }

    // Residential overview support.
    if (method === "GET" && path === "/admin/residential/announcements") {
      return fulfill(route, paginated([]));
    }
    if (method === "GET" && path === "/admin/maintenance") {
      return fulfill(route, paginated([]));
    }
    if (method === "GET" && path === "/admin/place-relationships") {
      return fulfill(route, paginated([]));
    }

    // Invitation register + detail.
    if (method === "GET" && path === "/admin/visit-authorizations") {
      const status = url.searchParams.get("status");
      const search = url.searchParams.get("search")?.trim().toLowerCase();
      const items = state.invitations.filter((invitation) => {
        const effective = String(
          invitation.display_status ?? invitation.status ?? "",
        );
        const matchesStatus =
          !status ||
          status === "all" ||
          status === effective ||
          status === invitation.status;
        const matchesSearch =
          !search ||
          JSON.stringify(invitation).toLowerCase().includes(search);
        return matchesStatus && matchesSearch;
      });
      return fulfill(route, paginated(items));
    }
    const invitationDetailMatch = path.match(
      /^\/admin\/visit-authorizations\/([^/]+)$/,
    );
    if (method === "GET" && invitationDetailMatch) {
      const invitation = state.invitations.find(
        (item) => item.id === invitationDetailMatch[1],
      );
      return invitation
        ? fulfill(route, invitation)
        : fulfill(route, { detail: "Invitation not found" }, 404);
    }
    const invitationActionMatch = path.match(
      /^\/admin\/visit-authorizations\/([^/]+)\/revoke$/,
    );
    if (method === "POST" && invitationActionMatch) {
      state.mutations.push("invitation.revoke");
      const invitation = state.invitations.find(
        (item) => item.id === invitationActionMatch[1],
      );
      if (invitation) {
        invitation.status = "revoked";
        invitation.display_status = "revoked";
      }
      return fulfill(route, invitation);
    }
    const invitationSessionsMatch = path.match(
      /^\/admin\/visit-authorizations\/([^/]+)\/sessions$/,
    );
    if (method === "GET" && invitationSessionsMatch) {
      return fulfill(
        route,
        paginated([
          {
            id: "session-maya-1",
            organization_id: ORGANIZATION_ID,
            visit_authorization_id: invitationSessionsMatch[1],
            sequence_number: 1,
            status: "completed",
            started_at: "2026-12-28T10:15:00Z",
            ended_at: "2026-12-28T12:30:00Z",
            created_at: "2026-12-28T10:15:00Z",
            updated_at: "2026-12-28T12:30:00Z",
          },
        ]),
      );
    }
    const invitationEventsMatch = path.match(
      /^\/admin\/visit-authorizations\/([^/]+)\/checkpoint-events$/,
    );
    if (method === "GET" && invitationEventsMatch) {
      return fulfill(route, paginated(state.accessEvents));
    }

    // Movement logs + detail + checkpoint record.
    if (method === "GET" && path === "/admin/access-events") {
      const direction = url.searchParams.get("direction");
      const outcome = url.searchParams.get("outcome");
      const search = url.searchParams.get("search")?.trim().toLowerCase();
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const pageSize = Number(url.searchParams.get("page_size") || 20);
      const items = state.accessEvents.filter((event) => {
        const matchesDirection = !direction || event.direction === direction;
        const matchesOutcome = !outcome || event.outcome === outcome;
        const matchesSearch =
          !search || JSON.stringify(event).toLowerCase().includes(search);
        return matchesDirection && matchesOutcome && matchesSearch;
      });
      return fulfill(route, paginated(items, pageNumber, pageSize));
    }
    if (method === "GET" && path === "/admin/access-events/presence") {
      return fulfill(route, { items: [], total: 0 });
    }
    const accessEventMatch = path.match(/^\/admin\/access-events\/([^/]+)$/);
    if (method === "GET" && accessEventMatch) {
      const event = state.accessEvents.find(
        (item) => item.id === accessEventMatch[1],
      );
      return event
        ? fulfill(route, event)
        : fulfill(route, { detail: "Movement not found" }, 404);
    }
    const checkpointEventMatch = path.match(
      /^\/admin\/checkpoints\/events\/([^/]+)$/,
    );
    if (method === "GET" && checkpointEventMatch) {
      const event = state.accessEvents.find(
        (item) => item.id === checkpointEventMatch[1],
      );
      return event
        ? fulfill(route, event)
        : fulfill(route, { detail: "Passage not found" }, 404);
    }

    // Charge definitions, assignments and schedules.
    if (method === "GET" && path === "/admin/charges/definitions") {
      const siteId = url.searchParams.get("site_id");
      const rows = state.definitions.filter(
        (definition) => !siteId || definition.site_id === siteId,
      );
      return fulfill(route, paginated(rows));
    }
    if (method === "POST" && path === "/admin/charges/definitions") {
      state.mutations.push("charge.definition.create");
      const created = {
        id: `charge-created-${state.definitions.length + 1}`,
        site_id: String(payload.site_id || SITE_ID),
        name: String(payload.name || "New charge"),
        description: payload.description ?? null,
        amount: String(payload.amount || "0.00"),
        currency: String(payload.currency || "NGN"),
        recurrence: String(payload.recurrence || "one_time"),
        start_date: payload.start_date ?? null,
        end_date: payload.end_date ?? null,
        is_active: true,
        is_flexible: Boolean(payload.is_flexible),
        created_by_site_admin_id: "admin-e2e",
        created_at: NOW,
        updated_at: NOW,
      };
      state.definitions.unshift(created);
      return fulfill(route, created, 201);
    }
    const chargeDefinitionActivityMatch = path.match(
      /^\/admin\/charges\/definitions\/([^/]+)\/activity$/,
    );
    if (method === "GET" && chargeDefinitionActivityMatch) {
      const id = chargeDefinitionActivityMatch[1];
      const definition = state.definitions.find((item) => item.id === id);
      const assignmentRows = state.assignments.filter(
        (item) => item.charge_definition_id === id,
      );
      const scheduleRows = state.schedules.filter((schedule) =>
        assignmentRows.some((assignment) => assignment.id === schedule.charge_assignment_id),
      );
      const billed = scheduleRows.reduce(
        (total, item) => total + Number(item.amount || 0),
        0,
      );
      const paid = scheduleRows.reduce(
        (total, item) => total + Number(item.amount_paid || 0),
        0,
      );
      const waived = scheduleRows.reduce(
        (total, item) => total + Number(item.waived_amount || 0),
        0,
      );
      const outstanding = scheduleRows.reduce(
        (total, item) => total + Number(item.balance || 0),
        0,
      );
      return fulfill(route, {
        definition_id: id,
        currency: String(definition?.currency || "NGN"),
        assignment_count: assignmentRows.length,
        active_assignment_count: assignmentRows.filter(
          (item) => item.status === "active",
        ).length,
        suspended_assignment_count: 0,
        ended_assignment_count: 0,
        lease_assignment_count: 0,
        schedule_count: scheduleRows.length,
        scheduled_schedule_count: scheduleRows.filter(
          (item) => item.status === "scheduled",
        ).length,
        paid_schedule_count: scheduleRows.filter(
          (item) => item.status === "paid",
        ).length,
        void_schedule_count: 0,
        partial_schedule_count: 0,
        billed_amount: billed.toFixed(2),
        paid_amount: paid.toFixed(2),
        outstanding_amount: outstanding.toFixed(2),
        waived_amount: waived.toFixed(2),
        monthly_activity: [
          {
            month: "2026-12",
            count: scheduleRows.length,
            billed: billed.toFixed(2),
            paid: paid.toFixed(2),
            outstanding: outstanding.toFixed(2),
          },
        ],
      });
    }
    const chargeDefinitionMatch = path.match(
      /^\/admin\/charges\/definitions\/([^/]+)$/,
    );
    if (method === "GET" && chargeDefinitionMatch) {
      const definition = state.definitions.find(
        (item) => item.id === chargeDefinitionMatch[1],
      );
      return definition
        ? fulfill(route, definition)
        : fulfill(route, { detail: "Charge definition not found" }, 404);
    }
    if (method === "PATCH" && chargeDefinitionMatch) {
      state.mutations.push("charge.definition.update");
      const definition = state.definitions.find(
        (item) => item.id === chargeDefinitionMatch[1],
      );
      if (definition) {
        Object.assign(definition, payload, { updated_at: NOW });
        for (const assignment of state.assignments) {
          if (assignment.charge_definition_id === definition.id) {
            assignment.charge_definition = definition;
          }
        }
      }
      return fulfill(route, definition);
    }
    if (method === "GET" && path === "/admin/charges/assignments") {
      const definitionId = url.searchParams.get("charge_definition_id");
      const status = url.searchParams.get("status");
      const search = url.searchParams.get("search")?.trim().toLowerCase();
      const items = state.assignments.filter((assignment) => {
        const place = assignment.target_place as Json;
        const matchesDefinition =
          !definitionId ||
          assignment.charge_definition_id === definitionId;
        const matchesStatus = !status || assignment.status === status;
        const matchesSearch =
          !search ||
          JSON.stringify(place).toLowerCase().includes(search);
        return matchesDefinition && matchesStatus && matchesSearch;
      });
      return fulfill(route, paginated(items));
    }
    if (method === "POST" && path === "/admin/charges/assignments/targets") {
      state.mutations.push("charge.assign.targets");
      const definition = state.definitions.find(
        (item) => item.id === payload.charge_definition_id,
      ) || state.definitions[0];
      const targetIds = Array.isArray(payload.target_place_ids)
        ? (payload.target_place_ids as string[])
        : [];
      const created = targetIds.map((placeId, index) => {
        const place =
          [data.building, data.unit].find((item) => item.id === placeId) || data.unit;
        const assignment: Json = {
          id: `assignment-created-${state.assignments.length + index + 1}`,
          charge_definition_id: definition.id,
          charge_definition: definition,
          target_site_id: SITE_ID,
          target_place: { id: place.id, name: place.name },
          current_responsibility: null,
          outstanding_amount: String(definition.amount || "0.00"),
          acknowledged_cadence: null,
          schedule_count: 1,
          open_schedule_count: 1,
          next_due_date: "2026-12-31",
          status: "active",
          effective_from: NOW,
        };
        state.assignments.unshift(assignment);
        state.schedules.unshift(
          makeSchedule(definition, assignment, {
            id: `schedule-created-${state.schedules.length + 1}`,
            amount_paid: "0.00",
            balance: definition.amount,
            adjustments: [],
          }),
        );
        return assignment;
      });
      return fulfill(route, {
        created,
        skipped: [],
        target_count: targetIds.length,
      });
    }
    const assignmentMatch = path.match(/^\/admin\/charges\/assignments\/([^/]+)$/);
    if (method === "GET" && assignmentMatch) {
      const assignment = state.assignments.find(
        (item) => item.id === assignmentMatch[1],
      );
      if (!assignment) {
        return fulfill(route, { detail: "Assignment not found" }, 404);
      }
      const outstanding = state.schedules
        .filter((schedule) => schedule.charge_assignment_id === assignment.id)
        .reduce((total, schedule) => total + Number(schedule.balance || 0), 0);
      assignment.outstanding_amount = outstanding.toFixed(2);
      return fulfill(route, assignment);
    }
    const responsibilityMatch = path.match(
      /^\/admin\/charges\/assignments\/([^/]+)\/(transfer|responsibility)$/,
    );
    if (method === "POST" && responsibilityMatch) {
      state.mutations.push(`charge.assignment.${responsibilityMatch[2]}`);
      const assignment = state.assignments.find(
        (item) => item.id === responsibilityMatch[1],
      );
      if (assignment) {
        assignment.current_responsibility = {
          id: `responsibility-${state.mutations.length}`,
          responsible_party: {
            id: String(payload.responsible_party_id || "party-other"),
            kind: "person",
            display_name: "Maya Okafor",
            email: "maya.okafor@example.test",
          },
        };
      }
      return fulfill(route, assignment);
    }
    if (method === "GET" && path === "/admin/charges/schedules") {
      const assignmentId = url.searchParams.get("assignment_id");
      const status = url.searchParams.get("status");
      const search = url.searchParams.get("search")?.trim().toLowerCase();
      const items = state.schedules.filter((schedule) => {
        const matchesAssignment =
          !assignmentId || schedule.charge_assignment_id === assignmentId;
        const matchesStatus = !status || schedule.status === status;
        const matchesSearch =
          !search || JSON.stringify(schedule).toLowerCase().includes(search);
        return matchesAssignment && matchesStatus && matchesSearch;
      });
      return fulfill(route, paginated(items));
    }
    const scheduleWaiverMatch = path.match(
      /^\/admin\/charges\/schedules\/([^/]+)\/waivers$/,
    );
    if (method === "POST" && scheduleWaiverMatch) {
      state.mutations.push("charge.schedule.waive");
      const schedule = state.schedules.find(
        (item) => item.id === scheduleWaiverMatch[1],
      );
      if (schedule) {
        const amount = Number(payload.amount || 0);
        const adjustments = Array.isArray(schedule.adjustments)
          ? (schedule.adjustments as Json[])
          : [];
        const adjustment = {
          id: `adjustment-${adjustments.length + 1}`,
          charge_schedule_id: schedule.id,
          kind: "waiver",
          amount: amount.toFixed(2),
          reason: String(payload.reason || ""),
          reverses_adjustment_id: null,
          created_at: NOW,
        };
        schedule.adjustments = [...adjustments, adjustment];
        schedule.waived_amount = (
          Number(schedule.waived_amount || 0) + amount
        ).toFixed(2);
        schedule.balance = Math.max(
          0,
          Number(schedule.balance || 0) - amount,
        ).toFixed(2);
      }
      return fulfill(route, schedule);
    }
    const scheduleReverseMatch = path.match(
      /^\/admin\/charges\/schedules\/([^/]+)\/waivers\/([^/]+)\/reverse$/,
    );
    if (method === "POST" && scheduleReverseMatch) {
      state.mutations.push("charge.schedule.reverse_waiver");
      const schedule = state.schedules.find(
        (item) => item.id === scheduleReverseMatch[1],
      );
      if (schedule) {
        const adjustments = (schedule.adjustments as Json[]) || [];
        const original = adjustments.find(
          (item) => item.id === scheduleReverseMatch[2],
        );
        if (original) {
          const amount = Number(original.amount || 0);
          adjustments.push({
            id: `adjustment-${adjustments.length + 1}`,
            charge_schedule_id: schedule.id,
            kind: "reversal",
            amount: amount.toFixed(2),
            reason: String(payload.reason || ""),
            reverses_adjustment_id: original.id,
            created_at: NOW,
          });
          schedule.adjustments = adjustments;
          schedule.waived_amount = Math.max(
            0,
            Number(schedule.waived_amount || 0) - amount,
          ).toFixed(2);
          schedule.balance = (
            Number(schedule.balance || 0) + amount
          ).toFixed(2);
        }
      }
      return fulfill(route, schedule);
    }

    // Documents library.
    if (method === "GET" && path === `/admin/sites/${SITE_ID}/documents/folders`) {
      return fulfill(route, state.folders);
    }
    if (method === "POST" && path === `/admin/sites/${SITE_ID}/documents/folders`) {
      state.mutations.push("document.folder.create");
      const folder = {
        id: `folder-created-${state.folders.length + 1}`,
        site_id: SITE_ID,
        parent_folder_id: payload.parent_folder_id ?? null,
        name: String(payload.name || "New folder"),
        document_count: 0,
        created_at: NOW,
        updated_at: NOW,
      };
      state.folders.push(folder);
      return fulfill(route, folder, 201);
    }
    const folderMatch = path.match(
      new RegExp(`^/admin/sites/${SITE_ID}/documents/folders/([^/]+)$`),
    );
    if (method === "PATCH" && folderMatch) {
      state.mutations.push("document.folder.update");
      const folder = state.folders.find((item) => item.id === folderMatch[1]);
      if (folder) {
        folder.name = String(payload.name || folder.name);
        folder.updated_at = NOW;
      }
      return fulfill(route, folder);
    }
    if (method === "DELETE" && folderMatch) {
      state.mutations.push("document.folder.delete");
      state.folders = state.folders.filter((item) => item.id !== folderMatch[1]);
      for (const document of state.documents) {
        if (document.folder_id === folderMatch[1]) document.folder_id = null;
      }
      return fulfill(route, null);
    }
    if (method === "GET" && path === `/admin/sites/${SITE_ID}/documents`) {
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const pageSize = Number(url.searchParams.get("page_size") || 50);
      const folderId = url.searchParams.get("folder_id");
      const search = url.searchParams.get("search")?.trim().toLowerCase();
      const items = state.documents.filter((document) => {
        const matchesFolder =
          !folderId || document.folder_id === folderId;
        const matchesSearch =
          !search || JSON.stringify(document).toLowerCase().includes(search);
        return matchesFolder && matchesSearch;
      });
      return fulfill(route, paginated(items, pageNumber, pageSize));
    }
    if (method === "POST" && path === `/admin/sites/${SITE_ID}/documents`) {
      state.mutations.push("document.create");
      const created = {
        id: `document-created-${state.documents.length + 1}`,
        site_id: SITE_ID,
        place_id: payload.place_id ?? null,
        folder_id: payload.folder_id ?? null,
        file_id: String(payload.file_id || "file-created"),
        template_document_id: payload.template_document_id ?? null,
        title: String(payload.title || "New document"),
        description: payload.description ?? null,
        category: String(payload.category || "other"),
        is_template: Boolean(payload.is_template),
        requires_acknowledgement: Boolean(payload.requires_acknowledgement),
        expires_on: payload.expires_on ?? null,
        original_name: "uploaded.pdf",
        mime_type: "application/pdf",
        size_bytes: 1024,
        url: "/files/file-created",
        created_at: NOW,
        updated_at: NOW,
        acknowledged: null,
        acknowledged_at: null,
        acknowledgement_count: 0,
        linked_record_count: 0,
      };
      state.documents.unshift(created);
      return fulfill(route, created, 201);
    }
    const documentMatch = path.match(
      new RegExp(`^/admin/sites/${SITE_ID}/documents/([^/]+)$`),
    );
    if (method === "GET" && documentMatch && documentMatch[1] === "handbook") {
      return fulfill(route, state.documents[0]);
    }
    if (method === "PATCH" && documentMatch) {
      state.mutations.push("document.update");
      const document = state.documents.find(
        (item) => item.id === documentMatch[1],
      );
      if (document) {
        Object.assign(document, payload, { updated_at: NOW });
        if (typeof document.title === "string") {
          const folder = state.folders.find(
            (item) => item.id === document.folder_id,
          );
          if (folder) folder.document_count = state.documents.filter(
            (item) => item.folder_id === folder.id,
          ).length;
        }
      }
      return fulfill(route, document);
    }
    if (method === "DELETE" && documentMatch) {
      state.mutations.push("document.delete");
      state.documents = state.documents.filter(
        (item) => item.id !== documentMatch[1],
      );
      return fulfill(route, null);
    }
    const acknowledgementsMatch = path.match(
      new RegExp(`^/admin/sites/${SITE_ID}/documents/([^/]+)/acknowledgements$`),
    );
    if (method === "GET" && acknowledgementsMatch) {
      return fulfill(
        route,
        paginated([
          {
            id: "ack-handbook-ada",
            document_id: acknowledgementsMatch[1],
            file_id: "file-handbook",
            party_id: PARTY_ID,
            party_name: PARTY_NAME,
            acknowledged_at: "2026-03-04T08:45:00Z",
          },
        ]),
      );
    }
    if (method === "GET" && path === "/files/file-handbook") {
      const origin = request.headers().origin;
      await route.fulfill({
        status: 200,
        contentType: "application/pdf",
        headers: {
          ...(origin ? { "access-control-allow-origin": origin } : {}),
          "access-control-allow-credentials": "true",
        },
        body: "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF",
      });
      return;
    }

    // Payment gateway settings.
    if (method === "GET" && path === "/admin/config/payment/list") {
      return fulfill(route, state.gateways);
    }
    const gatewayMatch = path.match(
      /^\/admin\/config\/payment\/gateway\/([^/]+)\/update$/,
    );
    if (method === "PUT" && gatewayMatch) {
      state.mutations.push("payment.gateway.update");
      const name = decodeURIComponent(gatewayMatch[1]);
      const gateway = state.gateways.find(
        (item) => String(item.name).toLowerCase() === name.toLowerCase(),
      );
      if (gateway) Object.assign(gateway, payload, { name: gateway.name });
      return fulfill(route, gateway);
    }

    // Branding themes + organization logo attachments.
    if (method === "GET" && path === "/admin/branding/themes") {
      return fulfill(route, state.themes);
    }
    if (method === "GET" && path === "/admin/branding/theme/active") {
      return fulfill(
        route,
        state.themes.find((theme) => theme.active) ?? null,
      );
    }
    if (method === "POST" && path === "/admin/branding/theme/create") {
      state.mutations.push("branding.theme.create");
      const theme = {
        id: `theme-created-${state.themes.length + 1}`,
        name: String(payload.name || "New Theme"),
        primary_color: String(payload.primary_color || "#213928"),
        secondary_color: String(payload.secondary_color || "#64748b"),
        logo_url: payload.logo_url ?? null,
        dark_logo_url: payload.dark_logo_url ?? null,
        favicon_url: payload.favicon_url ?? null,
        custom_css: payload.custom_css ?? null,
        custom_js: payload.custom_js ?? null,
        active: false,
        created_at: NOW,
        updated_at: NOW,
      };
      state.themes.push(theme);
      state.lastCreatedThemeId = theme.id;
      return fulfill(route, theme, 201);
    }
    const brandingUpdateMatch = path.match(
      /^\/admin\/branding\/theme\/([^/]+)\/update$/,
    );
    if (method === "PUT" && brandingUpdateMatch) {
      state.mutations.push("branding.theme.update");
      const theme = state.themes.find(
        (item) => item.id === brandingUpdateMatch[1],
      );
      if (theme) Object.assign(theme, payload, { updated_at: NOW });
      return fulfill(route, theme);
    }
    const brandingDeleteMatch = path.match(
      /^\/admin\/branding\/theme\/([^/]+)\/delete$/,
    );
    if (method === "DELETE" && brandingDeleteMatch) {
      state.mutations.push("branding.theme.delete");
      state.themes = state.themes.filter(
        (item) => item.id !== brandingDeleteMatch[1],
      );
      return fulfill(route, { ok: true });
    }
    const brandingActivateMatch = path.match(
      /^\/admin\/branding\/theme\/([^/]+)\/activate$/,
    );
    if (method === "POST" && brandingActivateMatch) {
      state.mutations.push("branding.theme.activate");
      const selected = state.themes.find(
        (item) => item.id === brandingActivateMatch[1],
      );
      for (const theme of state.themes) theme.active = theme === selected;
      return fulfill(route, selected);
    }
    if (method === "GET" && path === `/attachments/organization/${ORGANIZATION_ID}`) {
      return fulfill(route, { items: [], total: 0 });
    }

    // Mailer settings.
    if (method === "GET" && path === "/admin/config/mailer/settings") {
      return fulfill(route, state.mailer);
    }
    if (method === "PUT" && path === "/admin/config/mailer/settings/update") {
      state.mutations.push("mailer.settings.update");
      Object.assign(state.mailer, payload);
      return fulfill(route, state.mailer);
    }

    // Subscription, invoices and billing.
    if (method === "GET" && path === "/organizations/subscription/current") {
      return fulfill(route, state.subscription);
    }
    if (method === "GET" && path === "/subscription/plans") {
      return fulfill(route, [
        state.plan,
        {
          id: "plan-enterprise",
          name: "Enterprise Plan",
          slug: "enterprise",
          description: "Multi-site portfolio operations",
          price_monthly: 120000,
          price_yearly: 1200000,
          currency: "NGN",
          features: {
            max_admins: 25,
            max_residents: 5000,
            max_gates: 100,
            dedicated_account_manager: true,
          },
          trial_days: 14,
          is_active: true,
          sort_order: 2,
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z",
        },
      ]);
    }
    if (method === "PATCH" && path === "/admin/subscription") {
      state.mutations.push("subscription.update");
      if (typeof payload.plan_id === "string") {
        state.subscription.plan_id = payload.plan_id;
        state.subscription.plan =
          payload.plan_id === "plan-enterprise"
            ? {
                ...state.plan,
                id: "plan-enterprise",
                name: "Enterprise Plan",
                slug: "enterprise",
                price_monthly: 120000,
                price_yearly: 1200000,
                features: {
                  max_admins: 25,
                  max_residents: 5000,
                  max_gates: 100,
                  dedicated_account_manager: true,
                },
              }
            : state.plan;
      }
      if (typeof payload.billing_cycle === "string") {
        state.subscription.billing_cycle = payload.billing_cycle;
      }
      return fulfill(route, state.subscription);
    }
    if (method === "POST" && path === "/admin/subscription/cancel") {
      state.mutations.push("subscription.cancel");
      state.subscription.cancel_at_period_end = true;
      return fulfill(route, state.subscription);
    }
    if (method === "POST" && path === "/admin/subscription/reactivate") {
      state.mutations.push("subscription.reactivate");
      state.subscription.cancel_at_period_end = false;
      return fulfill(route, state.subscription);
    }
    if (method === "GET" && path === "/admin/subscription/invoices") {
      const page = Number(url.searchParams.get("page") || 1);
      const perPage = Number(url.searchParams.get("per_page") || 10);
      return fulfill(route, paginated(state.invoices, page, perPage));
    }
    if (method === "GET" && path === "/user/billing") {
      return fulfill(route, state.billing);
    }
    if (method === "PATCH" && path === "/user/billing") {
      state.mutations.push("billing.settings.update");
      Object.assign(state.billing, payload);
      return fulfill(route, state.billing);
    }
    if (method === "GET" && path === "/user/payment-methods") {
      return fulfill(route, state.paymentMethods);
    }
    if (method === "POST" && path === "/admin/subscription/checkout") {
      state.mutations.push("subscription.checkout");
      return fulfill(route, { authorization_url: "https://checkout.example.test/session" });
    }
    const paymentMethodDefaultMatch = path.match(
      /^\/user\/payment-methods\/([^/]+)\/default$/,
    );
    if (method === "POST" && paymentMethodDefaultMatch) {
      state.mutations.push("payment_method.default");
      return fulfill(route, state.paymentMethods[0]);
    }
    const paymentMethodDeleteMatch = path.match(
      /^\/user\/payment-methods\/([^/]+)$/,
    );
    if (method === "DELETE" && paymentMethodDeleteMatch) {
      state.mutations.push("payment_method.delete");
      return fulfill(route, null);
    }

    // Integrations list/detail/actions/selection.
    if (method === "GET" && path === "/admin/integrations") {
      return fulfill(route, paginated([state.integration]));
    }
    if (method === "GET" && path === "/admin/integrations/payment-gateway") {
      return fulfill(route, state.paymentSelection);
    }
    if (method === "PUT" && path === "/admin/integrations/payment-gateway") {
      state.mutations.push("integration.payment_gateway.select");
      state.paymentSelection = {
        integration_id: state.integration.id,
        name: state.integration.name,
        provider: state.integration.provider,
        configured: state.integration.configured,
      };
      return fulfill(route, state.paymentSelection);
    }
    const integrationActionsMatch = path.match(
      /^\/admin\/integrations\/([^/]+)\/actions$/,
    );
    if (method === "GET" && integrationActionsMatch) {
      return fulfill(route, { actions: [] });
    }
    const integrationActionRunMatch = path.match(
      /^\/admin\/integrations\/([^/]+)\/actions\/([^/]+)$/,
    );
    if (method === "POST" && integrationActionRunMatch) {
      state.mutations.push("integration.action.run");
      return fulfill(route, {
        action_key: decodeURIComponent(integrationActionRunMatch[2]),
        result: {},
      });
    }
    const integrationCredentialsMatch = path.match(
      /^\/admin\/integrations\/([^/]+)\/credentials$/,
    );
    if (method === "PUT" && integrationCredentialsMatch) {
      state.mutations.push("integration.credentials.update");
      const integration = state.integration as Json;
      const configured = new Set(
        (integration.configured_credentials as string[]) || [],
      );
      const values = record(integration.credential_values);
      const credentials = record(payload.credentials);
      for (const [key, raw] of Object.entries(credentials)) {
        const field = record(raw);
        if (field.value !== undefined && field.value !== null) {
          configured.add(key);
          const definition = record(
            record(record(integration.config).credentials)[key],
          );
          if (definition.type !== "password") {
            values[key] = field.value;
          }
        }
      }
      integration.configured_credentials = [...configured];
      integration.credential_values = values;
      if (payload.payment_endpoints) {
        integration.payment_endpoints = payload.payment_endpoints;
      }
      integration.configured = configured.size > 0;
      integration.updated_at = NOW;
      return fulfill(route, integration);
    }
    const integrationToggleMatch = path.match(
      /^\/admin\/integrations\/([^/]+)\/(enable|disable)$/,
    );
    if (method === "POST" && integrationToggleMatch) {
      state.mutations.push(`integration.${integrationToggleMatch[2]}`);
      const integration = state.integration;
      integration.enabled = integrationToggleMatch[2] === "enable";
      integration.updated_at = NOW;
      return fulfill(route, integration);
    }
    const integrationTestMatch = path.match(
      /^\/admin\/integrations\/([^/]+)\/test-credentials$/,
    );
    if (method === "POST" && integrationTestMatch) {
      state.mutations.push("integration.test_credentials");
      return fulfill(route, {
        name: integrationTestMatch[1],
        is_running: true,
        is_healthy: true,
        detail: "Credentials accepted.",
      });
    }
    const integrationDetailMatch = path.match(
      /^\/admin\/integrations\/([^/]+)$/,
    );
    if (method === "GET" && integrationDetailMatch) {
      return integrationDetailMatch[1] === state.integration.id
        ? fulfill(route, state.integration)
        : fulfill(route, { detail: "Integration not found" }, 404);
    }

    // Site community forum.
    const forumPrefix = `/sites/${SITE_ID}/forum`;
    if (method === "GET" && path === `${forumPrefix}/context`) {
      return fulfill(route, {
        site_id: SITE_ID,
        site_name: SITE_NAME,
        user_id: ADMIN_USER_ID,
        is_admin: true,
        can_manage_categories: true,
        can_moderate_topics: true,
        can_delete_topics: true,
        can_moderate_posts: true,
        can_review_reports: true,
        categories: state.forumCategories,
      });
    }
    if (method === "GET" && path === `${forumPrefix}/topics`) {
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const pageSize = Number(url.searchParams.get("page_size") || 20);
      const categoryId = url.searchParams.get("category_id");
      const search = url.searchParams.get("search")?.toLowerCase() || "";
      const rows = state.forumTopics.filter(
        (topic) =>
          (!categoryId || topic.category_id === categoryId) &&
          (!search ||
            `${topic.title} ${topic.author_name}`
              .toLowerCase()
              .includes(search)),
      );
      return fulfill(route, paginated(rows, pageNumber, pageSize));
    }
    if (method === "POST" && path === `${forumPrefix}/categories`) {
      state.mutations.push("site.forum.category.create");
      const category = {
        id: `forum-category-${state.forumCategories.length + 1}`,
        name: String(payload.name || "Category"),
        description: String(payload.description || ""),
        topic_count: 0,
      };
      state.forumCategories.push(category);
      return fulfill(route, { id: category.id });
    }
    if (method === "POST" && path === `${forumPrefix}/topics`) {
      state.mutations.push("site.forum.topic.create");
      const category = state.forumCategories.find(
        (item) => item.id === payload.category_id,
      );
      const topic = {
        id: `forum-topic-${state.forumTopics.length + 1}`,
        category_id: String(payload.category_id || ""),
        category_name: String(category?.name || "Property notices"),
        title: String(payload.title || "New discussion"),
        author_id: ADMIN_USER_ID,
        author_name: ADMIN_NAME,
        is_pinned: false,
        is_locked: false,
        posts_count: 1,
        created_at: NOW,
        last_post_at: NOW,
        is_unread: false,
      };
      state.forumTopics.unshift(topic);
      state.forumPosts[topic.id] = [
        {
          id: `forum-post-${topic.id}-1`,
          author_id: ADMIN_USER_ID,
          author_name: ADMIN_NAME,
          content: String(payload.content || ""),
          is_deleted: false,
          posted_by_admin: true,
          created_at: NOW,
          edited_at: null,
        },
      ];
      return fulfill(route, { id: topic.id });
    }
    const forumThreadMatch = path.match(
      new RegExp(`^${forumPrefix}/topics/([^/]+)/posts$`),
    );
    if (method === "GET" && forumThreadMatch) {
      const topic = state.forumTopics.find(
        (item) => item.id === forumThreadMatch[1],
      );
      if (!topic) return fulfill(route, { detail: "Topic not found" }, 404);
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const pageSize = Number(url.searchParams.get("page_size") || 20);
      return fulfill(route, {
        ...paginated(
          state.forumPosts[forumThreadMatch[1]] || [],
          pageNumber,
          pageSize,
        ),
        topic,
      });
    }
    if (method === "POST" && forumThreadMatch) {
      state.mutations.push("site.forum.reply");
      const topicId = forumThreadMatch[1];
      const posts = state.forumPosts[topicId] || [];
      const post = {
        id: `forum-post-${topicId}-${posts.length + 1}`,
        author_id: ADMIN_USER_ID,
        author_name: ADMIN_NAME,
        content: String(payload.content || ""),
        is_deleted: false,
        posted_by_admin: true,
        created_at: NOW,
        edited_at: null,
      };
      state.forumPosts[topicId] = [...posts, post];
      const topic = state.forumTopics.find((item) => item.id === topicId);
      if (topic) {
        topic.posts_count = Number(topic.posts_count) + 1;
        topic.last_post_at = NOW;
      }
      return fulfill(route, { id: post.id });
    }
    const forumTopicMatch = path.match(
      new RegExp(`^${forumPrefix}/topics/([^/]+)$`),
    );
    if (method === "PATCH" && forumTopicMatch) {
      state.mutations.push("site.forum.topic.edit");
      const topic = state.forumTopics.find(
        (item) => item.id === forumTopicMatch[1],
      );
      if (topic) Object.assign(topic, payload);
      return fulfill(route, { id: forumTopicMatch[1] });
    }
    if (method === "DELETE" && forumTopicMatch) {
      state.mutations.push("site.forum.topic.delete");
      state.forumTopics = state.forumTopics.filter(
        (item) => item.id !== forumTopicMatch[1],
      );
      return fulfill(route, { id: forumTopicMatch[1] });
    }
    const forumModerationMatch = path.match(
      new RegExp(`^${forumPrefix}/topics/([^/]+)/moderation$`),
    );
    if (method === "PATCH" && forumModerationMatch) {
      state.mutations.push("site.forum.topic.moderate");
      const topic = state.forumTopics.find(
        (item) => item.id === forumModerationMatch[1],
      );
      if (topic) Object.assign(topic, payload);
      return fulfill(route, { id: forumModerationMatch[1] });
    }
    const forumPostMatch = path.match(
      new RegExp(`^${forumPrefix}/topics/([^/]+)/posts/([^/]+)$`),
    );
    if (method === "PATCH" && forumPostMatch) {
      state.mutations.push("site.forum.post.edit");
      return fulfill(route, { id: forumPostMatch[2] });
    }
    if (method === "DELETE" && forumPostMatch) {
      state.mutations.push("site.forum.post.delete");
      return fulfill(route, { id: forumPostMatch[2] });
    }
    const forumReportMatch = path.match(
      new RegExp(`^${forumPrefix}/topics/([^/]+)/posts/([^/]+)/reports$`),
    );
    if (method === "POST" && forumReportMatch) {
      state.mutations.push("site.forum.post.report");
      return fulfill(route, { id: "report-1" });
    }
    const forumReadMatch = path.match(
      new RegExp(`^${forumPrefix}/topics/([^/]+)/read/([^/]+)$`),
    );
    if (method === "PUT" && forumReadMatch) {
      return fulfill(route, null);
    }
    if (method === "GET" && path === `${forumPrefix}/reports`) {
      return fulfill(route, paginated([]));
    }

    // Shared facet pickers, place groups and folder-option helpers.
    if (method === "GET" && path.startsWith("/facets/")) {
      const facet = path.split("/")[2] === "parties" ? "parties" : "places";
      let filters: Json = {};
      try {
        filters = record(JSON.parse(url.searchParams.get("filters") || "{}"));
      } catch {
        filters = {};
      }
      const search = url.searchParams.get("search")?.trim().toLowerCase() || "";
      const items = facet === "parties"
        ? [makeParty()].map((party) => ({
            value: party.id,
            label: party.display_name,
            description: party.email,
            disabled: false,
            meta: { kind: party.kind, user_linked: false },
          }))
        : [data.building, data.unit]
            .filter((place) => {
              const kind = typeof filters.kind === "string" ? filters.kind : null;
              const active = filters.is_active === undefined ||
                Boolean(place.is_active) === Boolean(filters.is_active);
              const matchesSearch =
                !search || place.name.toLowerCase().includes(search);
              return (!kind || place.kind === kind) && active && matchesSearch;
            })
            .map((place) => ({
              value: place.id,
              label: place.name,
              description: place.address,
              disabled: false,
              meta: {
                kind: place.kind,
                slug: place.slug,
                parent_id: place.parent_id,
              },
            }));
      return fulfillRaw(route, {
        facet,
        contract_version: "vmscore.facets/v1",
        items,
        has_more: false,
        next_cursor: null,
        revision: "admin-journey-1",
      });
    }
    if (method === "GET" && path === "/admin/place-groups") {
      return fulfill(route, []);
    }

    await route.fallback();
  });
}

export async function setupSiteAdminJourney(
  context: BrowserContext,
  page: Page,
) {
  const journey = createSiteAdminJourney();
  const api = await installCanonicalApi(page, journey.options);
  await installSiteAdminJourneyApi(page, journey);
  const tenant = await seedSession(context, journey.options);
  return { ...journey, api, tenant };
}
