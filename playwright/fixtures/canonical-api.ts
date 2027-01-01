import type { BrowserContext, Page, Route } from "@playwright/test";

import { PAGE_GUIDES } from "../../src/features/workspace-guide/pageGuides";
import { vmsConfig } from "../configs/vms.config";

type Role = "admin" | "member" | "occupant" | "guest" | "employee";
type FixtureUseCase = "residential" | "commercial" | "mixed_use" | "hospitality";
type Json = Record<string, unknown>;

export interface FixtureOptions {
  role?: Role;
  /** Override the signed-in User identity without changing the principal role. */
  sessionUser?: Json;
  useCase?: FixtureUseCase;
  needsFirstSite?: boolean;
  slug?: string;
  organizationName?: string;
  emptyOrganizationIndex?: boolean;
  /**
   * The signed-in user is not a member of the current tenant. The organization
   * index still lists it, so the guard must fail closed on the 403 alone.
   */
  organizationAccessDenied?: boolean;
  places?: Json[];
  sites?: Json[];
  siteAdminIds?: string[];
  leases?: Json[];
  assignments?: Json[];
  invitations?: Json[];
  charges?: Json[];
  chargeActivity?: Json;
  transactions?: Json[];
  gates?: Json[];
  employees?: Json[];
  employeeCredentials?: Json[];
  siteRoles?: Json[];
  maintenanceRequests?: Json[];
  checkpointOperators?: Json[];
  staffMovementLogScope?: "assigned_gate" | "all_site";
  staffPassages?: Json[];
  selectedSite?: { id: string; name: string };
  plugins?: Json[];
  integrations?: Json[];
  knowledgeDocuments?: Json[];
  invitedEmployee?: boolean;
  loginErrorMessage?: string;
  /**
   * Start with no stored workspace-guide preference so the guide opens on the
   * workspace home. Existing scenarios seed every guide as completed.
   */
  workspaceGuidePending?: boolean;
  assistant?: {
    available?: boolean;
    reason?: string | null;
    module_enabled?: boolean;
    entitled?: boolean;
    provider_configured?: boolean;
  };
}

const user = {
  id: "user-e2e",
  email: vmsConfig.adminEmail,
  first_name: vmsConfig.adminFirstName,
  last_name: vmsConfig.adminLastName,
  is_verified: true,
  address: null,
  location: null,
  phone: null,
  avatar_url: null,
};

