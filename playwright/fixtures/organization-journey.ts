import type { BrowserContext, Page, Route } from "@playwright/test";

import { vmsConfig } from "../configs/vms.config";
import {
  installCanonicalApi,
  seedSession,
  type FixtureOptions,
} from "./canonical-api";

type Json = Record<string, unknown>;

const ORG_SLUG = vmsConfig.organizationSlug;
const ORG_NAME = vmsConfig.organizationName;
const ORG_ID = `org-${ORG_SLUG}`;
const NOW = "2026-12-28T09:00:00Z";

function record(value: unknown): Json {
  return value && typeof value === "object" ? (value as Json) : {};
}

function paginated(items: Json[], pageNumber = 1, pageSize = 100) {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = (pageNumber - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page: pageNumber,
    page_size: pageSize,
    total,
    total_pages: totalPages,
    has_next: start + pageSize < total,
    has_previous: pageNumber > 1,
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

function makePlace(siteId: string, id: string, name: string, useCase: string) {
  return {
    id,
    site_id: siteId,
    parent_id: null,
    name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    kind: "building",
    building_type:
      useCase === "residential"
        ? "residential"
        : useCase === "commercial"
          ? "office"
          : useCase === "hospitality"
            ? "hotel"
            : "mixed_use",
    use_case: useCase,
    address: "19 Marina Road, Lagos",
    description: `${name} operating building`,
    is_active: true,
    updated_at: NOW,
    ancestors: [],
    children: [],
  };
}

function makeSites() {
  const base = {
    organization_id: ORG_ID,
    timezone: "Africa/Lagos",
    notification_settings: {
      maintenance_updates: true,
      resident_announcements: true,
      emergency_alerts: true,
      visitor_arrivals: true,
      weekly_operations_summary: false,
    },
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-12-20T00:00:00Z",
  };
  return [
    {
      ...base,
      id: "site-harbour",
      name: "Harbour Residences",
      slug: "harbour-residences",
      parent_site_id: null,
      use_case: "residential",
      description: "Flagship residential community on Marina Road.",
      address: "19 Marina Road, Lagos",
      is_active: true,
      place_count: 2,
      child_site_count: 1,
      parent_site_name: null,
    },
    {
      ...base,
      id: "site-tower",
      name: "Harbour Offices",
      slug: "harbour-offices",
      parent_site_id: "site-harbour",
      use_case: "commercial",
      description: "Managed office and retail spaces.",
      address: "21 Marina Road, Lagos",
      is_active: true,
      place_count: 1,
      child_site_count: 0,
      parent_site_name: "Harbour Residences",
    },
    {
      ...base,
      id: "site-hotel",
      name: "Harbour Hotel",
      slug: "harbour-hotel",
      parent_site_id: null,
      use_case: "hospitality",
      description: "Boutique hotel with suites and standard doubles.",
      address: "25 Marina Road, Lagos",
      is_active: true,
      place_count: 2,
      child_site_count: 0,
      parent_site_name: null,
    },
    {
      ...base,
      id: "site-old-wharf",
      name: "Old Wharf",
      slug: "old-wharf",
      parent_site_id: null,
      use_case: "mixed_use",
      description: "Archived mixed-use pilot site.",
      address: "2 Wharf Road, Lagos",
      is_active: false,
      place_count: 0,
      child_site_count: 0,
      parent_site_name: null,
    },
  ];
}

function buildOrganizationData() {
  const sites = makeSites();
  const places = [
    makePlace("site-harbour", "place-harbour-block", "Cedar Block", "residential"),
    makePlace("site-harbour", "place-harbour-flat", "Flat 2B", "residential"),
    makePlace("site-tower", "place-tower-office", "Suite 4B", "commercial"),
    makePlace("site-hotel", "place-hotel-hotel", "Harbour Hotel", "hospitality"),
    makePlace("site-hotel", "place-hotel-room", "Room 101", "hospitality"),
  ];
  const siteRoleAdmin = {
    id: "org-site-role-admin",
    name: "Site administrator",
    code: "site_admin",
    description: "Full management of this Site and its child hierarchy.",
    audience: "admin",
    permissions: ["*"],
    permissions_parsed: ["*"],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
  const siteRoleOperations = {
    id: "org-site-role-operations",
    name: "Operations manager",
    code: "operations_manager",
    description: "Runs day-to-day operations without people administration.",
    audience: "admin",
    permissions: [
      "properties.list",
      "properties.show",
      "properties.update",
      "maintenance.list",
      "maintenance.update",
      "visitors.list",
      "visitors.show",
    ],
    permissions_parsed: [
      "properties.list",
      "properties.show",
      "properties.update",
      "maintenance.list",
      "maintenance.update",
      "visitors.list",
      "visitors.show",
    ],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
  const orgRoleOwner = {
    id: "org-role-owner",
    name: "Organization owner",
    code: "super_admin",
    description: "Full organization administration",
    permissions: ["*"],
    permissions_parsed: ["*"],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
  const orgRoleOperations = {
    id: "org-role-operations",
    name: "Organization operations",
    code: "organization_operations",
    description: "Manages Sites and standards",
    permissions: [
      "organizations.show",
      "organizations.update",
      "places.list",
      "places.create",
      "places.update",
      "settings.show",
      "settings.update",
    ],
    permissions_parsed: [
      "organizations.show",
      "organizations.update",
      "places.list",
      "places.create",
      "places.update",
      "settings.show",
      "settings.update",
    ],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
  const byId = (id: string) => sites.find((site) => site.id === id)!;
  const summary = (site: Json) => ({
    ...site,
    parent_site_name: site.parent_site_id
      ? byId(String(site.parent_site_id)).name
      : null,
  });
  const detail = (site: Json) => {
    const sitePlaces = places.filter((place) => place.site_id === site.id);
    return {
      ...summary(site),
      ancestors:
        site.parent_site_id === "site-harbour"
          ? [summary(byId("site-harbour"))]
          : [],
      child_sites: sites
        .filter((candidate) => candidate.parent_site_id === site.id)
        .map(summary),
      places: sitePlaces,
    };
  };
  const siteManager = (
    assignment_id: string,
    siteId: string,
    name: string,
    email: string,
    roles: Json[],
    effective_permissions: string[],
  ) => ({
    assignment_id,
    site: summary(byId(siteId)),
    user: {
      id: `user-${assignment_id}`,
      name,
      email,
      phone: null,
      is_active: true,
      onboarded: true,
    },
    role: "site_admin",
    status: "active",
    roles,
    effective_permissions,
  });
  const managers = [
    siteManager(
      "manager-harbour",
      "site-harbour",
      "Ada Okafor",
      vmsConfig.adminEmail,
      [siteRoleAdmin],
      ["*"],
    ),
    siteManager(
      "manager-tower",
      "site-tower",
      "Tunde Manager",
      "tunde.manager@example.test",
      [siteRoleOperations],
      siteRoleOperations.permissions,
    ),
    siteManager(
      "manager-hotel",
      "site-hotel",
      "Grace Manager",
      "grace.manager@example.test",
      [siteRoleAdmin],
      ["*"],
    ),
  ];
  const orgAdmins = [
    {
      id: "admin-e2e",
      user: {
        id: "user-e2e",
        email: vmsConfig.adminEmail,
        first_name: vmsConfig.adminFirstName,
        last_name: vmsConfig.adminLastName,
        name: `${vmsConfig.adminFirstName} ${vmsConfig.adminLastName}`,
        is_active: true,
      },
      name: `${vmsConfig.adminFirstName} ${vmsConfig.adminLastName}`,
      role_id: orgRoleOwner.id,
      role: orgRoleOwner,
      roles: [orgRoleOwner],
      role_ids: [orgRoleOwner.id],
      permissions: null,
      permissions_parsed: ["*"],
      effective_permissions: ["*"],
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
  ];
  const policyTemplates = [
    {
      id: "policy-template-estate",
      name: "Estate operations standard",
      description: "Baseline visitor and maintenance expectations for the portfolio.",
      use_cases: ["residential", "commercial"],
      version: 2,
      values: {},
      assigned_site_ids: ["site-harbour"],
    },
  ];
  const policyAssignments = sites
    .filter((site) => site.is_active)
    .map((site) => ({
      site_id: site.id,
      site_name: site.name,
      use_case: site.use_case,
      is_active: site.is_active,
      template_id:
        site.id === "site-harbour" ? "policy-template-estate" : null,
      template_name:
        site.id === "site-harbour" ? "Estate operations standard" : null,
      override_count: 0,
    }));
  const auditEvents = [
    {
      id: "policy-audit-1",
      policy_key: "visitor.notice_hours",
      policy_name: "Visitor notice window",
      site_id: "site-harbour",
      template_id: "policy-template-estate",
      previous_value: 12,
      new_value: 24,
      source: "organization_template",
      actor_user_id: "user-e2e",
      reason: "Aligned with operations standard.",
      definition_version: 1,
      created_at: "2026-12-20T10:00:00Z",
    },
  ];
  const plugins = [
    {
      id: "plugin-work-management",
      name: "work_management",
      version: "0.4.2",
      enabled: true,
      description: "Coordinate maintenance work orders and resident requests.",
      category: "operations",
      installed: true,
      licensed: true,
      access_ready: true,
      entitlement_status: "free",
      can_enable: true,
      can_configure: true,
      details: {
        useCases: ["residential", "commercial", "hospitality"],
        setupSteps: [],
      },
    },
  ];
  const marketplacePlugins = [
    {
      ...plugins[0],
      id: "plugin-electricity",
      name: "electricity",
      version: "1.0.0",
      description: "Prepaid electricity purchases for residents.",
      category: "utilities",
      installed: false,
      can_install: true,
      author: "Enfold Labs",
      price: 0,
      currency: "NGN",
      details: {
        useCases: ["residential"],
        setupSteps: [],
      },
    },
  ];
  const integrations = [
    {
      id: "integration-payments",
      organization_integration_id: "integration-payments",
      name: "payments_paystack",
      provider: "payment",
      description: "Collect charge and wallet payments through Paystack.",
      logo_url: null,
      enabled: true,
      configured: true,
      status: "active",
      capabilities: ["payments.charge", "payments.webhook"],
      config: {
        name: "Paystack",
        description: "Collect charge and wallet payments through Paystack.",
        type: "payment",
        capabilities: ["payments.charge", "payments.webhook"],
        credentials: {},
      },
      credential_values: {},
      configured_credentials: [],
      version: "1.0",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-12-20T00:00:00Z",
    },
  ];
  return {
    sites,
    places,
    siteRoles: [siteRoleAdmin, siteRoleOperations],
    managers,
    orgAdmins,
    orgRoles: [orgRoleOwner, orgRoleOperations],
    policyTemplates,
    policyAssignments,
    auditEvents,
    plugins,
    marketplacePlugins,
    integrations,
    summary,
    detail,
  };
}

export interface OrganizationJourneyState {
  sites: Json[];
  managers: Json[];
  orgAdmins: Json[];
  orgRoles: Json[];
  policyTemplates: Json[];
  policyAssignments: Json[];
  auditEvents: Json[];
  sitesData: ReturnType<typeof buildOrganizationData>;
  mutations: string[];
}

export function createOrganizationJourney(
  role: FixtureOptions["role"] = "admin",
) {
  const data = buildOrganizationData();
  const canonical: FixtureOptions = {
    role,
    useCase: "mixed_use",
    slug: ORG_SLUG,
    organizationName: ORG_NAME,
    sites: data.sites,
    places: data.places,
    siteRoles: data.siteRoles,
    selectedSite: { id: "site-harbour", name: "Harbour Residences" },
    siteAdminIds: data.sites.map((site) => String(site.id)),
    plugins: data.plugins,
    integrations: data.integrations,
  };
  const state: OrganizationJourneyState = {
    sites: data.sites.map((site) => ({ ...site })),
    managers: data.managers.map((manager) => ({ ...manager })),
    orgAdmins: data.orgAdmins.map((admin) => ({ ...admin })),
    orgRoles: data.orgRoles.map((role) => ({ ...role })),
    policyTemplates: data.policyTemplates.map((template) => ({
      ...template,
      values: { ...record(template.values) },
      assigned_site_ids: [...(template.assigned_site_ids as string[])],
    })),
    policyAssignments: data.policyAssignments.map((item) => ({ ...item })),
    auditEvents: data.auditEvents.map((event) => ({ ...event })),
    sitesData: data,
    mutations: [],
  };
  return { canonical, state, data };
}

export async function setupOrganizationJourney(
  context: BrowserContext,
  page: Page,
  role: FixtureOptions["role"] = "admin",
) {
  const { canonical, state, data } = createOrganizationJourney(role);
  const api = await installCanonicalApi(page, canonical);
  state.mutations = api.mutations;
  await installOrganizationJourneyApi(page, state, data);
  const tenant = await seedSession(context, {
    useCase: "mixed_use",
    selectedSite: { id: "site-harbour", name: "Harbour Residences" },
  });
  return { tenant, api, state, data };
}

export async function installOrganizationJourneyApi(
  page: Page,
  state: OrganizationJourneyState,
  data: ReturnType<typeof buildOrganizationData>,
) {
  const siteById = (id: string) => data.sites.find((site) => site.id === id);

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

    // Organization settings details.
    if (path === "/admin/organization") {
      if (method === "GET") {
        return fulfill(route, {
          id: ORG_ID,
          name: ORG_NAME,
          slug: ORG_SLUG,
          description: "Integrated E2E organization",
          use_case: "mixed_use",
          sites: state.sites,
          updated_at: NOW,
        });
      }
      if (method === "PATCH") {
        state.mutations.push("organization.update");
        return fulfill(route, {
          id: ORG_ID,
          name: String(payload.name || ORG_NAME),
          slug: ORG_SLUG,
          description: payload.description ?? null,
          use_case: "mixed_use",
          sites: state.sites,
          updated_at: NOW,
        });
      }
    }

    // Organization activation and portfolio.
    if (path === `/organizations/${ORG_SLUG}/activation` && method === "GET") {
      return fulfill(route, {
        organization_id: ORG_ID,
        organization_slug: ORG_SLUG,
        completed: 3,
        total: 4,
        next_step: "first_invitation",
        milestones: [
          {
            key: "first_site",
            complete: true,
            count: state.sites.length,
            first_at: "2026-01-01T00:00:00Z",
          },
          {
            key: "first_place",
            complete: true,
            count: data.places.length,
            first_at: "2026-01-02T00:00:00Z",
          },
          {
            key: "first_manager",
            complete: true,
            count: state.managers.length,
            first_at: "2026-01-03T00:00:00Z",
          },
          {
            key: "first_invitation",
            complete: false,
            count: 0,
            first_at: null,
          },
        ],
      });
    }
    if (path === `/organizations/${ORG_SLUG}/sites` && method === "GET") {
      return fulfill(route, state.sites.map(data.summary));
    }
    if (path === `/organizations/${ORG_SLUG}/sites` && method === "POST") {
      state.mutations.push("organization.site.create");
      const name = String(payload.name || "New Site");
      const created = {
        organization_id: ORG_ID,
        parent_site_id: payload.parent_site_id || null,
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        use_case: String(payload.use_case || "mixed_use"),
        description: payload.description ? String(payload.description) : null,
        address: String(payload.address || "Lagos, Nigeria"),
        timezone: String(payload.timezone || "Africa/Lagos"),
        notification_settings: {
          maintenance_updates: true,
          resident_announcements: true,
          emergency_alerts: true,
          visitor_arrivals: true,
          weekly_operations_summary: false,
        },
        is_active: true,
        place_count: 0,
        child_site_count: 0,
        parent_site_name: null,
        created_at: NOW,
        updated_at: NOW,
        id: `site-created-${state.sites.length + 1}`,
        site_admin: null,
        onboarding_email: "queued",
        user_created: true,
      };
      state.sites.push(created);
      return fulfill(route, created);
    }
    if (path === `/organizations/${ORG_SLUG}/sites/tree` && method === "GET") {
      const roots = state.sites.filter((site) => !site.parent_site_id);
      const toNode = (site: Json): Json => ({
        ...data.summary(site),
        children: state.sites
          .filter((child) => child.parent_site_id === site.id)
          .map(toNode),
      });
      return fulfill(route, roots.map(toNode));
    }
    const orgSiteMatch = path.match(
      new RegExp(`^/organizations/${ORG_SLUG}/sites/([^/]+)$`),
    );
    if (orgSiteMatch && method === "GET") {
      const site = state.sites.find((item) => item.id === orgSiteMatch[1]);
      return fulfill(route, site ? data.detail(site) : null);
    }
    if (orgSiteMatch && method === "PATCH") {
      state.mutations.push("organization.site.update");
      const site = state.sites.find((item) => item.id === orgSiteMatch[1]);
      if (site) Object.assign(site, payload, { updated_at: NOW });
      return fulfill(route, site ? data.summary(site) : null);
    }
    const siteMoveMatch = path.match(
      new RegExp(`^/organizations/${ORG_SLUG}/sites/([^/]+)/move$`),
    );
    if (siteMoveMatch && method === "POST") {
      state.mutations.push("organization.site.move");
      const site = state.sites.find((item) => item.id === siteMoveMatch[1]);
      if (site) {
        site.parent_site_id = payload.parent_site_id || null;
        site.updated_at = NOW;
      }
      return fulfill(route, site ? data.summary(site) : null);
    }
    const siteActiveMatch = path.match(
      new RegExp(
        `^/organizations/${ORG_SLUG}/sites/([^/]+)/(activate|archive)$`,
      ),
    );
    if (siteActiveMatch && method === "POST") {
      state.mutations.push("organization.site.active");
      const site = state.sites.find((item) => item.id === siteActiveMatch[1]);
      if (site) {
        site.is_active = siteActiveMatch[2] === "activate";
        site.updated_at = NOW;
      }
      return fulfill(route, site ? data.summary(site) : null);
    }

    // Organization managers and Site roles.
    if (path === `/organizations/${ORG_SLUG}/managers`) {
      if (method === "GET") {
        const siteId = url.searchParams.get("site_id");
        const managers = state.managers.filter(
          (manager) =>
            !siteId || record(manager.site).id === siteId,
        );
        return fulfill(route, { managers, total: managers.length });
      }
      if (method === "POST") {
        state.mutations.push("organization.manager.create");
        const site = siteById(String(payload.site_id || "site-harbour")) || data.sites[0];
        const role = state.orgRoles[1] || state.orgRoles[0];
        const manager = {
          assignment_id: `manager-created-${state.managers.length + 1}`,
          site: data.summary(site),
          user: {
            id: `user-manager-${state.managers.length + 1}`,
            name: String(payload.display_name || "New Manager"),
            email: String(payload.email || "new.manager@example.test"),
            phone: payload.phone ?? null,
            is_active: true,
            onboarded: false,
          },
          role: "site_admin",
          status: "active",
          roles: [data.siteRoles[1] || role],
          effective_permissions: ["*"],
        };
        state.managers.push(manager);
        return fulfill(route, manager);
      }
    }
    const orgManagerRolesMatch = path.match(
      new RegExp(`^/organizations/${ORG_SLUG}/managers/([^/]+)/roles$`),
    );
    if (orgManagerRolesMatch && method === "PATCH") {
      state.mutations.push("organization.manager.roles");
      const manager = state.managers.find(
        (item) => item.assignment_id === orgManagerRolesMatch[1],
      );
      if (manager) {
        const ids = Array.isArray(payload.role_ids)
          ? (payload.role_ids as unknown[]).map(String)
          : [];
        const roles = data.siteRoles.filter((role) => ids.includes(role.id));
        manager.roles = roles;
        manager.effective_permissions = Array.from(
          new Set(roles.flatMap((role) => role.permissions as string[])),
        );
      }
      return fulfill(route, {
        assignment_id: orgManagerRolesMatch[1],
        roles: manager ? manager.roles : [],
        effective_permissions: manager ? manager.effective_permissions : [],
      });
    }
    const orgManagerMatch = path.match(
      new RegExp(`^/organizations/${ORG_SLUG}/managers/([^/]+)$`),
    );
    if (orgManagerMatch && method === "DELETE") {
      state.mutations.push("organization.manager.remove");
      state.managers = state.managers.filter(
        (item) => item.assignment_id !== orgManagerMatch[1],
      );
      return fulfill(route, {
        assignment_id: orgManagerMatch[1],
        source: "manager",
        status: "removed",
      });
    }
    if (path === `/organizations/${ORG_SLUG}/site-roles` && method === "GET") {
      return fulfill(route, data.siteRoles);
    }

    // Site manager workspace endpoints.
    const adminSiteManagersMatch = path.match(
      /^\/admin\/sites\/([^/]+)\/managers$/,
    );
    if (adminSiteManagersMatch && method === "GET") {
      const site = siteById(adminSiteManagersMatch[1]) || data.sites[0];
      return fulfill(route, {
        site,
        effective_use_case: site.use_case,
        managers: state.managers.filter(
          (manager) => record(manager.site).id === site.id,
        ),
      });
    }
    if (adminSiteManagersMatch && method === "POST") {
      state.mutations.push("site.manager.create");
      const site = siteById(adminSiteManagersMatch[1]) || data.sites[0];
      const manager = {
        assignment_id: `manager-created-${state.managers.length + 1}`,
        site: data.summary(site),
        user: {
          id: `user-manager-${state.managers.length + 1}`,
          name: String(payload.display_name || "New Manager"),
          email: String(payload.email || "new.manager@example.test"),
          phone: payload.phone ?? null,
          is_active: true,
          onboarded: false,
        },
        role: "site_admin",
        status: "active",
        roles: [data.siteRoles[0]],
        effective_permissions: ["*"],
      };
      state.managers.push(manager);
      return fulfill(route, {
        assignment_id: manager.assignment_id,
        onboarding_email: "queued",
        user_created: true,
        roles: manager.roles,
        effective_permissions: manager.effective_permissions,
      });
    }
    const adminSiteManagerRolesMatch = path.match(
      /^\/admin\/sites\/([^/]+)\/managers\/([^/]+)\/roles$/,
    );
    if (adminSiteManagerRolesMatch && method === "PATCH") {
      state.mutations.push("site.manager.roles");
      const manager = state.managers.find(
        (item) => item.assignment_id === adminSiteManagerRolesMatch[2],
      );
      if (manager) {
        const ids = Array.isArray(payload.role_ids)
          ? (payload.role_ids as unknown[]).map(String)
          : [];
        manager.roles = data.siteRoles.filter((role) =>
          ids.includes(role.id),
        );
      }
      return fulfill(route, manager ?? null);
    }
    const adminSiteManagerDeleteMatch = path.match(
      /^\/admin\/sites\/([^/]+)\/people\/manager\/([^/]+)$/,
    );
    if (adminSiteManagerDeleteMatch && method === "DELETE") {
      state.mutations.push("site.manager.remove");
      state.managers = state.managers.filter(
        (item) => item.assignment_id !== adminSiteManagerDeleteMatch[2],
      );
      return fulfill(route, {
        assignment_id: adminSiteManagerDeleteMatch[2],
        source: "manager",
        status: "removed",
      });
    }

    // Organization administrators and roles.
    if (path === "/admin/admins/list" && method === "GET") {
      return fulfill(route, paginated(state.orgAdmins));
    }
    if (path === "/admin/admins/create" && method === "POST") {
      state.mutations.push("admin.create");
      const role =
        state.orgRoles.find((item) => item.id === payload.role_id) ||
        state.orgRoles[0];
      const created = {
        id: `admin-created-${state.orgAdmins.length + 1}`,
        user: {
          id: `user-admin-${state.orgAdmins.length + 1}`,
          email: String(payload.email || "new.admin@example.test"),
          first_name: String(payload.first_name || "New"),
          last_name: String(payload.last_name || "Administrator"),
          name: `${String(payload.first_name || "New")} ${String(payload.last_name || "Administrator")}`,
          is_active: true,
        },
        name: `${String(payload.first_name || "New")} ${String(payload.last_name || "Administrator")}`,
        role_id: role.id,
        role,
        roles: [role],
        role_ids: [role.id],
        permissions: null,
        permissions_parsed: role.permissions,
        effective_permissions: role.permissions,
        created_at: NOW,
        updated_at: NOW,
      };
      state.orgAdmins.push(created);
      return fulfill(route, created);
    }
    const adminUpdateMatch = path.match(/^\/admin\/admins\/update\/([^/]+)$/);
    if (adminUpdateMatch && method === "PUT") {
      state.mutations.push("admin.update");
      const admin = state.orgAdmins.find(
        (item) => item.id === adminUpdateMatch[1],
      );
      const role =
        state.orgRoles.find((item) => item.id === payload.role_id) ||
        state.orgRoles[0];
      if (admin) {
        admin.role_id = role.id;
        admin.role = role;
        admin.roles = [role];
        admin.role_ids = [role.id];
      }
      return fulfill(route, admin ?? null);
    }
    const adminDeleteMatch = path.match(/^\/admin\/admins\/delete\/([^/]+)$/);
    if (adminDeleteMatch && method === "DELETE") {
      state.mutations.push("admin.delete");
      state.orgAdmins = state.orgAdmins.filter(
        (item) => item.id !== adminDeleteMatch[1],
      );
      return fulfill(route, { id: adminDeleteMatch[1], status: "removed" });
    }
    if (path === "/admin/role/list" && method === "GET") {
      return fulfill(route, paginated(state.orgRoles));
    }

    // Policy standards and assignments.
    if (path === `/organizations/${ORG_SLUG}/policies` && method === "GET") {
      const activeSites = state.sites.filter((site) => site.is_active);
      return fulfill(route, {
        available_policies: 12,
        site_count: activeSites.length,
        template_count: state.policyTemplates.length,
        sites_with_template: state.policyAssignments.filter(
          (assignment) => assignment.template_id,
        ).length,
        sites_without_template: state.policyAssignments.filter(
          (assignment) => !assignment.template_id,
        ).length,
        sites_with_overrides: 0,
        templates: state.policyTemplates,
        recent_changes: state.auditEvents,
      });
    }
    if (path === `/organizations/${ORG_SLUG}/policy-catalog` && method === "GET") {
      return fulfill(route, { use_case: null, groups: [] });
    }
    if (path === `/organizations/${ORG_SLUG}/policy-templates` && method === "GET") {
      return fulfill(route, state.policyTemplates);
    }
    if (path === `/organizations/${ORG_SLUG}/policy-templates` && method === "POST") {
      state.mutations.push("organization.policy.template.create");
      const template = {
        id: `policy-template-${state.policyTemplates.length + 1}`,
        name: String(payload.name || "New standard"),
        description: payload.description ? String(payload.description) : null,
        use_cases: Array.isArray(payload.use_cases)
          ? (payload.use_cases as unknown[]).map(String)
          : [],
        version: 1,
        values: record(payload.values),
        assigned_site_ids: [],
      };
      state.policyTemplates.push(template);
      return fulfill(route, template);
    }
    const templateMatch = path.match(
      new RegExp(`^/organizations/${ORG_SLUG}/policy-templates/([^/]+)$`),
    );
    if (templateMatch && method === "PATCH") {
      state.mutations.push("organization.policy.template.update");
      const template = state.policyTemplates.find(
        (item) => item.id === templateMatch[1],
      );
      if (template) Object.assign(template, payload);
      return fulfill(route, template ?? null);
    }
    if (templateMatch && method === "DELETE") {
      state.mutations.push("organization.policy.template.delete");
      state.policyTemplates = state.policyTemplates.filter(
        (item) => item.id !== templateMatch[1],
      );
      return fulfill(route, { id: templateMatch[1], status: "deleted" });
    }
    if (path === `/organizations/${ORG_SLUG}/policy-assignments` && method === "GET") {
      return fulfill(route, state.policyAssignments);
    }
    if (path === `/organizations/${ORG_SLUG}/policy-assignments` && method === "POST") {
      if (!payload.preview) {
        state.mutations.push("organization.policy.assign");
      }
      const templateId = String(payload.template_id || "");
      const template = state.policyTemplates.find(
        (item) => item.id === templateId,
      );
      const siteIds = Array.isArray(payload.site_ids)
        ? (payload.site_ids as unknown[]).map(String)
        : [];
      return fulfill(route, {
        template_id: templateId,
        template_name: template ? template.name : "Standard",
        template_version: template ? Number(template.version) : 1,
        sites: siteIds.map((siteId) => ({
          site_id: siteId,
          site_name:
            state.sites.find((site) => site.id === siteId)?.name || siteId,
          use_case:
            state.sites.find((site) => site.id === siteId)?.use_case ||
            "mixed_use",
          changed_values: [],
          site_override_keys: [],
        })),
        conflicts: [],
        applies_immediately: true,
      });
    }
    const assignmentDeleteMatch = path.match(
      new RegExp(`^/organizations/${ORG_SLUG}/policy-assignments/([^/]+)$`),
    );
    if (assignmentDeleteMatch && method === "DELETE") {
      state.mutations.push("organization.policy.unassign");
      return fulfill(route, { site_id: assignmentDeleteMatch[1] });
    }
    if (path === `/organizations/${ORG_SLUG}/policies/audit` && method === "GET") {
      return fulfill(route, state.auditEvents);
    }
    const sitePolicyCatalogMatch = path.match(
      new RegExp(`^/organizations/${ORG_SLUG}/sites/([^/]+)/policies$`),
    );
    if (sitePolicyCatalogMatch && method === "GET") {
      const assignment = state.policyAssignments.find(
        (item) => item.site_id === sitePolicyCatalogMatch[1],
      );
      return fulfill(route, {
        site_id: sitePolicyCatalogMatch[1],
        use_case:
          siteById(sitePolicyCatalogMatch[1])?.use_case || "mixed_use",
        modules: [],
        template: assignment?.template_id
          ? {
              id: assignment.template_id,
              name: assignment.template_name,
              version: 1,
            }
          : null,
        groups: [],
        policies: [],
      });
    }
    const sitePolicyHistoryMatch = path.match(
      new RegExp(`^/organizations/${ORG_SLUG}/sites/([^/]+)/policies/history$`),
    );
    if (sitePolicyHistoryMatch && method === "GET") {
      return fulfill(route, state.auditEvents);
    }

    // Plugins catalogue and provider connections.
    if (path === "/admin/plugins/marketplace" && method === "GET") {
      return fulfill(
        route,
        paginated(
          data.marketplacePlugins,
          Number(url.searchParams.get("page") || 1),
          Number(url.searchParams.get("page_size") || 12),
        ),
      );
    }
    if (path === "/admin/plugins/marketplace/categories" && method === "GET") {
      return fulfill(route, [
        { name: "operations", pluginCount: 1 },
        { name: "utilities", pluginCount: 1 },
      ]);
    }
    if (path === "/admin/plugins" && method === "GET") {
      return fulfill(route, data.plugins);
    }

    // Route-specific integration detail.
    const integrationMatch = path.match(/^\/admin\/integrations\/([^/]+)$/);
    if (integrationMatch && method === "GET") {
      return fulfill(
        route,
        data.integrations.find((item) => item.id === integrationMatch[1]) ||
          null,
      );
    }
    if (path === "/admin/integrations" && method === "GET") {
      return fulfill(route, paginated(data.integrations));
    }
    const integrationActionMatch = path.match(
      /^\/admin\/integrations\/([^/]+)\/(enable|disable)$/,
    );
    if (integrationActionMatch && method === "POST") {
      state.mutations.push(`integration.${integrationActionMatch[2]}`);
      const integration = data.integrations.find(
        (item) => item.name === integrationActionMatch[1],
      );
      if (integration) {
        integration.enabled = integrationActionMatch[2] === "enable";
      }
      return fulfill(route, integration ?? null);
    }

    await route.fallback();
  });
}