const role = {
  id: "role-super-admin",
  name: "Super Admin",
  code: "super_admin",
  description: "Full organization administration",
  permissions: ["*"],
  permissions_parsed: ["*"],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const admin = {
  id: "admin-e2e",
  user,
  name: `${user.first_name} ${user.last_name}`,
  role_id: role.id,
  role,
  roles: [role],
  role_ids: [role.id],
  permissions: null,
  effective_permissions: ["*"],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const memberRole = {
  id: "role-member",
  name: "Member",
  code: "member",
  description: "Organization member without administration grants",
  permissions: [],
  permissions_parsed: ["profile.show"],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const party = {
  id: "party-e2e",
  kind: "person",
  display_name: `${user.first_name} ${user.last_name}`,
  email: user.email,
  is_active: true,
};

const defaultPlace = {
  id: "place-harbour",
  site_id: "site-harbour",
  parent_id: null,
  name: "Harbour Court",
  slug: "harbour-court",
  kind: "building",
  building_type: null,
  use_case: "mixed_use",
  description: "Waterfront mixed-use property",
  address: "19 Marina Road, Lagos",
  is_active: true,
  updated_at: "2026-11-08T04:20:00Z",
  ancestors: [],
  children: [],
};

const defaultSite = {
  id: "site-harbour",
  organization_id: "org-harbour",
  parent_site_id: null,
  name: "Harbour Court",
  slug: "harbour-court",
  use_case: "mixed_use",
  description: "Waterfront operations",
  address: "19 Marina Road, Lagos",
  timezone: "Africa/Lagos",
  is_active: true,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

/** Baseline per metric, so the analytics fixture is deterministic. */
const ANALYTICS_SEED: Record<string, number> = {
  places: 1,
  parties: 0,
  relationships: 0,
  visit_authorizations: 1,
  visit_guests: 1,
  visit_sessions: 0,
  checkpoint_events: 2,
  allowed_passages: 2,
  denied_passages: 0,
};

const ANALYTICS_NOUNS: Record<string, string> = {
  places: "Registered place",
  parties: "Directory person",
  relationships: "Relationship",
  visit_authorizations: "Visit authorization",
  visit_guests: "Invited visitor",
  visit_sessions: "Visit session",
  checkpoint_events: "Checkpoint event",
  allowed_passages: "Allowed passage",
  denied_passages: "Denied passage",
};

/** Deterministic daily values for the requested metrics. */
function analyticsDays(metrics: string[], length: number) {
  const start = new Date("2026-09-10T00:00:00Z").getTime();
  return Array.from({ length }, (_, index) => ({
    date: new Date(start + index * 86_400_000).toISOString().slice(0, 10),
    values: Object.fromEntries(
      metrics.map((metric) => [
        metric,
        (ANALYTICS_SEED[metric] ?? 0) + (index % 4),
      ]),
    ),
  }));
}

const defaultInvitation = {
  id: "invitation-e2e",
  host_party_id: party.id,
  destination_place_id: defaultPlace.id,
  code: "VIS-2048",
  qr_code_url: null,
  status: "requested",
  valid_from: "2026-11-08T08:00:00Z",
  valid_to: "2026-11-08T18:00:00Z",
  uses_count: 0,
  max_uses: 1,
  purpose: "Family visit",
  additional_information: null,
  decline_reason: null,
  requested_at: "2026-11-08T06:00:00Z",
  decided_at: null,
  host_party: { display_name: party.display_name },
  destination_place: {
    id: defaultPlace.id,
    name: defaultPlace.name,
    kind: defaultPlace.kind,
    address: defaultPlace.address,
  },
  guests: [
    {
      id: "guest-e2e",
      display_name_snapshot: "Maya Okafor",
      email_snapshot: "maya@example.com",
      phone_snapshot: null,
      suffix: "A",
    },
  ],
};

const defaultCharge = {
  id: "charge-e2e",
  name: "Monthly service charge",
  description: "Property services",
  amount: "25000.00",
  currency: "NGN",
  recurrence: "monthly",
  is_active: true,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
};

const defaultChargeActivity = {
  definition_id: defaultCharge.id,
  currency: "NGN",
  assignment_count: 0,
  active_assignment_count: 0,
  suspended_assignment_count: 0,
  ended_assignment_count: 0,
  schedule_count: 0,
  scheduled_schedule_count: 0,
  paid_schedule_count: 0,
  void_schedule_count: 0,
  partial_schedule_count: 0,
  billed_amount: "0.00",
  paid_amount: "0.00",
  outstanding_amount: "0.00",
  waived_amount: "0.00",
};

const defaultGate = {
  id: "gate-e2e",
  name: "Main Gate",
  slug: "main-gate",
  site_id: defaultSite.id,
  is_default: true,
  admin_ids: [admin.id],
  dependency_id: null,
  created_at: "2026-11-01T08:00:00Z",
  updated_at: "2026-11-08T07:00:00Z",
  gate_admins: [],
  dependencies: [],
};

const defaultEmployeeSecurityRole = {
  id: "role-employee-security",
  name: "Security officer",
  code: "security_officer",
  description: "Checks visitors and records checkpoint passages",
  audience: "employee",
  domain: "security",
  maintenance_categories: [],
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

const defaultEmployeeMaintenanceRole = {
  id: "role-employee-maintenance",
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

const defaultEmployee = {
  id: "employee-e2e",
  organization_id: "org-harbour",
  site_id: defaultSite.id,
  employee_number: "SEC-001",
  status: "active",
  started_at: "2026-01-01T00:00:00Z",
  ended_at: null,
  roles: [defaultEmployeeSecurityRole, defaultEmployeeMaintenanceRole],
  effective_permissions: [
    ...defaultEmployeeSecurityRole.permissions,
    ...defaultEmployeeMaintenanceRole.permissions,
  ],
  maintenance_categories: defaultEmployeeMaintenanceRole.maintenance_categories,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  user: {
    id: "user-employee-e2e",
    first_name: "Gate",
    last_name: "Guard",
    name: "Gate Guard",
    email: "guard@example.test",
    phone: null,
    address: null,
    location: null,
    is_active: true,
    email_verified_at: "2026-01-01T00:00:00Z",
    avatar_url: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
};

function resolveSessionUser(options: FixtureOptions) {
  if (options.sessionUser) return { ...user, ...options.sessionUser };
  if (options.role === "employee") {
    const employee = options.employees?.[0] || defaultEmployee;
    return { ...user, ...(employee.user as Json) };
  }
  return user;
}

function sessionPartyFor(sessionUser: Json) {
  const displayName =
    [sessionUser.first_name, sessionUser.last_name]
      .filter(Boolean)
      .join(" ") ||
    String(sessionUser.name || party.display_name);
  return {
    ...party,
    display_name: displayName,
    email: String(sessionUser.email || party.email),
  };
}

const defaultMaintenanceRequest = {
  id: "maintenance-e2e",
  site_id: defaultSite.id,
  place: { id: defaultPlace.id, name: defaultPlace.name },
  domain: "mixed_use",
  request_type: "request",
  category: "electrical",
  title: "Corridor light failure",
  description: "The second-floor corridor light is not working.",
  priority: "high",
  status: "assigned",
  assigned_to_employee: {
    id: defaultEmployee.id,
    user_id: defaultEmployee.user.id,
    display_name: defaultEmployee.user.name,
    email: defaultEmployee.user.email,
    avatar_url: null,
    employee_number: defaultEmployee.employee_number,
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
  created_at: "2026-12-20T09:00:00Z",
  updated_at: "2026-12-20T09:00:00Z",
  attachment_count: 0,
  attachment_thumbnail: null,
  activities: [],
};

function body(data: unknown) {
  return JSON.stringify({ success: true, data });
}

function paginated(items: Json[], page = 1, pageSize = 25) {
  return {
    items,
    page,
    page_size: pageSize,
    total: items.length,
    total_pages: items.length ? Math.ceil(items.length / pageSize) : 0,
    has_next: false,
    has_previous: false,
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
    body: body(data),
  });
}

function searchItems(items: Json[], search: string | null) {
  if (!search) return items;
  const query = search.toLowerCase();
  return items.filter((item) =>
    Object.values(item).some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(query),
    ),
  );
}

export async function seedSession(
  context: BrowserContext,
  options: FixtureOptions = {},
) {
  const slug = options.slug || vmsConfig.organizationSlug;
  const useCase = options.useCase || "mixed_use";
  const sessionUser = resolveSessionUser(options);
  const organization = makeOrganization({
    needsFirstSite: options.needsFirstSite ?? false,
    slug,
    useCase,
  });
  await context.addCookies([
    {
      name: "auth-token",
      value: "e2e-token",
      url: vmsConfig.webBaseURL,
      sameSite: "Lax",
    },
    {
      name: "auth-token",
      value: "e2e-token",
      url: vmsConfig.tenantURL(slug),
      sameSite: "Lax",
    },
    {
      name: "selected-organization",
      value: slug,
      url: vmsConfig.tenantURL(slug),
      sameSite: "Lax",
    },
  ]);
  await context.addInitScript(
    ({ organization, user, selectedSite }) => {
      // Auth persists browser-wide; tenant context is scoped to this tab.
      localStorage.setItem(
        "auth-storage",
        JSON.stringify({
          state: {
            user,
            token: "e2e-token",
            isAuthenticated: true,
            _hasHydrated: true,
          },
          version: 0,
        }),
      );
      sessionStorage.setItem(
        "app-storage",
        JSON.stringify({
          state: {
            selectedSite,
            organization,
            selectedResidency: null,
            branding: null,
          },
          version: 0,
        }),
      );
    },
    {
      organization,
      user: sessionUser,
      selectedSite: options.selectedSite || {
        id: defaultSite.id,
        name: defaultSite.name,
      },
    },
  );
  return vmsConfig.tenantURL(slug);
}

export function makeOrganization({
  needsFirstSite = false,
  slug = vmsConfig.organizationSlug,
  name = vmsConfig.organizationName,
  useCase = "mixed_use",
}: {
  needsFirstSite?: boolean;
  slug?: string;
  name?: string;
  useCase?: FixtureUseCase;
} = {}) {
  return {
    id: `org-${slug}`,
    name,
    slug,
    use_case: useCase,
    description: "Integrated E2E organization",
    needs_first_site: needsFirstSite,
    subscription: needsFirstSite ? null : { status: "active" },
  };
}

const ALL_USE_CASES: FixtureUseCase[] = [
  "residential",
  "commercial",
  "hospitality",
  "mixed_use",
];

interface FixtureModuleDefinition {
  key: string;
  label: string;
  description: string;
  useCases: FixtureUseCase[];
  defaultEnabled?: boolean;
}

/** Mirrors `MODULE_DEFINITIONS` so Site module and guide reads stay truthful. */
const SITE_MODULE_DEFINITIONS: FixtureModuleDefinition[] = [
  {
    key: "properties",
    label: "Property management",
    description: "Properties, buildings, floors and units or spaces.",
    useCases: ALL_USE_CASES,
  },
  {
    key: "people",
    label: "Parties & roles",
    description: "Owners, managers, tenants, residents, staff and guests.",
    useCases: ALL_USE_CASES,
  },
  {
    key: "billing",
    label: "Billing",
    description: "Charges, invoices, payments and balances.",
    useCases: ALL_USE_CASES,
  },
  {
    key: "access_control",
    label: "Access control",
    description: "Visitors, checkpoints and access records.",
    useCases: ALL_USE_CASES,
  },
  {
    key: "maintenance",
    label: "Maintenance",
    description: "Requests, assignment and status tracking.",
    useCases: ALL_USE_CASES,
  },
  {
    key: "service_requests",
    label: "Service requests",
    description:
      "Requests from people about a place, with domain-specific review and fulfilment.",
    useCases: ALL_USE_CASES,
  },
  {
    key: "communication",
    label: "Communication",
    description: "Announcements and property notifications.",
    useCases: ALL_USE_CASES,
  },
  {
    key: "forum",
    label: "Community forum",
    description: "Site discussions, replies and community collaboration.",
    useCases: ALL_USE_CASES,
  },
  {
    key: "documents",
    label: "Documents",
    description: "Agreements, receipts and operating records.",
    useCases: ALL_USE_CASES,
  },
  {
    key: "contractors",
    label: "Contractors",
    description: "Time-bound contractor access, permits and on-site records.",
    useCases: ALL_USE_CASES,
  },
  {
    key: "ai_assistant",
    label: "AI assistant",
    description:
      "Read-only assistant over authorized records and product guidance.",
    useCases: ALL_USE_CASES,
    defaultEnabled: false,
  },
  {
    key: "residential",
    label: "Residential operations",
    description: "Households, occupancy, leases and residential services.",
    useCases: ["residential", "mixed_use"],
  },
  {
    key: "commercial",
    label: "Commercial operations",
    description: "Business tenants, offices, shops and lease expiries.",
    useCases: ["commercial", "mixed_use"],
  },
  {
    key: "hospitality",
    label: "Hospitality operations",
    description: "Rooms, guests, stays and hotel billing.",
    useCases: ["hospitality", "mixed_use"],
  },
  {
    key: "leases",
    label: "Leases",
    description: "Agreement dates, rent, expiry and renewal state.",
    useCases: ["residential", "commercial", "mixed_use"],
  },
  {
    key: "reservations",
    label: "Reservations",
    description: "Bookings, availability and guest registration.",
    useCases: ["hospitality", "mixed_use"],
  },
  {
    key: "housekeeping",
    label: "Housekeeping",
    description: "Room readiness, cleaning state and assignments.",
    useCases: ["hospitality", "mixed_use"],
  },
  {
    key: "shared_facilities",
    label: "Shared facilities",
    description:
      "Bookable and maintainable facilities shared across domains.",
    useCases: ["mixed_use"],
  },
  {
    key: "expense_allocation",
    label: "Shared expense allocation",
    description: "Allocate consolidated expenses across mixed-use domains.",
    useCases: ["mixed_use"],
  },
];

const SPECIALIST_MODULES: Record<FixtureUseCase, string[]> = {
  residential: ["residential", "leases"],
  commercial: ["commercial", "leases"],
  hospitality: ["hospitality", "reservations", "housekeeping"],
  mixed_use: [
    "residential",
    "commercial",
    "hospitality",
    "leases",
    "reservations",
    "housekeeping",
    "shared_facilities",
    "expense_allocation",
  ],
};

/** Admin context module list, kept in step with `SITE_MODULE_DEFINITIONS`. */
function fixtureAdministrationModules(useCase: FixtureUseCase): string[] {
  return Array.from(
    new Set([
      "dashboard",
      "properties",
      "people",
      "check_in_out",
      "charges",
      "forums",
      "gates",
      "plugins",
      "integrations",
      "billing",
      "access_control",
      "maintenance",
      "service_requests",
      "communication",
      "forum",
      "documents",
      "contractors",
      ...(SPECIALIST_MODULES[useCase] ?? []),
    ]),
  );
}

export async function installCanonicalApi(
  page: Page,
  options: FixtureOptions = {},
) {
  const useCase = options.useCase || "mixed_use";
  const sessionUser = resolveSessionUser(options);
  const seededWorkspaceGuide: Record<string, { completedAt: string }> = {};
  if (!options.workspaceGuidePending) {
    const siteIds = new Set<string>(["site-harbour"]);
    for (const site of options.sites ?? []) {
      if (site?.id) siteIds.add(String(site.id));
    }
    for (const siteId of siteIds) {
      seededWorkspaceGuide[`site:${siteId}`] = {
        completedAt: "2026-01-01T00:00:00Z",
      };
      for (const guide of PAGE_GUIDES) {
        seededWorkspaceGuide[`site:${siteId}:module:${guide.id}`] = {
          completedAt: "2026-01-01T00:00:00Z",
        };
      }
    }
    seededWorkspaceGuide[
      `organization:${options.slug || vmsConfig.organizationSlug}`
    ] = { completedAt: "2026-01-01T00:00:00Z" };
  }
  const state = {
    authenticated: false,
    hasOrganizations: !options.emptyOrganizationIndex,
    role: options.role || ("admin" as Role),
    organization: makeOrganization({
      needsFirstSite: options.needsFirstSite ?? false,
      slug: options.slug || vmsConfig.organizationSlug,
      name: options.organizationName || vmsConfig.organizationName,
      useCase,
    }),
    places: [
      ...(options.places ||
        (options.needsFirstSite || options.emptyOrganizationIndex
          ? []
          : [{ ...defaultPlace, use_case: useCase }])),
    ],
    sites: [
      ...(options.sites ??
        (!options.needsFirstSite && !options.emptyOrganizationIndex
          ? [{ ...defaultSite, use_case: useCase }]
          : [])),
    ] as Json[],
    leases: [...(options.leases || [])],
    assignments: [...(options.assignments || [])],
    people: [] as Json[],
    relationships: [] as Json[],
    invitations: [...(options.invitations || [defaultInvitation])],
    charges: [...(options.charges || [defaultCharge])],
    chargeActivity: options.chargeActivity || defaultChargeActivity,
    transactions: [...(options.transactions || [])],
    gates: [...(options.gates || [defaultGate])],
    employees: [...(options.employees || [defaultEmployee])],
    employeeCredentials: [...(options.employeeCredentials || [])],
    employeeImports: [] as Json[],
    employeeEvents: [] as Json[],
    siteRoles: [
      ...(options.siteRoles || [
        defaultEmployeeSecurityRole,
        defaultEmployeeMaintenanceRole,
      ]),
    ],
    maintenanceRequests: [
      ...(options.maintenanceRequests || [defaultMaintenanceRequest]),
    ],
    checkpointOperators: [...(options.checkpointOperators || [])],
    staffMovementLogScope:
      options.staffMovementLogScope || ("assigned_gate" as const),
    staffPassages: [...(options.staffPassages || [])],
    plugins: [...(options.plugins || [])],
    integrations: [...(options.integrations || [])],
    knowledgeDocuments: [...(options.knowledgeDocuments || [])],
    userPreferences: (options.workspaceGuidePending
      ? {}
      : { "workspace-guide.v1": seededWorkspaceGuide }) as Record<
      string,
      unknown
    >,
    mutations: [] as string[],
  };

  const assistantUsage = {
    period_start: "2026-12-01T00:00:00Z",
    period_end: "2027-01-01T00:00:00Z",
    requests_used: 4,
    requests_limit: 300,
    remaining_requests: 296,
    tokens_used: 12000,
    tokens_limit: 250000,
    remaining_tokens: 238000,
  };
  const assistantEntitlement = {
    licensed: true,
    status: "active",
    source: "plan",
    reason: null,
    plan_id: "plan-e2e",
    plan_name: "Pro Plan",
    grace_ends_at: null,
  };
  const assistantAvailability = (management: boolean) => {
    const available = management && (options.assistant?.available ?? true);
    return {
      available,
      reason: available
        ? null
        : (options.assistant?.reason ??
          (management ? "module_disabled" : "workspace_unsupported")),
      module: "ai_assistant",
      workspace: management ? "site" : "organization",
      principal: management ? "site_admin" : null,
      module_enabled:
        management && (options.assistant?.module_enabled ?? available),
      entitled: management && (options.assistant?.entitled ?? available),
      provider_configured:
        management && (options.assistant?.provider_configured ?? available),
      usage: available ? assistantUsage : null,
      entitlement: available ? assistantEntitlement : null,
    };
  };
  const invitedEmployeeProfile = options.invitedEmployee
    ? {
        ...defaultEmployee.user,
        id: "user-invited-employee-e2e",
        first_name: "Adaeze",
        last_name: "Okafor",
        name: "Adaeze Okafor",
        email: "adaeze.okafor@example.test",
        phone: "+2348010000101",
        address: null,
        onboarded: false,
      }
    : null;

  // Verification and context resolution must agree on the user's Site grants.
  const managedSites = () =>
    invitedEmployeeProfile || state.role === "employee"
      ? []
      : state.sites.filter(
          (site) =>
            site.is_active !== false &&
            (options.siteAdminIds?.includes(String(site.id)) ??
              state.role === "admin"),
        );

  const siteById = (siteId: string | null) =>
    state.sites.find((site) => String(site.id) === String(siteId)) ??
    (String(defaultSite.id) === String(siteId) ? defaultSite : null);

  const siteActivationFor = (site: Json) => {
    const siteId = String(site.id);
    const siteUseCase = String(site.use_case ?? useCase) as FixtureUseCase;
    const enabled = new Set(fixtureAdministrationModules(siteUseCase));
    const measures: Array<{
      key: string;
      required?: string;
      count: number;
      firstAt: string | null;
    }> = [
      {
        key: "place",
        count: state.places.filter(
          (place) => String(place.site_id) === siteId,
        ).length,
        firstAt: "2026-11-08T04:20:00Z",
      },
      {
        key: "person",
        required: "people",
        count: state.relationships.length,
        firstAt: "2026-11-08T05:00:00Z",
      },
      {
        key: "access",
        required: "access_control",
        count: state.invitations.length,
        firstAt: "2026-11-08T06:00:00Z",
      },
      {
        key: "billing",
        required: "billing",
        count: state.charges.length,
        firstAt: "2026-11-01T00:00:00Z",
      },
      {
        key: "maintenance",
        required: "maintenance",
        count: state.maintenanceRequests.filter(
          (request) => String(request.site_id) === siteId,
        ).length,
        firstAt: "2026-11-08T07:00:00Z",
      },
    ].filter((measure) => !measure.required || enabled.has(measure.required));
    const milestones = measures.map(({ key, count, firstAt }) => ({
      key,
      complete: count > 0,
      count,
      first_at: count > 0 ? firstAt : null,
    }));
    return {
      site_id: siteId,
      site_slug: String(site.slug ?? ""),
      completed: milestones.filter((milestone) => milestone.complete).length,
      total: milestones.length,
      next_step:
        milestones.find((milestone) => !milestone.complete)?.key ?? null,
      milestones,
    };
  };

  const siteModulesFor = (site: Json) => {
    const siteUseCase = String(site.use_case ?? useCase) as FixtureUseCase;
    const enabled = new Set(fixtureAdministrationModules(siteUseCase));
    return {
      site_id: String(site.id),
      effective_use_case: siteUseCase,
      modules: SITE_MODULE_DEFINITIONS.filter((definition) =>
        definition.useCases.includes(siteUseCase),
      ).map((definition) => ({
        key: definition.key,
        label: definition.label,
        description: definition.description,
        enabled:
          definition.defaultEnabled === false
            ? false
            : enabled.has(definition.key),
        supported: true,
      })),
    };
  };

  const organizationActivation = () => {
    const milestones = [
      {
        key: "site",
        count: state.sites.length,
        firstAt: "2026-01-01T00:00:00Z",
      },
      {
        key: "place",
        count: state.places.length,
        firstAt: "2026-01-02T00:00:00Z",
      },
      {
        key: "manager",
        count: managedSites().length,
        firstAt: "2026-01-03T00:00:00Z",
      },
      {
        key: "occupant",
        count: state.people.length,
        firstAt: "2026-01-04T00:00:00Z",
      },
      {
        key: "invitation",
        count: state.invitations.length,
        firstAt: "2026-01-05T00:00:00Z",
      },
      {
        key: "charge",
        count: state.transactions.length,
        firstAt: "2026-01-06T00:00:00Z",
      },
    ].map(({ key, count, firstAt }) => ({
      key,
      complete: count > 0,
      count,
      first_at: count > 0 ? firstAt : null,
    }));
    return {
      organization_id: state.organization.id,
      organization_slug: state.organization.slug,
      completed: milestones.filter((milestone) => milestone.complete).length,
      total: milestones.length,
      next_step:
        milestones.find((milestone) => !milestone.complete)?.key ?? null,
      milestones,
    };
  };

  await page.route(`${vmsConfig.apiOrigin}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method();

    // Any request that carries an Authorization header is preflighted. Answer
    // the preflight the way the API does, otherwise the browser blocks the
    // real call before a route handler can fulfil it.
    if (method === "OPTIONS") {
      const origin = request.headers().origin;
      await route.fulfill({
        status: 204,
        headers: {
          ...(origin ? { "access-control-allow-origin": origin } : {}),
          "access-control-allow-credentials": "true",
          "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
          "access-control-allow-headers":
            request.headers()["access-control-request-headers"] || "*",
          "access-control-max-age": "600",
        },
      });
      return;
    }

    let payload: Json | null = null;
    if (method !== "GET" && method !== "HEAD") {
      try {
        payload = request.postDataJSON() as Json | null;
      } catch {
        // Multipart upload requests are parsed by their endpoint fixture.
      }
    }

    if (method === "GET" && path === "/auth/onboarding") {
      const token = url.searchParams.get("token") ?? "";
      const target = `${vmsConfig.tenantURL(state.organization.slug)}/auth/onboarding?token=${encodeURIComponent(token)}`;
      await route.fulfill({
        status: 302,
        headers: { location: target },
      });
      return;
    }
    if (method === "POST" && path === "/auth/onboard") {
      if (invitedEmployeeProfile) {
        Object.assign(invitedEmployeeProfile, payload || {}, {
          onboarded: true,
          phone: payload?.phone || invitedEmployeeProfile.phone,
          address: payload?.address || invitedEmployeeProfile.address,
        });
      }
      state.authenticated = true;
      state.mutations.push("auth.onboard");
      await page.context().addCookies([
        {
          name: "auth-token",
          value: "e2e-token",
          domain: `.${vmsConfig.baseDomain}`,
          path: "/",
          sameSite: "Lax",
        },
      ]);
      return fulfill(route, {
        user: invitedEmployeeProfile || sessionUser,
        token: "e2e-token",
      });
    }
    if (method === "POST" && path === "/auth/login") {
      if (options.loginErrorMessage) {
        const origin = request.headers().origin;
        await route.fulfill({
          status: 401,
          contentType: "application/json",
          headers: {
            ...(origin ? { "access-control-allow-origin": origin } : {}),
            "access-control-allow-credentials": "true",
          },
          body: JSON.stringify({
            success: false,
            message: options.loginErrorMessage,
          }),
        });
        return;
      }
      state.authenticated = true;
      await page.context().addCookies([
        {
          name: "auth-token",
          value: "e2e-token",
          domain: `.${vmsConfig.baseDomain}`,
          path: "/",
          sameSite: "Lax",
        },
      ]);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: {
          "set-cookie": `auth-token=e2e-token; Domain=.${vmsConfig.baseDomain}; Path=/; SameSite=Lax`,
        },
        body: body({ user: sessionUser, token: "e2e-token" }),
      });
      return;
    }
    if (method === "POST" && path === "/auth/register") {
      state.authenticated = true;
      await page.context().addCookies([
        {
          name: "auth-token",
          value: "e2e-token",
          domain: `.${vmsConfig.baseDomain}`,
          path: "/",
          sameSite: "Lax",
        },
      ]);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: {
          "set-cookie": `auth-token=e2e-token; Domain=.${vmsConfig.baseDomain}; Path=/; SameSite=Lax`,
        },
        body: body({ user: sessionUser, token: "e2e-token" }),
      });
      return;
    }
    if (method === "POST" && path === "/auth/logout") {
      state.authenticated = false;
      await fulfill(route, null);
      return;
    }
    if (method === "GET" && path === "/user/me") {
      return fulfill(route, { user: sessionUser });
    }
    if (method === "GET" && path === "/user/preference") {
      const key = url.searchParams.get("key") ?? "";
      return fulfill(route, {
        key,
        exists: Object.prototype.hasOwnProperty.call(
          state.userPreferences,
          key,
        ),
        value: state.userPreferences[key] ?? null,
      });
    }
    if (method === "PUT" && path === "/user/preference") {
      const key = String(payload?.key ?? "");
      state.userPreferences[key] = payload?.value ?? null;
      state.mutations.push("user.pwa_install_prompt.dismiss");
      return fulfill(route, {
        key,
        exists: true,
        value: payload?.value ?? null,
      });
    }
    if (method === "PUT" && path === "/user/me") {
      state.mutations.push("profile.update");
      return fulfill(route, { ...sessionUser, ...payload });
    }
    if (method === "GET" && path === "/auth/verify") {
      if (invitedEmployeeProfile) {
        return fulfill(route, {
          authenticated: true,
          user: invitedEmployeeProfile,
          organization: state.organization,
          party: null,
          admin: null,
          organizations: [state.organization],
          workspaces: [],
          site_workspaces: [],
          employee_workspaces: [
            {
              employee_id: defaultEmployee.id,
              employee_number: defaultEmployee.employee_number,
              status: defaultEmployee.status,
              site: state.sites[0] || defaultSite,
              roles: defaultEmployee.roles,
              effective_permissions: defaultEmployee.effective_permissions,
              maintenance_categories: defaultEmployee.maintenance_categories,
            },
          ],
        });
      }
      if (state.role === "employee") {
        const employee = state.employees[0] || defaultEmployee;
        const employeeSite =
          state.sites.find(
            (item) => String(item.id) === String(employee.site_id),
          ) ||
          state.sites[0] ||
          defaultSite;
        return fulfill(route, {
          authenticated: true,
          user: employee.user || sessionUser,
          organization: state.organization,
          party: null,
          admin: null,
          organizations: [state.organization],
          workspaces: [],
          site_workspaces: [],
          employee_workspaces: [
            {
              employee_id: employee.id,
              employee_number: employee.employee_number || null,
              status: employee.status || "active",
              site: employeeSite,
              roles: employee.roles || [],
              effective_permissions: employee.effective_permissions || [],
              maintenance_categories: employee.maintenance_categories || [],
            },
          ],
        });
      }
      const roleForContext =
        state.role === "member"
          ? "member"
          : state.role === "occupant"
            ? "resident"
            : state.role === "guest"
              ? "guest"
              : "admin";
      const sessionParty = sessionPartyFor(sessionUser as Json);
      return fulfill(route, {
        authenticated: true,
        user: sessionUser,
        organization: state.organization,
        party: sessionParty,
        admin: state.role === "admin" ? admin : null,
        organizations: [state.organization],
        workspaces: [
          {
            id: `workspace-${roleForContext}`,
            organization_id: state.organization.id,
            role: roleForContext,
            status: "active",
            effective_from: null,
            effective_to: null,
            created_at: "2026-01-01T00:00:00Z",
            updated_at: "2026-01-01T00:00:00Z",
            party: sessionParty,
            place: state.places[0],
          },
        ],
        site_workspaces: managedSites().map((site) => ({
          assignment_id: `site-admin-${site.id}`,
          role: "site_admin",
          site,
          effective_permissions: ["*"],
        })),
      });
    }
    if (method === "GET" && path === "/admin/me") {
      // Only an administratorship carries the super-admin role. A member,
      // occupant or guest reached through a Place relationship keeps the
      // profile but must never inherit administration grants.
      if (state.role === "admin") {
        return fulfill(route, { ...admin, effective_permissions: ["*"] });
      }
      return fulfill(route, {
        ...admin,
        role: memberRole,
        role_id: memberRole.id,
        roles: [memberRole],
        role_ids: [memberRole.id],
        permissions: null,
        effective_permissions: ["profile.show"],
      });
    }
    if (method === "GET" && path === "/organizations/me") {
      return fulfill(route, state.hasOrganizations ? [state.organization] : []);
    }
    const currentOrganizationMatch = path.match(/^\/organizations\/([^/]+)$/);
    if (method === "GET" && currentOrganizationMatch) {
      if (currentOrganizationMatch[1] === state.organization.slug) {
        if (options.organizationAccessDenied) {
          return fulfill(
            route,
            { message: "You are not a member of this organization." },
            403,
          );
        }
        return fulfill(route, state.organization);
      }
      return fulfill(route, { message: "Organization not found" }, 404);
    }
    if (method === "GET" && path.startsWith("/organizations/check-slug/")) {
      return fulfill(route, { exists: false });
    }
    if (method === "POST" && path === "/organizations/create") {
      state.mutations.push("organization.create");
      state.hasOrganizations = true;
      state.organization = makeOrganization({
        needsFirstSite: true,
        slug: String(payload?.slug || "e2e-organization"),
        name: String(payload?.name || "E2E Organization"),
      });
      await page.context().addCookies([
        {
          name: "selected-organization",
          value: state.organization.slug,
          domain: `.${vmsConfig.baseDomain}`,
          path: "/",
          sameSite: "Lax",
        },
      ]);
      return fulfill(route, state.organization);
    }
    const organizationSitesMatch = path.match(
      /^\/organizations\/([^/]+)\/sites$/,
    );
    if (organizationSitesMatch && method === "GET") {
      return fulfill(route, state.sites);
    }
    if (organizationSitesMatch && method === "POST") {
      state.mutations.push("organization.site.create");
      const now = "2026-12-08T00:00:00Z";
      const site = {
        id: `site-${state.sites.length + 1}`,
        organization_id: state.organization.id,
        parent_site_id: payload?.parent_site_id || null,
        name: String(payload?.name || "E2E Site"),
        slug: String(payload?.name || "e2e-site")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-"),
        use_case: String(payload?.use_case || "mixed_use"),
        description: String(payload?.description || ""),
        address: String(payload?.address || ""),
        timezone: String(payload?.timezone || "Africa/Lagos"),
        notification_settings: {
          maintenance_updates: true,
          resident_announcements: true,
          emergency_alerts: true,
          visitor_arrivals: true,
          weekly_operations_summary: false,
        },
        is_active: true,
        created_at: now,
        updated_at: now,
        site_admin: {
          assignment_id: "site-admin-e2e",
          user: {
            id: user.id,
            email: String(payload?.admin_email || user.email),
            first_name: user.first_name,
            last_name: user.last_name,
          },
        },
        onboarding_email: "not_required",
        user_created: false,
      };
      state.sites.push(site);
      state.organization.needs_first_site = false;
      state.places = [
        {
          ...defaultPlace,
          id: `place-${site.id}`,
          name: site.name,
          slug: site.slug,
          use_case: site.use_case,
          description: site.description,
          address: site.address,
        },
      ];
      return fulfill(route, site);
    }
    if (method === "GET" && path === "/subscription/plans") {
      return fulfill(route, [
        {
          id: "free-plan",
          name: "Free",
          description: "Start operating",
          currency: "NGN",
          price_monthly: 0,
          price_yearly: 0,
          trial_days: 0,
          is_active: true,
          sort_order: 1,
          features: { Properties: true, People: true },
        },
      ]);
    }
    if (method === "POST" && path === "/organizations/subscribe") {
      state.mutations.push("organization.subscribe");
      state.organization.subscription = { status: "active" };
      return fulfill(route, {
        id: "subscription-e2e",
        plan_id: String(payload?.plan_id || "free-plan"),
        status: "active",
      });
    }
    if (
      method === "GET" &&
      path === `/organizations/${state.organization.slug}`
    ) {
      return fulfill(route, state.organization);
    }
    if (
      method === "GET" &&
      path === `/organizations/${state.organization.slug}/activation`
    ) {
      return fulfill(route, organizationActivation());
    }
    if (
      method === "GET" &&
      path === `/organizations/${state.organization.slug}/sites`
    ) {
      return fulfill(
        route,
        state.sites.map((site) => ({
          ...site,
          organization_id: state.organization.id,
          parent_site_id: site.parent_site_id ?? null,
          parent_site_name: null,
          description: site.description ?? null,
          place_count: state.places.filter(
            (place) => String(place.site_id) === String(site.id),
          ).length,
          child_site_count: 0,
          created_at: site.created_at ?? "2026-01-01T00:00:00Z",
          updated_at: site.updated_at ?? "2026-01-01T00:00:00Z",
        })),
      );
    }
    if (method === "GET" && path === "/organizations/subscription/current") {
      return fulfill(route, state.organization.subscription);
    }
    if (method === "GET" && path === "/catalog/use-cases") {
      return fulfill(route, {
        contract_version: "vmscore.context/v2",
        use_cases: [
          {
            value: "mixed_use",
            label: "Mixed use",
            modules: [],
            module_groups: [],
          },
        ],
        building_types: [
          { value: "residential", label: "Residential", kinds: ["building"] },
          { value: "commercial", label: "Commercial", kinds: ["building"] },
        ],
        structure_kinds: [
          { value: "building", label: "Building" },
          { value: "unit", label: "Unit" },
          { value: "room", label: "Room" },
          { value: "space", label: "Space" },
        ],
        common_modules: ["dashboard", "properties", "people", "check_in_out"],
        module_groups: [],
        specialist_groups: [],
      });
    }
    if (method === "GET" && path === "/locations/autocomplete") {
      return fulfill(route, [
        {
          provider_reference: "here:af:streetsection:e2e-marina-road",
          formatted_address: "12 Marina Road, Lagos, Nigeria",
          main_text: "12 Marina Road",
          secondary_text: "Lagos, Nigeria",
          result_type: "houseNumber",
          provider: "here",
        },
      ]);
    }
    if (method === "GET" && path === "/locations/resolve") {
      return fulfill(route, {
        formatted_address: "12 Marina Road, Lagos, Nigeria",
        address_components: {
          address_line_1: "12 Marina Road",
          locality: "Lagos",
          country_code: "NG",
        },
        coordinates: { latitude: 6.4541, longitude: 3.3947 },
        verification_status: "verified",
        source: "here",
        resolved_at: "2026-12-09T08:00:00Z",
        provider_reference: "here:af:streetsection:e2e-marina-road",
      });
    }
    if (
      method === "POST" &&
      path === `/organizations/${state.organization.slug}/sites`
    ) {
      state.mutations.push("site.create");
      return fulfill(route, {
        id: "site-e2e-created",
        organization_id: state.organization.id,
        name: String(payload?.name || "New Site"),
        slug: "new-site",
        use_case: String(payload?.use_case || "mixed_use"),
        address: String(payload?.address || ""),
        location: null,
        timezone: String(payload?.timezone || "Africa/Lagos"),
        is_active: true,
        notification_settings: {},
        created_at: "2026-12-09T08:00:00Z",
        updated_at: "2026-12-09T08:00:00Z",
        site_admin: null,
        onboarding_email: "queued",
        user_created: false,
      });
    }
    if (method === "GET" && path === "/workspace/context") {
      const requestedSiteId = url.searchParams.get("site_id");
      const grants = managedSites();
      const site = requestedSiteId
        ? grants.find((item) => item.id === requestedSiteId)
        : grants[0];
      const management = !!site;
      const employee =
        !management && state.role === "employee"
          ? state.employees[0] || defaultEmployee
          : null;
      const employeeSite = employee
        ? state.sites.find(
            (item) =>
              String(item.id) === String(requestedSiteId || employee.site_id),
          ) ||
          state.sites[0] ||
          defaultSite
        : null;
      const memberPlace =
        !management && !employee
          ? state.places.find(
              (place) =>
                String(place.site_id) === String(requestedSiteId) ||
                (requestedSiteId === null &&
                  String(place.site_id) === String(state.sites[0]?.id)),
            ) ||
            state.places[0] ||
            null
          : null;
      const memberSite =
        !management && !employee && memberPlace
          ? state.sites.find(
              (item) => String(item.id) === String(memberPlace.site_id),
            ) || null
          : null;
      const contextSite = site || employeeSite || memberSite;
      const effectiveUseCase = String(contextSite?.use_case ?? useCase);
      const membership = !management && !employee && Boolean(memberSite && memberPlace);
      const contextModules =
        management || membership
          ? fixtureAdministrationModules(effectiveUseCase as FixtureUseCase)
          : employee
            ? ["access_control", "maintenance"]
            : [];
      const moduleDetails = SITE_MODULE_DEFINITIONS.filter(
        (definition) =>
          definition.defaultEnabled !== false &&
          definition.useCases.includes(effectiveUseCase as FixtureUseCase) &&
          contextModules.includes(definition.key),
      )
        .map(({ key, label, description }) => ({ key, label, description }))
        .sort((left, right) => left.key.localeCompare(right.key));
      return fulfill(route, {
        contract_version: "vmscore.context/v2",
        organization_id: state.organization.id,
        organization_use_case: state.organization.use_case,
        effective_use_case: effectiveUseCase,
        site_id: contextSite?.id ?? null,
        site_slug: contextSite?.slug ?? null,
        site_timezone: contextSite?.timezone ?? null,
        place_id: membership ? memberPlace?.id ?? null : null,
        context_scope: management
          ? "administration"
          : employee
            ? "employee"
            : membership
              ? "membership"
              : "organization",
        modules: contextModules,
        module_groups: [],
        module_details: moduleDetails,
        management: {
          mode: management ? "local" : "none",
          management_required: true,
          is_administrator: management,
          site_admin_id: management && site ? `site-admin-${site.id}` : null,
          selected_site: site ?? null,
          authoritative_site: site ?? null,
          administrators: [],
          roles: management ? [role] : [],
          effective_permissions: management ? ["*"] : [],
        },
        ...(employee
          ? {
              roles: employee.roles || [],
              effective_permissions: employee.effective_permissions || [],
            }
          : {}),
        active_plugins: [],
        assistant: assistantAvailability(management),
      });
    }
    const siteActivationMatch = path.match(
      /^\/admin\/sites\/([^/]+)\/activation$/,
    );
    if (siteActivationMatch && method === "GET") {
      const site = siteById(siteActivationMatch[1]);
      if (!site) return fulfill(route, { detail: "Site not found" }, 404);
      return fulfill(route, siteActivationFor(site));
    }
    const siteModulesMatch = path.match(/^\/admin\/sites\/([^/]+)\/modules$/);
    if (siteModulesMatch && method === "GET") {
      const site = siteById(siteModulesMatch[1]);
      if (!site) return fulfill(route, { detail: "Site not found" }, 404);
      return fulfill(route, siteModulesFor(site));
    }
    if (method === "GET" && path === "/admin/ai-assistant/availability") {
      return fulfill(route, assistantAvailability(state.role === "admin"));
    }
    if (method === "GET" && path === "/admin/organization/ai-assistant/usage") {
      return fulfill(route, {
        organization_id: state.organization.id,
        module: "ai_assistant",
        entitled: true,
        provider_configured: true,
        entitlement: assistantEntitlement,
        usage: assistantUsage,
        rate_limits: {
          user_requests_per_minute: 10,
          organization_requests_per_minute: 60,
          window_seconds: 60,
        },
      });
    }
    if (method === "GET" && path === "/admin/dashboard") {
      return fulfill(route, {
        metrics: {
          total_places: state.places.length,
          total_parties: 28,
          active_relationships: 20,
          active_visit_authorizations: 8,
          pending_visit_authorizations: state.invitations.filter(
            (item) => item.status === "requested",
          ).length,
          active_visit_sessions: 5,
          active_checkpoint_presences: 5,
          checkpoint_events_today: 17,
        },
        root_places: state.places.filter((place) => !place.parent_id),
        recent_visit_authorizations: state.invitations,
        recent_checkpoint_events: [],
      });
    }
    if (method === "GET" && path === "/admin/analytics/summary") {
      // Deterministic 30-day series in the real AnalyticsSummary shape, so the
      // dashboard chart and the analytics studio both exercise real data.
      const start = new Date("2026-10-10T00:00:00Z").getTime();
      const series = (base: number) =>
        Array.from({ length: 30 }, (_, index) => ({
          date: new Date(start + index * 86_400_000).toISOString().slice(0, 10),
          count: base + (index % 4),
        }));
      return fulfill(route, {
        total_places: state.places.length,
        total_parties: 28,
        total_relationships: 11,
        total_active_relationships: 9,
        total_visit_authorizations: 8,
        total_visit_sessions: 5,
        total_checkpoint_events: 96,
        total_checkpoint_events_allowed: 84,
        total_checkpoint_events_denied: 12,
        total_active_presences: 3,
        total_admins: 2,
        total_roles: 3,
        time_series: {
          places: series(1),
          parties: series(0),
          relationships: series(0),
          visit_authorizations: series(1),
          visit_sessions: series(0),
          checkpoint_events: series(2),
          allowed_passages: series(2),
          denied_passages: series(0),
        },
      });
    }
    if (method === "GET" && path === "/admin/analytics/query") {
      // Server-shaped analytics query: the window, the bucket and the previous
      // window's totals are all decided here, never in the page.
      const metrics = (url.searchParams.get("metrics") || "places,parties")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
      const days = Number(url.searchParams.get("days") || 14);
      const groupBy =
        url.searchParams.get("group_by") === "week" ? "week" : "day";
      const window = analyticsDays(metrics, 60).slice(-days);
      const previousWindow = analyticsDays(metrics, 60).slice(-days * 2, -days);
      const bucket = (
        points: { date: string; values: Record<string, number> }[],
      ) => {
        if (groupBy === "day") return points;
        const weeks = new Map<string, Record<string, number>>();
        for (const point of points) {
          const date = new Date(`${point.date}T00:00:00Z`);
          const offset = (date.getUTCDay() + 6) % 7;
          date.setUTCDate(date.getUTCDate() - offset);
          const key = date.toISOString().slice(0, 10);
          const current = weeks.get(key) ?? {};
          for (const [metric, value] of Object.entries(point.values)) {
            current[metric] = (current[metric] ?? 0) + value;
          }
          weeks.set(key, current);
        }
        return Array.from(weeks.entries())
          .sort(([left], [right]) => left.localeCompare(right))
          .map(([date, values]) => ({ date, values }));
      };
      const sum = (points: { values: Record<string, number> }[]) =>
        Object.fromEntries(
          metrics.map((metric) => [
            metric,
            points.reduce(
              (total, point) => total + (point.values[metric] ?? 0),
              0,
            ),
          ]),
        );
      const site = state.sites[0] || defaultSite;
      return fulfill(route, {
        site_id: site.id,
        site_name: site.name,
        generated_at: "2026-11-08T08:00:00Z",
        days,
        group_by: groupBy,
        metrics,
        points: bucket(window),
        totals: sum(window),
        previous_totals: sum(previousWindow),
        recorded_days: window.length,
      });
    }
    if (method === "GET" && path === "/admin/analytics/drilldown") {
      const metric = url.searchParams.get("metric") || "places";
      const date = url.searchParams.get("date") || "2026-11-08";
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const pageSize = Number(url.searchParams.get("page_size") || 10);
      const noun = ANALYTICS_NOUNS[metric] ?? "Record";
      const total = (ANALYTICS_SEED[metric] ?? 0) + 4;
      const start = (pageNumber - 1) * pageSize;
      const items = Array.from(
        { length: Math.max(0, Math.min(pageSize, total - start)) },
        (_, offset) => {
          const ordinal = start + offset + 1;
          return {
            id: `${metric}-${ordinal}`,
            occurred_at: `${date}T${String(8 + (ordinal % 9)).padStart(2, "0")}:15:00Z`,
            title: `${noun} ${ordinal}`,
            subtitle: `${defaultPlace.name} · ${date}`,
            place_name: defaultPlace.name,
            party_name: "Ada Payer",
            status: metric === "denied_passages" ? "denied" : "recorded",
          };
        },
      );
      return fulfill(route, {
        metric,
        date,
        total,
        items,
        page: pageNumber,
        page_size: pageSize,
        has_next: start + items.length < total,
      });
    }
    if (method === "GET" && path === "/admin/analytics/insights") {
      // Preview insights in the real response shape: baseline, ranked findings,
      // anomalies, projection and method, all labelled as interpretation.
      const metrics = (url.searchParams.get("metrics") || "places,parties")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
      const days = Number(url.searchParams.get("days") || 14);
      const observedDays = analyticsDays(metrics, 60).slice(-days);
      const previousDays = analyticsDays(metrics, 60).slice(-days * 2, -days);
      const site = state.sites[0] || defaultSite;
      const observedSeries = metrics.flatMap((metric) =>
        observedDays.map((point) => ({
          metric,
          date: point.date,
          value: point.values[metric],
        })),
      );
      const observedTotals = Object.fromEntries(
        metrics.map((metric) => [
          metric,
          observedDays.reduce(
            (total, point) => total + point.values[metric],
            0,
          ),
        ]),
      );
      const baselineTotals = Object.fromEntries(
        metrics.map((metric) => [
          metric,
          previousDays.reduce(
            (total, point) => total + point.values[metric],
            0,
          ),
        ]),
      );
      const peak = [...observedDays].sort(
        (left, right) => right.values[metrics[0]] - left.values[metrics[0]],
      )[0];
      const anomalyMetric = metrics.includes("denied_passages")
        ? "denied_passages"
        : metrics[0];
      const anomalyDate = peak?.date ?? "2026-11-08";
      const anomalyValue = peak?.values[anomalyMetric] ?? 3;
      const forecast = metrics.flatMap((metric) =>
        Array.from({ length: 7 }, (_, index) => {
          const value = (observedDays.at(-1)?.values[metric] ?? 1) + index;
          return {
            metric,
            date: new Date(
              new Date("2026-11-08T00:00:00Z").getTime() +
                (index + 1) * 86_400_000,
            )
              .toISOString()
              .slice(0, 10),
            value,
            lower: Math.max(0, value - 2),
            upper: value + 2,
          };
        }),
      );
      return fulfill(route, {
        site_id: site.id,
        site_name: site.name,
        generated_at: "2026-11-08T08:00:00Z",
        days,
        metrics,
        engine: "heuristic-preview",
        is_preview: true,
        baseline: {
          days,
          label: `previous ${days} days`,
          note: "Compared against the equally sized window immediately before the current lookback.",
        },
        insights: [
          {
            id: `anomaly:${anomalyMetric}:${anomalyDate}`,
            category: "anomaly",
            severity: "warning",
            metric: anomalyMetric,
            title: `${anomalyMetric.replace(/_/g, " ")} spiked on ${anomalyDate}`,
            takeaway: `${anomalyValue} recorded on ${anomalyDate} against a 1.5/day baseline. Check the operator queue before treating this as a policy change.`,
            direction: "up",
            change_pct: 120,
            confidence: 0.82,
            observed_total: observedTotals[anomalyMetric] ?? 0,
            baseline_total: baselineTotals[anomalyMetric] ?? 0,
            window_days: days,
            driver: {
              label: `${anomalyMetric.replace(/_/g, " ")} on ${anomalyDate}`,
              detail: `${anomalyValue} observed vs 1.5 expected (z 2.4)`,
            },
            evidence: [
              { date: anomalyDate, value: anomalyValue, expected: 1.5 },
            ],
          },
          {
            id: `shift:${metrics[0]}`,
            category: "shift",
            severity: "info",
            metric: metrics[0],
            title: `${metrics[0].replace(/_/g, " ")} up 18% against the previous ${days} days`,
            takeaway: `${observedTotals[metrics[0]] ?? 0} in this window against ${baselineTotals[metrics[0]] ?? 0} before it.`,
            direction: "up",
            change_pct: 18,
            confidence: 0.71,
            observed_total: observedTotals[metrics[0]] ?? 0,
            baseline_total: baselineTotals[metrics[0]] ?? 0,
            window_days: days,
            driver: {
              label: `${metrics[0]} window total`,
              detail: `${observedTotals[metrics[0]] ?? 0} observed vs ${baselineTotals[metrics[0]] ?? 0} in the baseline`,
            },
            evidence: [],
          },
        ],
        anomalies: [
          {
            metric: anomalyMetric,
            date: anomalyDate,
            value: anomalyValue,
            expected: 1.5,
            z_score: 2.4,
            severity: "warning",
          },
        ],
        forecast,
        observed_series: observedSeries,
        observed_totals: observedTotals,
        baseline_totals: baselineTotals,
        suggested_questions: [
          `Why did ${anomalyMetric.replace(/_/g, " ")} change in this window?`,
          "Which days drive most of the volume?",
        ],
        method: {
          summary:
            "Baseline comparison, z-score anomaly detection and a linear projection over the Site-scoped series.",
          model: "No language model is applied yet",
          limitations: [
            "Counts only: no causal analysis of why a signal moved.",
            "Projections assume the recent trend continues linearly.",
            "Confidence reflects coverage and volatility, not model certainty.",
          ],
        },
      });
    }
    if (method === "GET" && path === "/admin/operations/attention") {
      const site = state.sites[0] || defaultSite;
      return fulfill(route, {
        site_id: site.id,
        site_name: site.name,
        generated_at: "2026-11-08T08:00:00Z",
        total: 4,
        categories: [
          {
            kind: "billing",
            count: 3,
            items: [
              {
                code: "billing.charge_overdue",
                kind: "billing",
                subject_type: "charge_schedule",
                subject_id: "charge-overdue",
                site_id: site.id,
                place_id: defaultPlace.id,
                place_name: defaultPlace.name,
                party_name: "Ada Payer",
                due_at: "2026-11-01T09:00:00Z",
                amount: "250.00",
                currency: "NGN",
              },
            ],
          },
          {
            kind: "maintenance",
            count: 1,
            items: [
              {
                code: "maintenance.past_due",
                kind: "maintenance",
                subject_type: "maintenance_request",
                subject_id: "work-order-1",
                site_id: site.id,
                place_id: defaultPlace.id,
                place_name: defaultPlace.name,
                domain: "mixed_use",
                due_at: "2026-11-06T09:00:00Z",
              },
            ],
          },
        ],
      });
    }
    if (path === "/admin/places" && method === "GET") {
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const pageSize = Number(url.searchParams.get("page_size") || 10);
      let matches = searchItems(state.places, url.searchParams.get("search"));
      const kind = url.searchParams.get("kind");
      if (kind) matches = matches.filter((place) => place.kind === kind);
      const active = url.searchParams.get("is_active");
      if (active !== null) {
        matches = matches.filter((place) => String(place.is_active) === active);
      }
      if (url.searchParams.get("root_only") === "true") {
        matches = matches.filter((place) => !place.parent_id);
      }
      return fulfill(route, {
        ...paginated(matches, pageNumber, pageSize),
        items: matches.slice(
          (pageNumber - 1) * pageSize,
          pageNumber * pageSize,
        ),
      });
    }
    if (path === "/admin/places/tree" && method === "GET") {
      return fulfill(
        route,
        state.places.map((place) => ({ ...place, children: [] })),
      );
    }
    if (path === "/admin/leases" && method === "GET") {
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const pageSize = Number(url.searchParams.get("page_size") || 100);
      let matches = searchItems(state.leases, url.searchParams.get("search"));
      const status = url.searchParams.get("status");
      if (status) {
        matches = matches.filter((lease) => lease.status === status);
      }
      return fulfill(route, {
        ...paginated(matches, pageNumber, pageSize),
        items: matches.slice(
          (pageNumber - 1) * pageSize,
          pageNumber * pageSize,
        ),
      });
    }
    if (path === "/admin/places" && method === "POST") {
      state.mutations.push("place.create");
      const created = {
        ...defaultPlace,
        ...payload,
        id: `place-${state.places.length + 1}`,
        site_id: String(payload?.site_id || defaultSite.id),
        parent_id: payload?.parent_id || null,
        name: String(payload?.name || "New Place"),
        slug: String(payload?.name || "new-place")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-"),
        kind: String(payload?.kind || "site"),
        address: String(payload?.address || ""),
        description: String(payload?.description || ""),
        ancestors: [],
        children: [],
      };
      state.places.push(created);
      if (state.organization.needs_first_site) {
        state.organization.needs_first_site = false;
      }
      return fulfill(route, created);
    }
    const placeMatch = path.match(/^\/admin\/places\/([^/]+)$/);
    if (placeMatch && method === "GET") {
      const found = state.places.find((place) => place.id === placeMatch[1]);
      return fulfill(
        route,
        found ? { ...found, ancestors: [], children: [] } : null,
      );
    }
    if (placeMatch && method === "PATCH") {
      state.mutations.push("place.update");
      const found = state.places.find((place) => place.id === placeMatch[1]);
      if (found) Object.assign(found, payload);
      return fulfill(route, found);
    }
    const adminSiteMatch = path.match(/^\/admin\/sites\/([^/]+)$/);
    if (adminSiteMatch && method === "GET") {
      const site =
        state.sites.find((item) => item.id === adminSiteMatch[1]) ||
        defaultSite;
      return fulfill(route, {
        ...site,
        location: null,
        notification_settings: {
          maintenance_updates: true,
          resident_announcements: true,
          emergency_alerts: true,
          visitor_arrivals: true,
          weekly_operations_summary: false,
        },
        credential_prefixes: {
          invitation: "INV",
          party_badge: "BDG",
          contractor_permit: "PER",
          employee_badge: "EMP",
        },
        ancestors: [],
        child_sites: [],
        places: [],
      });
    }
    if (adminSiteMatch && method === "PATCH") {
      state.mutations.push("site.configuration.update");
      const site = state.sites.find((item) => item.id === adminSiteMatch[1]);
      if (site) Object.assign(site, payload);
      return fulfill(route, site || { ...defaultSite, ...payload });
    }
    const sitePeopleMatch = path.match(/^\/admin\/sites\/([^/]+)\/people$/);
    if (sitePeopleMatch && method === "GET") {
      return fulfill(route, {
        site:
          state.sites.find((site) => site.id === sitePeopleMatch[1]) ||
          defaultSite,
        effective_use_case: "mixed_use",
        people: state.people,
      });
    }
    if (sitePeopleMatch && method === "POST") {
      state.mutations.push("place.person.add");
      const targetPlace = state.places.find(
        (item) => item.id === payload?.place_id,
      );
      const personId = `party-e2e-${state.people.length + 1}`;
      const person = {
        assignment_id: `assignment-${personId}`,
        party: {
          id: personId,
          kind: "person",
          display_name: String(payload?.display_name || "New Party"),
          email: String(payload?.email || ""),
          is_active: true,
        },
        role: String(payload?.role || "resident"),
        is_super_admin: false,
        status: "active",
        source: "occupancy",
        place: targetPlace || defaultPlace,
      };
      state.people.push(person);
      const relationship = {
        id: `relationship-${state.relationships.length + 1}`,
        place_id: payload?.place_id,
        party_id: personId,
        role: person.role,
        status: "active",
        party: {
          ...person.party,
          organization_id: state.organization.id,
          user_id: null,
        },
        place: targetPlace || defaultPlace,
      };
      state.relationships.push(relationship);
      return fulfill(route, {
        assignment_id: person.assignment_id,
        role: person.role,
        is_super_admin: false,
        status: "active",
        party: relationship.party,
        place: relationship.place,
        onboarding_email: "queued",
        user_created: true,
      });
    }
    const peopleMatch = path.match(/^\/admin\/places\/([^/]+)\/people$/);
    if (peopleMatch && method === "GET") {
      const place = state.places.find((item) => item.id === peopleMatch[1]);
      return fulfill(route, {
        place,
        effective_use_case: "mixed_use",
        administrators: [
          {
            assignment_id: "admin-e2e",
            party,
            role: "super_admin",
            is_super_admin: true,
            status: "active",
            source: "administration",
          },
        ],
        occupants: state.people,
      });
    }
    const addPersonMatch = path.match(/^\/admin\/places\/([^/]+)\/parties$/);
    if (addPersonMatch && method === "POST") {
      state.mutations.push("place.person.add");
      const newPerson = {
        assignment_id: "person-e2e",
        party: {
          id: "person-e2e",
          kind: "person",
          display_name: String(payload?.display_name || "New Person"),
          email: String(payload?.email || ""),
          is_active: true,
        },
        role: String(payload?.role || "resident"),
        is_super_admin: false,
        status: "active",
        source: "occupancy",
      };
      state.people.push(newPerson);
      return fulfill(route, {
        assignment_id: "person-e2e",
        role: String(payload?.role || "resident"),
        is_super_admin: false,
        status: "active",
        party: {
          id: "person-e2e",
          kind: "person",
          display_name: String(payload?.display_name || "New Person"),
          email: String(payload?.email || ""),
          is_active: true,
          organization_id: state.organization.id,
          user_id: null,
        },
        place: state.places[0],
        onboarding_email: "queued",
        user_created: true,
      });
    }
    if (path.endsWith("/move") && method === "POST") {
      state.mutations.push("place.move");
      return fulfill(route, state.places[0]);
    }
    if (path === "/admin/place-relationships" && method === "GET") {
      const placeId = url.searchParams.get("place_id");
      const status = url.searchParams.get("status");
      const role = url.searchParams.get("role");
      const relationships = state.relationships.filter(
        (item) =>
          (!placeId || item.place_id === placeId) &&
          (!status || item.status === status) &&
          (!role || item.role === role),
      );
      return fulfill(route, paginated(relationships));
    }
    if (path === "/admin/place-relationships" && method === "POST") {
      state.mutations.push("place.relationship.create");
      const targetPlace = state.places.find(
        (item) => item.id === payload?.place_id,
      );
      const relationship = {
        id: `relationship-${state.relationships.length + 1}`,
        place_id: payload?.place_id,
        party_id: payload?.party_id,
        role: payload?.role || "resident",
        status: payload?.status || "active",
        party: {
          id: payload?.party_id,
          kind: "person",
          display_name: "Synthetic E2E Party",
          email: "party.e2e@example.com",
          is_active: true,
        },
        place: targetPlace || defaultPlace,
      };
      state.relationships.push(relationship);
      return fulfill(route, relationship);
    }
    if (
      (path.endsWith("/archive") || path.endsWith("/activate")) &&
      method === "POST"
    ) {
      state.mutations.push(
        path.endsWith("/archive") ? "place.archive" : "place.activate",
      );
      return fulfill(route, state.places[0]);
    }
    if (method === "GET" && path === "/admin/visit-authorizations") {
      return fulfill(route, paginated(state.invitations));
    }
    const invitationMatch = path.match(
      /^\/admin\/visit-authorizations\/([^/]+)\/(approve|decline|revoke)$/,
    );
    if (invitationMatch && method === "POST") {
      state.mutations.push(`invitation.${invitationMatch[2]}`);
      const invitation = state.invitations.find(
        (item) => item.id === invitationMatch[1],
      );
      if (invitation) {
        invitation.status =
          invitationMatch[2] === "approve" ? "approved" : "declined";
      }
      return fulfill(route, invitation);
    }
    if (method === "GET" && path === "/admin/charges/definitions") {
      return fulfill(route, paginated(state.charges));
    }
    if (method === "POST" && path === "/admin/charges/definitions") {
      state.mutations.push("charge.definition.create");
      const charge = {
        ...defaultCharge,
        id: `charge-${state.charges.length + 1}`,
        ...payload,
      };
      state.charges.push(charge);
      return fulfill(route, charge);
    }
    const chargeDefinitionMatch = path.match(
      /^\/admin\/charges\/definitions\/([^/]+)$/,
    );
    const chargeActivityMatch = path.match(
      /^\/admin\/charges\/definitions\/([^/]+)\/activity$/,
    );
    if (method === "GET" && chargeActivityMatch) {
      return fulfill(route, {
        ...(state.chargeActivity as Json),
        definition_id: chargeActivityMatch[1],
      });
    }
    if (method === "GET" && chargeDefinitionMatch) {
      // The definition route opens right after creation, so the register must
      // be able to read back what it just wrote.
      const id = chargeDefinitionMatch[1];
      const charge =
        state.charges.find((item) => item.id === id) ??
        ({ ...defaultCharge, id } as Json);
      return fulfill(route, charge);
    }
    if (method === "GET" && path === "/admin/charges/assignments") {
      const definitionId = url.searchParams.get("charge_definition_id");
      const assignmentStatus = url.searchParams.get("status");
      const assignmentSearch = url.searchParams
        .get("search")
        ?.trim()
        .toLowerCase();
      const assignments = state.assignments.filter((assignment) => {
        const place = assignment.target_place as Json | undefined;
        const responsibility = assignment.current_responsibility as
          Json | undefined;
        const responsibleParty = responsibility?.responsible_party as
          Json | undefined;
        const searchableValues = [place?.name, responsibleParty?.display_name];
        const matchesSearch =
          !assignmentSearch ||
          searchableValues.some(
            (value) =>
              typeof value === "string" &&
              value.toLowerCase().includes(assignmentSearch),
          );
        return (
          (!definitionId || assignment.charge_definition_id === definitionId) &&
          (!assignmentStatus || assignment.status === assignmentStatus) &&
          matchesSearch
        );
      });
      return fulfill(route, paginated(assignments));
    }
    if (method === "POST" && path === "/admin/charges/assignments") {
      state.mutations.push("charge.assign");
      return fulfill(route, {
        id: "assignment-e2e",
        charge_definition_id: state.charges[0].id,
        charge_definition: state.charges[0],
        target_place: state.places[0],
        current_responsibility: null,
        outstanding_amount: "0.00",
      });
    }
    if (path.endsWith("/schedules") && method === "POST") {
      state.mutations.push("charge.schedules.generate");
      return fulfill(route, []);
    }
    const employeeImportMatch = path.match(
      /^\/admin\/sites\/([^/]+)\/employees\/imports$/,
    );
    if (employeeImportMatch && method === "GET") {
      const siteId = employeeImportMatch[1];
      const page = Math.max(1, Number(url.searchParams.get("page") || 1));
      const pageSize = Math.max(
        1,
        Number(url.searchParams.get("page_size") || 20),
      );
      const matching = state.employeeImports
        .filter((item) => String(item.site_id) === siteId)
        .slice()
        .reverse();
      const start = (page - 1) * pageSize;
      const items = matching.slice(start, start + pageSize);
      return fulfill(route, {
        items,
        total: matching.length,
        page,
        page_size: pageSize,
        total_pages: matching.length
          ? Math.ceil(matching.length / pageSize)
          : 0,
        has_next: start + pageSize < matching.length,
        has_previous: page > 1,
      });
    }
    if (employeeImportMatch && method === "POST") {
      const siteId = employeeImportMatch[1];
      const multipart = request.postData() || "";
      const fileName =
        multipart.match(/name="file"; filename="([^"]+)"/)?.[1] || null;
      const fileContent =
        multipart.match(
          /name="file"; filename="[^"]+"\r\nContent-Type: [^\r\n]+\r\n\r\n([\s\S]*?)\r\n--/,
        )?.[1] || "";
      const lines = fileContent
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      const headers = (lines[0] || "name,email")
        .split(",")
        .map((header) => header.trim().toLowerCase());
      const rows = lines.slice(1).map((line) => {
        const values = line.split(",").map((value) => value.trim());
        return Object.fromEntries(
          headers.map((header, index) => [header, values[index] || ""]),
        );
      });
      const rolesByToken = new Map<string, Json>();
      for (const role of state.siteRoles) {
        rolesByToken.set(String(role.name || "").toLowerCase(), role);
        rolesByToken.set(String(role.code || "").toLowerCase(), role);
      }
      const results: Json[] = [];
      let successful = 0;
      rows.forEach((row, index) => {
        const name = String(row.name || "").trim();
        const email = String(row.email || "")
          .trim()
          .toLowerCase();
        const roleTokens = String(row.roles || "")
          .split(/[,;|]/)
          .map((token) => token.trim().toLowerCase())
          .filter(Boolean);
        const roles = roleTokens
          .map((token) => rolesByToken.get(token))
          .filter((role): role is Json => Boolean(role));
        const duplicate = state.employees.some((employee) => {
          const employeeUser = (employee.user || {}) as Json;
          return (
            String(employeeUser.email || "").toLowerCase() === email &&
            String(employee.site_id) === siteId
          );
        });
        const status = String(row.status || "active").toLowerCase();
        let error: string | null = null;
        if (!name || !email)
          error = "Every CSV row must include name and email";
        else if (roleTokens.length !== roles.length)
          error = "Unknown employee role";
        else if (!["active", "suspended", "ended"].includes(status))
          error = "status must be active, suspended or ended";
        else if (duplicate)
          error = "This user is already employed at this Site";
        if (error) {
          results.push({
            row: index + 1,
            name,
            email: email || null,
            success: false,
            error,
          });
          return;
        }
        const [firstName, ...lastNameParts] = name.split(" ");
        const employeeUser = {
          id: `user-employee-import-${state.employees.length + 1}`,
          first_name: firstName,
          last_name: lastNameParts.join(" "),
          name,
          email,
          phone: row.phone || null,
          address: null,
          location: null,
          is_active: true,
          email_verified_at: "2026-12-20T00:00:00Z",
          avatar_url: null,
          created_at: "2026-12-20T00:00:00Z",
          updated_at: "2026-12-20T00:00:00Z",
        };
        const employee: Json = {
          id: `employee-${state.employees.length + 1}`,
          organization_id: state.organization.id,
          site_id: siteId,
          employee_number: row.employee_number || null,
          status,
          started_at: "2026-12-20T00:00:00Z",
          ended_at: null,
          roles,
          effective_permissions: Array.from(
            new Set(
              roles.flatMap(
                (role) =>
                  (role.permissions_parsed as string[]) ||
                  (role.permissions as string[]) ||
                  [],
              ),
            ),
          ),
          maintenance_categories: Array.from(
            new Set(
              roles.flatMap(
                (role) => (role.maintenance_categories as string[]) || [],
              ),
            ),
          ),
          created_at: "2026-12-20T00:00:00Z",
          updated_at: "2026-12-20T00:00:00Z",
          user: employeeUser,
        };
        state.employees.push(employee);
        successful += 1;
        results.push({
          row: index + 1,
          name,
          email,
          success: true,
          employee_id: employee.id,
        });
      });
      const now = "2026-12-20T12:00:00Z";
      const importRecord: Json = {
        id: `employee-import-${state.employeeImports.length + 1}`,
        site_id: siteId,
        job_id: `job-import-${state.employeeImports.length + 1}`,
        file_name: fileName,
        requested_by_user_id: admin.id,
        status: "completed",
        total_rows: rows.length,
        successful_rows: successful,
        failed_rows: rows.length - successful,
        results,
        error_code: null,
        created_at: now,
        updated_at: now,
        completed_at: now,
      };
      state.employeeImports.push(importRecord);
      state.mutations.push("employee.import");
      return fulfill(route, importRecord, 202);
    }
    const employeeImportStatusMatch = path.match(
      /^\/admin\/sites\/([^/]+)\/employees\/imports\/([^/]+)$/,
    );
    if (employeeImportStatusMatch && method === "GET") {
      const [, siteId, importId] = employeeImportStatusMatch;
      const record = state.employeeImports.find(
        (item) =>
          String(item.id) === importId && String(item.site_id) === siteId,
      );
      return record ? fulfill(route, record) : fulfill(route, null, 404);
    }
    const employeesMatch = path.match(/^\/admin\/sites\/([^/]+)\/employees$/);
    if (employeesMatch) {
      const siteId = employeesMatch[1];
      if (method === "GET") {
        const site =
          state.sites.find((item) => item.id === siteId) ||
          state.sites[0] ||
          defaultSite;
        const page = Math.max(1, Number(url.searchParams.get("page") || 1));
        const pageSize = Math.max(
          1,
          Number(url.searchParams.get("page_size") || 50),
        );
        const search = (url.searchParams.get("search") || "").toLowerCase();
        const statusFilter = url.searchParams.get("status") || "";
        const roleId = url.searchParams.get("role_id") || "";
        const matching = state.employees.filter((employee) => {
          if (siteId && String(employee.site_id) !== siteId) return false;
          if (statusFilter && String(employee.status) !== statusFilter) {
            return false;
          }
          const employeeRoles = (employee.roles as Json[]) || [];
          if (
            roleId &&
            !employeeRoles.some((item) => String(item.id) === roleId)
          ) {
            return false;
          }
          if (!search) return true;
          const employeeUser = (employee.user || {}) as Json;
          const haystack = [
            employee.employee_number,
            employeeUser.name,
            employeeUser.first_name,
            employeeUser.last_name,
            employeeUser.email,
            ...employeeRoles.map((item) => item.name),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          return haystack.includes(search);
        });
        const start = (page - 1) * pageSize;
        const employees = matching.slice(start, start + pageSize);
        return fulfill(route, {
          site,
          employees,
          total: matching.length,
          page,
          page_size: pageSize,
          total_pages: matching.length
            ? Math.ceil(matching.length / pageSize)
            : 0,
        });
      }
      if (method === "POST") {
        const roleIds = Array.isArray(payload?.role_ids)
          ? (payload.role_ids as string[])
          : [];
        const roles = state.siteRoles.filter((role) =>
          roleIds.includes(String(role.id)),
        );
        const permissions = Array.from(
          new Set(
            roles.flatMap(
              (role) =>
                (role.permissions_parsed as string[]) ||
                (role.permissions as string[]) ||
                [],
            ),
          ),
        );
        const categories = Array.from(
          new Set(
            roles.flatMap(
              (role) => (role.maintenance_categories as string[]) || [],
            ),
          ),
        );
        const displayName = String(payload?.display_name || "Site Employee");
        const email = String(payload?.email || "employee@example.test");
        const employee: Json = {
          id: `employee-${state.employees.length + 1}`,
          organization_id: state.organization.id,
          site_id: siteId,
          employee_number: payload?.employee_number || null,
          status: payload?.status || "active",
          started_at: "2026-12-20T00:00:00Z",
          ended_at: null,
          roles,
          effective_permissions: permissions,
          maintenance_categories: categories,
          created_at: "2026-12-20T00:00:00Z",
          updated_at: "2026-12-20T00:00:00Z",
          user: {
            id: `user-employee-${state.employees.length + 1}`,
            first_name: displayName,
            last_name: "",
            name: displayName,
            email,
            phone: payload?.phone || null,
            address: null,
            location: null,
            is_active: true,
            email_verified_at: "2026-12-20T00:00:00Z",
            avatar_url: null,
            created_at: "2026-12-20T00:00:00Z",
            updated_at: "2026-12-20T00:00:00Z",
          },
        };
        state.employees.push(employee);
        state.mutations.push("employee.create");
        return fulfill(route, {
          ...employee,
          onboarding_email: "not_required",
          user_created: true,
        });
      }
    }
    const employeeRolesMatch = path.match(
      /^\/admin\/sites\/([^/]+)\/employees\/([^/]+)\/roles$/,
    );
    if (employeeRolesMatch && method === "PATCH") {
      const roleIds = Array.isArray(payload?.role_ids)
        ? (payload.role_ids as string[])
        : [];
      const employee = state.employees.find(
        (item) => String(item.id) === employeeRolesMatch[2],
      );
      if (!employee) return fulfill(route, null, 404);
      const roles = state.siteRoles.filter((role) =>
        roleIds.includes(String(role.id)),
      );
      const permissions = Array.from(
        new Set(
          roles.flatMap(
            (role) =>
              (role.permissions_parsed as string[]) ||
              (role.permissions as string[]) ||
              [],
          ),
        ),
      );
      const categories = Array.from(
        new Set(
          roles.flatMap(
            (role) => (role.maintenance_categories as string[]) || [],
          ),
        ),
      );
      employee.roles = roles;
      employee.effective_permissions = permissions;
      employee.maintenance_categories = categories;
      employee.updated_at = "2026-12-20T12:00:00Z";
      state.mutations.push("employee.roles.replace");
      return fulfill(route, {
        employee_id: employee.id,
        roles,
        effective_permissions: permissions,
        maintenance_categories: categories,
      });
    }
    const employeeCredentialsMatch = path.match(
      /^\/admin\/sites\/([^/]+)\/employees\/([^/]+)\/credentials$/,
    );
    if (employeeCredentialsMatch) {
      const employeeId = employeeCredentialsMatch[2];
      const employee = state.employees.find(
        (item) => String(item.id) === employeeId,
      );
      if (!employee) return fulfill(route, null, 404);
      if (method === "GET") {
        return fulfill(route, {
          credentials: state.employeeCredentials.filter(
            (item) => String(item.site_employee_id) === employeeId,
          ),
        });
      }
      if (method === "POST") {
        const credential: Json = {
          id: `employee-badge-${state.employeeCredentials.length + 1}`,
          site_employee_id: employeeId,
          credential_type: payload?.credential_type || "badge_qr",
          label: payload?.label || null,
          status: "active",
          issued_at: "2026-12-20T12:00:00Z",
          expires_at: null,
          suspended_at: null,
          revoked_at: null,
          last_used_at: null,
          credential: `EMP-AAAA-BBBB-${String(
            state.employeeCredentials.length + 1,
          ).padStart(6, "0")}`,
        };
        state.employeeCredentials.push(credential);
        state.mutations.push("employee.badge.issue");
        return fulfill(route, credential);
      }
    }
    const employeeCredentialLifecycleMatch = path.match(
      /^\/admin\/sites\/([^/]+)\/employees\/([^/]+)\/credentials\/([^/]+)\/lifecycle$/,
    );
    if (employeeCredentialLifecycleMatch && method === "POST") {
      const employeeId = employeeCredentialLifecycleMatch[2];
      const credentialId = employeeCredentialLifecycleMatch[3];
      const credential = state.employeeCredentials.find(
        (item) =>
          String(item.id) === credentialId &&
          String(item.site_employee_id) === employeeId,
      );
      if (!credential) return fulfill(route, null, 404);
      const action = String(payload?.action || "");
      if (action === "replace") {
        const replacement: Json = {
          ...credential,
          id: `employee-badge-${state.employeeCredentials.length + 1}`,
          status: "active",
          issued_at: "2026-12-20T12:00:00Z",
          revoked_at: null,
          suspended_at: null,
          credential: `EMP-AAAA-BBBB-${String(
            state.employeeCredentials.length + 1,
          ).padStart(6, "000000")}`,
        };
        credential.status = "replaced";
        credential.revoked_at = "2026-12-20T12:00:00Z";
        state.employeeCredentials.push(replacement);
        state.mutations.push("employee.badge.replace");
        return fulfill(route, replacement);
      }
      credential.status = action === "suspend" ? "suspended" : "revoked";
      if (action === "suspend") {
        credential.suspended_at = "2026-12-20T12:00:00Z";
      } else {
        credential.revoked_at = "2026-12-20T12:00:00Z";
      }
      state.mutations.push(`employee.badge.${action}`);
      return fulfill(route, credential);
    }
    const workforceMatch = path.match(
      /^\/admin\/sites\/([^/]+)\/workforce\/overview$/,
    );
    if (workforceMatch && method === "GET") {
      const siteId = workforceMatch[1];
      const employees = state.employees.filter(
        (employee) => String(employee.site_id) === siteId,
      );
      const employeeIds = new Set(employees.map((item) => String(item.id)));
      const credentials = state.employeeCredentials.filter((credential) =>
        employeeIds.has(String(credential.site_employee_id)),
      );
      const activeCredentials = credentials.filter(
        (credential) => String(credential.status) === "active",
      );
      const now = new Date("2026-12-20T12:00:00Z");
      const expiredBadges = activeCredentials.filter((credential) => {
        const expiresAt = Date.parse(String(credential.expires_at || ""));
        return Number.isFinite(expiresAt) && expiresAt <= now.getTime();
      }).length;
      const expiringBadges = activeCredentials.filter((credential) => {
        const expiresAt = Date.parse(String(credential.expires_at || ""));
        return (
          Number.isFinite(expiresAt) &&
          expiresAt > now.getTime() &&
          expiresAt <= now.getTime() + 30 * 24 * 60 * 60 * 1000
        );
      }).length;
      const activeBadges = activeCredentials.length - expiredBadges;
      const activeEmployees = employees.filter(
        (employee) => String(employee.status) === "active",
      ).length;
      const suspendedEmployees = employees.filter(
        (employee) => String(employee.status) === "suspended",
      ).length;
      const endedEmployees = employees.filter(
        (employee) => String(employee.status) === "ended",
      ).length;
      const withoutRoles = employees.filter(
        (employee) => !((employee.roles as Json[]) || []).length,
      ).length;
      const assignedWork = state.maintenanceRequests.filter((request) => {
        const assignee = (request.assigned_to_employee || {}) as Json;
        return (
          employeeIds.has(String(assignee.id)) &&
          [
            "open",
            "triaged",
            "assigned",
            "pending_approval",
            "in_progress",
          ].includes(String(request.status))
        );
      });
      const inactiveWithAssignments = new Set(
        employees
          .filter((employee) => String(employee.status) !== "active")
          .filter((employee) =>
            assignedWork.some(
              (request) =>
                String((request.assigned_to_employee as Json)?.id) ===
                String(employee.id),
            ),
          )
          .map((employee) => String(employee.id)),
      ).size;
      const alerts: Json[] = [];
      if (expiredBadges) {
        alerts.push({
          kind: "expired_badges",
          label: "Expired employee badges",
          detail: `${expiredBadges} active badge${
            expiredBadges === 1 ? " has" : "s have"
          } expired and need review.`,
          count: expiredBadges,
          severity: "critical",
        });
      }
      if (expiringBadges) {
        alerts.push({
          kind: "expiring_badges",
          label: "Badges expiring soon",
          detail: `${expiringBadges} active badge${
            expiringBadges === 1 ? "" : "s"
          } expire soon.`,
          count: expiringBadges,
          severity: "warning",
        });
      }
      if (withoutRoles) {
        alerts.push({
          kind: "employees_without_roles",
          label: "Employees without roles",
          detail: `${withoutRoles} employee${
            withoutRoles === 1 ? "" : "s"
          } have no employee role assigned.`,
          count: withoutRoles,
          severity: "warning",
        });
      }
      if (inactiveWithAssignments) {
        alerts.push({
          kind: "inactive_with_assignments",
          label: "Inactive employees with assignments",
          detail: `${inactiveWithAssignments} inactive employee${
            inactiveWithAssignments === 1 ? "" : "s"
          } still have assigned work.`,
          count: inactiveWithAssignments,
          severity: "critical",
        });
      }
      return fulfill(route, {
        total_employees: employees.length,
        active_employees: activeEmployees,
        suspended_employees: suspendedEmployees,
        ended_employees: endedEmployees,
        employees_without_roles: withoutRoles,
        active_badges: activeBadges,
        expired_badges: expiredBadges,
        expiring_badges: expiringBadges,
        assigned_open_work: assignedWork.length,
        inactive_with_assignments: inactiveWithAssignments,
        alerts,
      });
    }
    const employeeEventsFor = (employee: Json): Json[] => {
      const stored = state.employeeEvents.filter(
        (event) => String(event.site_employee_id) === String(employee.id),
      );
      const created: Json = {
        id: `employee-event-created-${employee.id}`,
        site_employee_id: employee.id,
        event_type: "created",
        actor_user_id: admin.id,
        actor_name: admin.name,
        source: "manual",
        reason: null,
        data: {},
        occurred_at: employee.created_at || "2026-12-20T12:00:00Z",
      };
      return [created, ...stored].sort((a, b) =>
        String(b.occurred_at).localeCompare(String(a.occurred_at)),
      );
    };
    const employeeEventsMatch = path.match(
      /^\/admin\/sites\/([^/]+)\/employees\/([^/]+)\/events$/,
    );
    if (employeeEventsMatch && method === "GET") {
      const employee = state.employees.find(
        (item) => String(item.id) === employeeEventsMatch[2],
      );
      if (!employee) return fulfill(route, null, 404);
      const page = Math.max(1, Number(url.searchParams.get("page") || 1));
      const pageSize = Math.max(
        1,
        Number(url.searchParams.get("page_size") || 20),
      );
      const events = employeeEventsFor(employee);
      const start = (page - 1) * pageSize;
      return fulfill(route, {
        items: events.slice(start, start + pageSize),
        total: events.length,
        page,
        page_size: pageSize,
        total_pages: events.length ? Math.ceil(events.length / pageSize) : 0,
      });
    }
    const employeeOverviewMatch = path.match(
      /^\/admin\/sites\/([^/]+)\/employees\/([^/]+)\/overview$/,
    );
    if (employeeOverviewMatch && method === "GET") {
      const employee = state.employees.find(
        (item) => String(item.id) === employeeOverviewMatch[2],
      );
      if (!employee) return fulfill(route, null, 404);
      const credentials = state.employeeCredentials.filter(
        (credential) =>
          String(credential.site_employee_id) === String(employee.id),
      );
      const assignments = state.checkpointOperators
        .filter((assignment) => {
          const assignedEmployee = assignment.site_employee as Json | undefined;
          return (
            String(assignedEmployee?.id) === String(employee.id) &&
            assignment.is_active !== false
          );
        })
        .map((assignment) => ({
          id: assignment.id,
          gate_id: assignment.gate_id,
          gate_name: assignment.gate_name,
          assigned_at: assignment.assigned_at,
        }));
      const work = state.maintenanceRequests.filter((request) => {
        const assignee = (request.assigned_to_employee || {}) as Json;
        return String(assignee.id) === String(employee.id);
      });
      return fulfill(route, {
        employee,
        events: employeeEventsFor(employee),
        credentials,
        checkpoint_assignments: assignments,
        maintenance: {
          assigned_open: work.filter((request) =>
            ["open", "triaged", "assigned", "pending_approval"].includes(
              String(request.status),
            ),
          ).length,
          in_progress: work.filter(
            (request) => String(request.status) === "in_progress",
          ).length,
          overdue: work.filter(
            (request) =>
              String(request.status) !== "resolved" &&
              String(request.status) !== "closed" &&
              Boolean(request.due_at) &&
              String(request.due_at) < "2026-12-21T00:00:00Z",
          ).length,
        },
      });
    }
    const employeeOnboardingMatch = path.match(
      /^\/admin\/sites\/([^/]+)\/employees\/([^/]+)\/onboarding$/,
    );
    if (employeeOnboardingMatch && method === "POST") {
      const employee = state.employees.find(
        (item) => String(item.id) === employeeOnboardingMatch[2],
      );
      if (!employee) return fulfill(route, null, 404);
      state.employeeEvents.push({
        id: `employee-event-onboarding-${state.employeeEvents.length + 1}`,
        site_employee_id: employee.id,
        event_type: "onboarding_resent",
        actor_user_id: admin.id,
        actor_name: admin.name,
        source: "manual",
        reason: null,
        data: {},
        occurred_at: "2026-12-20T12:00:00Z",
      });
      state.mutations.push("employee.onboarding.resend");
      return fulfill(route, {
        employee_id: employee.id,
        onboarding_email: "queued",
      });
    }
    const employeeMatch = path.match(
      /^\/admin\/sites\/([^/]+)\/employees\/([^/]+)$/,
    );
    if (employeeMatch && method === "PATCH") {
      const employee = state.employees.find(
        (item) => String(item.id) === employeeMatch[2],
      );
      if (!employee) return fulfill(route, null, 404);
      Object.assign(employee, payload || {}, {
        updated_at: "2026-12-20T12:00:00Z",
      });
      state.mutations.push("employee.update");
      return fulfill(route, employee);
    }
    if (method === "GET" && path === "/admin/site-roles/permissions") {
      const audience = url.searchParams.get("audience") || "admin";
      const permissions: Record<string, string[]> = {};
      const catalogSource =
        audience === "employee"
          ? [
              ...state.siteRoles.filter(
                (role) => String(role.audience || "admin") === "employee",
              ),
              {
                permissions: [
                  "checkpoint_events.list",
                  "checkpoint_events.show",
                  "checkpoint_events.record",
                  "maintenance_work.list",
                  "maintenance_work.show",
                  "maintenance_work.update",
                  "maintenance_work.resolve",
                  "visitors.list",
                  "visitors.show",
                  "visit_authorizations.list",
                  "visit_authorizations.show",
                ],
              },
            ]
          : [
              {
                permissions: [
                  "employees.list",
                  "employees.show",
                  "employees.create",
                  "employees.update",
                  "roles.list",
                  "roles.show",
                  "roles.create",
                  "roles.update",
                ],
              },
            ];
      for (const role of catalogSource) {
        for (const permission of (role.permissions as string[]) || []) {
          const [resource, action] = permission.split(".");
          if (!resource || !action) continue;
          permissions[resource] = Array.from(
            new Set([...(permissions[resource] || []), action]),
          ).sort();
        }
      }
      return fulfill(route, { permissions });
    }
    if (method === "GET" && path === "/admin/site-roles") {
      const audience = url.searchParams.get("audience") || "admin";
      const roles = state.siteRoles.filter(
        (role) => String(role.audience || "admin") === audience,
      );
      return fulfill(route, paginated(roles, 1, 100));
    }
    if (method === "GET" && path === "/admin/checkpoints/operators") {
      const siteId = url.searchParams.get("site_id");
      return fulfill(route, {
        site_id: siteId,
        place_id: null,
        assignments: state.checkpointOperators.filter(
          (assignment) => !siteId || String(assignment.site_id) === siteId,
        ),
      });
    }
    const setOperatorsMatch = path.match(
      /^\/admin\/checkpoints\/([^/]+)\/operators$/,
    );
    if (setOperatorsMatch && method === "PUT") {
      const gateId = setOperatorsMatch[1];
      const gate = state.gates.find((item) => String(item.id) === gateId) || {
        ...defaultGate,
        id: gateId,
      };
      const ids = Array.isArray(payload?.site_employee_ids)
        ? (payload.site_employee_ids as string[])
        : [];
      state.checkpointOperators = state.checkpointOperators.filter(
        (assignment) => String(assignment.gate_id) !== gateId,
      );
      for (const id of ids) {
        const employee = state.employees.find((item) => String(item.id) === id);
        if (!employee) continue;
        state.checkpointOperators.push({
          id: `operator-${gateId}-${id}`,
          gate_id: gateId,
          gate_name: gate.name,
          site_id: gate.site_id,
          place: null,
          site_employee: {
            id: employee.id,
            user: employee.user,
            employee_number: employee.employee_number,
            status: employee.status,
          },
          assigned_by_site_admin_id: admin.id,
          assigned_at: "2026-12-20T12:00:00Z",
          is_active: true,
        });
      }
      state.mutations.push("checkpoint.operators.set");
      return fulfill(route, {
        site_id: gate.site_id,
        place_id: null,
        assignments: state.checkpointOperators.filter(
          (assignment) => String(assignment.gate_id) === gateId,
        ),
      });
    }
    const assignOperatorMatch = path.match(
      /^\/admin\/checkpoints\/([^/]+)\/operator$/,
    );
    if (assignOperatorMatch && method === "PUT") {
      const gateId = assignOperatorMatch[1];
      const gate = state.gates.find((item) => String(item.id) === gateId) || {
        ...defaultGate,
        id: gateId,
      };
      const employeeId = String(payload?.site_employee_id || "");
      const employee = state.employees.find(
        (item) => String(item.id) === employeeId,
      );
      if (!employee) return fulfill(route, null, 400);
      const assignment: Json = {
        id: `operator-${gateId}-${employeeId}`,
        gate_id: gateId,
        gate_name: gate.name,
        site_id: gate.site_id,
        place: null,
        site_employee: {
          id: employee.id,
          user: employee.user,
          employee_number: employee.employee_number,
          status: employee.status,
        },
        assigned_by_site_admin_id: admin.id,
        assigned_at: "2026-12-20T12:00:00Z",
        is_active: true,
      };
      state.checkpointOperators = state.checkpointOperators.filter(
        (item) => String(item.gate_id) !== gateId,
      );
      state.checkpointOperators.push(assignment);
      state.mutations.push("checkpoint.operator.assign");
      return fulfill(route, assignment);
    }
    if (method === "GET" && path === "/admin/gates") {
      return fulfill(route, paginated(state.gates));
    }
    if (method === "POST" && path === "/admin/gate/create") {
      state.mutations.push("gate.create");
      const gate = {
        ...defaultGate,
        id: `gate-${state.gates.length + 1}`,
        ...payload,
      };
      state.gates.push(gate);
      return fulfill(route, gate);
    }
    if (method === "GET" && path === "/admin/plugins") {
      return fulfill(route, state.plugins);
    }
    if (method === "GET" && path === "/admin/plugins/entitlements") {
      return fulfill(route, []);
    }
    if (method === "GET" && path === "/admin/integrations") {
      return fulfill(route, paginated(state.integrations));
    }
    if (method === "GET" && path === "/admin/knowledge-documents") {
      return fulfill(route, state.knowledgeDocuments);
    }
    if (method === "POST" && path === "/admin/knowledge-documents") {
      const multipart = request.postData() || "";
      const field = (name: string) =>
        multipart.match(
          new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r\\n]*)`),
        )?.[1];
      const filename =
        multipart.match(/name="file"; filename="([^"]+)"/)?.[1] ||
        "uploaded-document.txt";
      let tags: string[] = [];
      try {
        tags = JSON.parse(field("tags") || "[]");
      } catch {
        tags = [];
      }
      const now = "2026-12-17T10:00:00Z";
      const document = {
        id: `knowledge-${state.knowledgeDocuments.length + 1}`,
        title: field("title") || filename,
        scope: "organization",
        created_at: now,
        updated_at: now,
        latest_version: {
          id: `knowledge-version-${state.knowledgeDocuments.length + 1}`,
          version: 1,
          filename,
          content_type: "text/plain",
          checksum_sha256: "synthetic",
          size_bytes: 256,
          tags,
          status: "queued",
          error_code: null,
          safe_metadata: {},
          created_at: now,
          processed_at: null,
        },
        versions: [],
      };
      state.knowledgeDocuments.unshift(document);
      state.mutations.push("knowledge.upload");
      return fulfill(route, document, 202);
    }
    if (method === "POST" && path === "/admin/integrations") {
      state.mutations.push("integration.create");
      const integration = { id: "integration-e2e", ...payload };
      state.integrations.push(integration);
      return fulfill(route, integration);
    }
    if (method === "GET" && path === "/admin/admins/list") {
      return fulfill(route, paginated([admin]));
    }
    if (method === "GET" && path === "/admin/role/list") {
      return fulfill(route, paginated([role]));
    }
    if (method === "GET" && path === "/admin/transactions") {
      return fulfill(route, paginated(state.transactions));
    }
    if (method === "GET" && path.startsWith("/admin/transactions/")) {
      const transactionId = path.slice("/admin/transactions/".length);
      const transaction = state.transactions.find(
        (item) => item.id === transactionId,
      );
      return transaction
        ? fulfill(route, transaction)
        : fulfill(route, { detail: "Transaction not found" }, 404);
    }
    if (method === "GET" && path === "/admin/forum/category/list") {
      return fulfill(route, [
        {
          id: "category-e2e",
          name: "Property notices",
          description: "Operational updates",
          topic_count: 1,
          post_count: 2,
        },
      ]);
    }
    if (method === "GET" && path === "/admin/forum/topics") {
      return fulfill(route, paginated([]));
    }
    if (method === "GET" && path === "/user/notifications") {
      return fulfill(route, paginated([]));
    }
    if (method === "GET" && path === "/admin/branding/theme/active") {
      return fulfill(route, null);
    }
    if (method === "GET" && path === "/admin/branding/themes") {
      return fulfill(route, []);
    }
    if (method === "GET" && path === "/admin/subscription/invoices") {
      return fulfill(route, paginated([]));
    }
    if (method === "GET" && path === "/admin/config/payment/list") {
      return fulfill(route, []);
    }

    if (path === "/staff/context" && method === "GET") {
      const headerSite = request.headers()["x-site"];
      const site =
        state.sites.find((item) => String(item.id) === headerSite) ||
        state.sites[0] ||
        defaultSite;
      const employee =
        state.employees.find(
          (item) => String(item.site_id) === String(site.id),
        ) ||
        state.employees[0] ||
        defaultEmployee;
      const permissions = (employee.effective_permissions as string[]) || [];
      const sections = [
        ...(permissions.includes("maintenance_work.list")
          ? ["maintenance"]
          : []),
        ...(permissions.includes("checkpoint_events.record")
          ? ["checkpoints"]
          : []),
      ];
      const employeeUser = (
        options.invitedEmployee && invitedEmployeeProfile
          ? invitedEmployeeProfile
          : employee.user || {}
      ) as Json;
      const employeeName =
        String(employeeUser.name || "").trim() ||
        [employeeUser.first_name, employeeUser.last_name]
          .filter(Boolean)
          .join(" ") ||
        String(employeeUser.email || "");
      return fulfill(route, {
        site,
        employee_id: employee.id,
        employee_name: employeeName,
        employee_number: employee.employee_number || null,
        status: employee.status || "active",
        roles: employee.roles || [],
        effective_permissions: permissions,
        maintenance_categories: employee.maintenance_categories || [],
        sections,
        movement_log_scope: state.staffMovementLogScope,
      });
    }
    if (path === "/staff/maintenance" && method === "GET") {
      return fulfill(route, paginated(state.maintenanceRequests));
    }
    const staffMaintenanceMatch = path.match(/^\/staff\/maintenance\/([^/]+)$/);
    if (staffMaintenanceMatch && method === "PATCH") {
      const requestItem = state.maintenanceRequests.find(
        (item) => String(item.id) === staffMaintenanceMatch[1],
      );
      if (!requestItem) return fulfill(route, null, 404);
      Object.assign(requestItem, payload || {}, {
        updated_at: "2026-12-20T12:00:00Z",
      });
      state.mutations.push("staff.maintenance.update");
      return fulfill(route, requestItem);
    }
    if (path === "/staff/checkpoints/passages" && method === "GET") {
      return fulfill(route, paginated(state.staffPassages));
    }
    if (path === "/staff/checkpoints/passages" && method === "POST") {
      const credential = String(payload?.credential || "");
      const direction = payload?.direction === "exit" ? "exit" : "entry";
      const employee = state.employees[0] || defaultEmployee;
      const employeeUser = (employee.user || {}) as Json;
      const employeeName =
        String(employeeUser.name || "").trim() ||
        [employeeUser.first_name, employeeUser.last_name]
          .filter(Boolean)
          .join(" ") ||
        defaultEmployee.user.name;
      const event: Json = {
        id: `employee-passage-${state.staffPassages.length + 1}`,
        organization_id: state.organization.id,
        subject_type: credential.startsWith("EMP-")
          ? "site_employee"
          : "visitor",
        subject_site_employee_id: credential.startsWith("EMP-")
          ? employee.id
          : null,
        person_name: credential.startsWith("EMP-")
          ? employeeName
          : "Maya Okafor",
        gate_id: state.gates[0]?.id || defaultGate.id,
        gate_name: state.gates[0]?.name || defaultGate.name,
        site_id: state.sites[0]?.id || defaultSite.id,
        place_id: state.places[0]?.id || null,
        place_name: state.places[0]?.name || defaultSite.name,
        direction,
        outcome: "allowed",
        reason_code: "authorization_valid",
        credential_type: credential.startsWith("EMP-")
          ? "badge_qr"
          : "invitation_code",
        credential_reference: credential.startsWith("EMP-")
          ? "badge_qr"
          : "INV-2048-001",
        state_before: direction === "entry" ? "not_checked_in" : "checked_in",
        state_after: direction === "entry" ? "checked_in" : "checked_out",
        policy_version: 1,
        operator_site_employee_id: employee.id,
        operator_name: employeeName,
        device_id: null,
        manual_override: false,
        override_reason: null,
        idempotency_key:
          payload?.idempotency_key ||
          `employee-passage-${state.staffPassages.length + 1}`,
        occurred_at: "2026-12-20T12:00:00Z",
        replayed: false,
      };
      state.staffPassages.unshift(event);
      state.mutations.push("checkpoint.passages.record");
      return fulfill(route, event);
    }
    if (path === "/staff/checkpoints/operators/mine" && method === "GET") {
      return fulfill(route, {
        site_id: state.sites[0]?.id || defaultSite.id,
        place_id: null,
        assignments: state.checkpointOperators,
      });
    }
    if (
      (path === "/staff/checkpoints/console" ||
        path === "/staff/checkpoints/active") &&
      method === "GET"
    ) {
      const site = state.sites[0] || defaultSite;
      const employee = state.employees[0] || defaultEmployee;
      const gate = state.gates[0] || defaultGate;
      return fulfill(route, {
        id: gate.id,
        name: gate.name,
        site_id: site.id,
        site_name: site.name,
        place_id: state.places[0]?.id || null,
        place_name: state.places[0]?.name || null,
        allowed_entry: true,
        allowed_exit: true,
        automatic_direction: true,
        manual_direction_override: false,
        offline_policy: "deny",
        allowed_credential_types: [
          "invitation_qr",
          "badge_qr",
          "permanent_code",
        ],
        policy_version: 1,
        operator_site_employee_id: employee.id,
        operator_name: (employee.user as Json)?.name || "Gate Guard",
        can_record: true,
        lanes: [],
      });
    }
    if (
      path === "/staff/checkpoints/credentials/preview" &&
      method === "POST"
    ) {
      const credential = String(payload?.credential || "");
      if (credential.startsWith("EMP-")) {
        const employee = state.employees[0] || defaultEmployee;
        const employeeUser = (employee.user || {}) as Json;
        const employeeName =
          String(employeeUser.name || "").trim() ||
          [employeeUser.first_name, employeeUser.last_name]
            .filter(Boolean)
            .join(" ") ||
          defaultEmployee.user.name;
        return fulfill(route, {
          credential_reference: "badge_qr",
          subject_type: "site_employee",
          credential_type: "badge_qr",
          person_name: employeeName,
          invitation: null,
          guests: [],
          requires_guest_selection: false,
          selected_guest_suffix: null,
          suggested_direction: "entry",
          can_check_in: true,
          can_check_out: false,
          blocking_reason: null,
          onward_required: false,
          next_gate_id: null,
          next_checkpoint: null,
        });
      }
      return fulfill(route, {
        credential_reference: "INV-2048-001",
        subject_type: "visitor",
        credential_type: "invitation_code",
        person_name: "Maya Okafor",
        invitation: {
          code: "VIS-2048",
          status: "ready",
          purpose: "Family visit",
          valid_from: "2026-12-20T08:00:00Z",
          valid_to: "2026-12-20T18:00:00Z",
          max_uses: 1,
          uses_count: 0,
          host_name: "Ada Okafor",
          place_name: "Harbour Court",
        },
        guests: [],
        requires_guest_selection: false,
        selected_guest_suffix: null,
        suggested_direction: "entry",
        can_check_in: true,
        can_check_out: false,
        blocking_reason: null,
      });
    }
    return fulfill(route, []);
  });

  return state;
}
