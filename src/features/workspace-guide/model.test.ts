import { describe, expect, it } from "vitest";

import type { UseCase, WorkspaceContext } from "@/features/context/api";
import type { SiteModuleList } from "@/features/modules/api";
import type { OrganizationActivation } from "@/features/organization-workspace/api";

import type { SiteActivation } from "./api";
import {
  buildOrganizationGuide,
  buildSiteGuide,
  groupCapabilities,
} from "./model";

const MODULE_COPY: Record<string, { label: string; description: string }> = {
  properties: {
    label: "Property management",
    description: "Properties, buildings, floors and units or spaces.",
  },
  people: {
    label: "Parties & roles",
    description: "Owners, managers, tenants, residents, staff and guests.",
  },
  billing: {
    label: "Billing",
    description: "Charges, invoices, payments and balances.",
  },
  access_control: {
    label: "Access control",
    description: "Visitors, checkpoints and access records.",
  },
  maintenance: {
    label: "Maintenance",
    description: "Requests, assignment and status tracking.",
  },
};

function siteContext({
  modules = ["properties", "people", "billing", "access_control"],
  roles = [
    {
      id: "role-1",
      name: "Site administrator",
      code: "site_admin",
      permissions: ["*"],
    },
  ],
  effectivePermissions = [],
  isAdministrator = true,
  useCase = "residential",
}: {
  modules?: string[];
  roles?: WorkspaceContext["management"]["roles"];
  effectivePermissions?: string[];
  isAdministrator?: boolean;
  useCase?: UseCase;
} = {}): WorkspaceContext {
  const site = {
    id: "site-1",
    name: "Hillcrest Site",
    slug: "hillcrest",
    use_case: useCase,
    parent_site_id: null,
  };
  return {
    contract_version: "vmscore.context/v2",
    organization_id: "org-1",
    effective_use_case: useCase,
    site_id: "site-1",
    site_timezone: "Africa/Lagos",
    place_id: null,
    context_scope: "administration",
    modules,
    module_groups: [],
    module_details: modules.map((key) => ({
      key,
      ...(MODULE_COPY[key] ?? { label: key, description: "" }),
    })),
    active_plugins: [],
    assistant: {
      available: false,
      reason: null,
      module: "ai_assistant",
      workspace: "site",
      principal: "site_admin",
      module_enabled: false,
      entitled: false,
      provider_configured: false,
      usage: null,
      entitlement: null,
    },
    management: {
      mode: "local",
      management_required: true,
      is_administrator: isAdministrator,
      site_admin_id: "sa-1",
      selected_site: site,
      authoritative_site: site,
      administrators: [],
      roles,
      effective_permissions: effectivePermissions,
    },
  };
}

function siteActivation(
  milestones: SiteActivation["milestones"],
  nextStep: string | null = null,
): SiteActivation {
  return {
    site_id: "site-1",
    site_slug: "hillcrest",
    completed: milestones.filter((milestone) => milestone.complete).length,
    total: milestones.length,
    next_step: nextStep,
    milestones,
  };
}

const allSiteMilestones = [
  { key: "place", complete: true, count: 1, first_at: "2027-01-01T09:00:00Z" },
  { key: "person", complete: false, count: 0, first_at: null },
  { key: "access", complete: false, count: 0, first_at: null },
  { key: "billing", complete: false, count: 0, first_at: null },
  { key: "maintenance", complete: false, count: 0, first_at: null },
];

describe("buildSiteGuide", () => {
  it("lists enabled modules as capabilities with permitted destinations", () => {
    const guide = buildSiteGuide({
      context: siteContext(),
      activation: siteActivation(allSiteMilestones, "person"),
    });

    expect(guide.workspace).toEqual({
      kind: "site",
      id: "site-1",
      label: "Hillcrest Site",
    });
    expect(guide.domain).toBe("residential");
    expect(guide.capabilities).toEqual([
      {
        key: "properties",
        label: "Property management",
        description: "Properties, buildings, floors and units or spaces.",
        href: "/admin/residential/units",
        group: "Overview",
      },
      {
        key: "people",
        label: "Parties & roles",
        description: "Owners, managers, tenants, residents, staff and guests.",
        href: "/admin/residential/occupancies",
        group: "Overview",
      },
      {
        key: "billing",
        label: "Billing",
        description: "Charges, invoices, payments and balances.",
        href: "/admin/charges",
        group: "Finance",
      },
      {
        key: "access_control",
        label: "Access control",
        description: "Visitors, checkpoints and access records.",
        href: "/admin/gates",
        group: "Access",
      },
    ]);
    expect(guide.availableCapabilities).toEqual([]);
  });

  it("reports modules the domain supports but the Site switched off", () => {
    const siteModules: SiteModuleList = {
      site_id: "site-1",
      effective_use_case: "residential",
      modules: [
        {
          key: "properties",
          label: "Property management",
          description: "Properties, buildings, floors and units or spaces.",
          enabled: true,
          supported: true,
        },
        {
          key: "leases",
          label: "Leases",
          description: "Agreement dates, rent, expiry and renewal state.",
          enabled: false,
          supported: true,
        },
      ],
    };

    const guide = buildSiteGuide({
      context: siteContext(),
      activation: siteActivation(allSiteMilestones, "person"),
      siteModules,
    });

    expect(guide.availableCapabilities).toEqual([
      {
        key: "leases",
        label: "Leases",
        description: "Agreement dates, rent, expiry and renewal state.",
        href: null,
        group: "More",
      },
    ]);
  });

  it("turns activation milestones into pre-ticked steps with real actions", () => {
    const guide = buildSiteGuide({
      context: siteContext({
        modules: [
          "properties",
          "people",
          "billing",
          "access_control",
          "maintenance",
        ],
      }),
      activation: siteActivation(allSiteMilestones, "person"),
    });

    expect(guide.steps.map((step) => step.key)).toEqual([
      "place",
      "person",
      "access",
      "billing",
      "maintenance",
    ]);
    expect(guide.steps[0]).toEqual({
      key: "place",
      label: "Add residences and units",
      description:
        "Create the buildings and units residents live in. Units hold households, charges and maintenance requests.",
      complete: true,
      count: 1,
      firstAt: "2027-01-01T09:00:00Z",
      action: { label: "Residencies", href: "/admin/residential/units" },
    });
    expect(guide.steps[1]).toMatchObject({
      key: "person",
      complete: false,
      count: 0,
      action: {
        label: "Residents & households",
        href: "/admin/residential/occupancies",
      },
    });
    expect(guide.steps[4].action).toEqual({
      label: "Maintenance",
      href: "/admin/residential/maintenance",
    });
    expect(guide.completed).toBe(1);
    expect(guide.total).toBe(5);
    expect(guide.nextStep).toBe("person");
    expect(guide.playbookSummary).toContain("residences");
    expect(guide.operations).toEqual([]);
  });

  it("drops destinations the signed-in manager may not open", () => {
    const restricted = buildSiteGuide({
      context: siteContext({
        roles: [
          {
            id: "role-2",
            name: "Manager",
            code: "manager",
            permissions: ["places.show"],
          },
        ],
        effectivePermissions: ["places.show"],
      }),
      activation: siteActivation(allSiteMilestones, "person"),
    });

    const access = restricted.capabilities.find(
      (capability) => capability.key === "access_control",
    );
    expect(access?.href).toBe("/admin/residential/visitors");
    const billing = restricted.capabilities.find(
      (capability) => capability.key === "billing",
    );
    expect(billing?.href).toBe("/admin/charges");
  });

  it("keeps permission-gated links when the manager holds the grant", () => {
    const guide = buildSiteGuide({
      context: siteContext({
        roles: [
          {
            id: "role-3",
            name: "Access manager",
            code: "access_manager",
            permissions: ["gates.list"],
          },
        ],
        effectivePermissions: ["gates.list"],
      }),
      activation: siteActivation(allSiteMilestones, "person"),
    });

    const access = guide.capabilities.find(
      (capability) => capability.key === "access_control",
    );
    expect(access?.href).toBe("/admin/gates");
  });

  it("degrades unknown milestone keys to a readable step", () => {
    const guide = buildSiteGuide({
      context: siteContext(),
      activation: siteActivation(
        [{ key: "mystery_step", complete: false, count: 0, first_at: null }],
        null,
      ),
    });

    expect(guide.steps).toEqual(
      expect.arrayContaining([
        {
          key: "mystery_step",
          label: "mystery step",
          description: "",
          complete: false,
          count: 0,
          firstAt: null,
          action: null,
        },
      ]),
    );
    expect(guide.nextStep).toBe("place");
  });

  it("builds a domain playbook for every use case", () => {
    const useCases: UseCase[] = [
      "residential",
      "commercial",
      "mixed_use",
      "hospitality",
    ];
    for (const useCase of useCases) {
      const guide = buildSiteGuide({
        context: siteContext({
          useCase,
          modules: [
            "properties",
            "people",
            "billing",
            "access_control",
            "maintenance",
            "reservations",
            "housekeeping",
            "service_requests",
          ],
        }),
        activation: siteActivation(allSiteMilestones, "person"),
      });
      expect(guide.domain).toBe(useCase);
      expect(guide.playbookSummary).toBeTruthy();
      expect(guide.steps).toHaveLength(5);
      expect(guide.nextStep).toBe("person");
    }
  });

  it("uses the create-capable guide destination for lease operations", () => {
    const guide = buildSiteGuide({
      context: siteContext({
        useCase: "residential",
        modules: ["properties", "leases"],
      }),
      activation: siteActivation(allSiteMilestones, "person"),
    });

    expect(
      guide.operations?.find((operation) => operation.key === "leases"),
    ).toMatchObject({
      label: "Draft leases and occupancy agreements",
      href: "/admin/residential/leases",
    });
  });

  it("uses the hospitality playbook copy, destinations and module-gated operations", () => {
    const guide = buildSiteGuide({
      context: siteContext({
        useCase: "hospitality",
        modules: [
          "properties",
          "reservations",
          "access_control",
          "billing",
          "maintenance",
          "housekeeping",
          "service_requests",
        ],
      }),
      activation: siteActivation(allSiteMilestones, "person"),
    });

    expect(guide.steps.map((step) => step.label)).toEqual([
      "Create room categories and rooms",
      "Register guests and take the first booking",
      "Set up guest access and gate credentials",
      "Set up charge definitions for guest folios",
      "Log the first room maintenance request",
    ]);
    expect(guide.steps[0].action).toEqual({
      label: "Rooms",
      href: "/admin/hospitality/rooms",
    });
    expect(guide.steps[1].action).toEqual({
      label: "Bookings",
      href: "/admin/bookings",
    });
    expect(guide.steps[3].action).toEqual({
      label: "Charge definitions",
      href: "/admin/charges",
    });
    expect(guide.operations?.map((operation) => operation.key)).toEqual([
      "housekeeping",
      "service_requests",
    ]);

    const withoutServiceRequests = buildSiteGuide({
      context: siteContext({
        useCase: "hospitality",
        modules: ["properties", "housekeeping"],
      }),
      activation: siteActivation([allSiteMilestones[0]], "place"),
    });
    expect(
      withoutServiceRequests.steps.map((step) => step.key),
    ).toEqual(["place"]);
    expect(
      withoutServiceRequests.operations?.map((operation) => operation.key),
    ).toEqual(["housekeeping"]);
  });
});

function organizationActivation(
  milestones: OrganizationActivation["milestones"],
  nextStep: string | null = null,
): OrganizationActivation {
  return {
    organization_id: "org-1",
    organization_slug: "harbour-group",
    completed: milestones.filter((milestone) => milestone.complete).length,
    total: milestones.length,
    next_step: nextStep,
    milestones,
  };
}

describe("buildOrganizationGuide", () => {
  const organization = { id: "org-1", name: "Harbour Group", slug: "harbour-group" };
  const milestones = [
    { key: "site", complete: true, count: 1, first_at: "2027-01-01T09:00:00Z" },
    { key: "place", complete: false, count: 0, first_at: null },
    { key: "manager", complete: false, count: 0, first_at: null },
  ];

  it("uses organization activation milestones and their actions", () => {
    const guide = buildOrganizationGuide({
      organization,
      activation: organizationActivation(milestones, "place"),
      sites: [{ use_case: "residential" }],
    });

    expect(guide.workspace).toEqual({
      kind: "organization",
      id: "harbour-group",
      label: "Harbour Group",
    });
    expect(guide.steps[0]).toEqual({
      key: "site",
      label: "Create your first Site",
      description:
        "A Site is the operating boundary that owns Places, people and access.",
      complete: true,
      count: 1,
      firstAt: "2027-01-01T09:00:00Z",
      action: { label: "Create Site", href: "/organization/sites" },
    });
    expect(guide.completed).toBe(1);
    expect(guide.total).toBe(3);
    expect(guide.nextStep).toBe("place");
  });

  it("describes capabilities unlocked by the organization's Site domains", () => {
    const guide = buildOrganizationGuide({
      organization,
      activation: organizationActivation(milestones, "place"),
      sites: [{ use_case: "residential" }],
    });

    expect(guide.domain).toBe("residential");
    const keys = guide.capabilities.map((capability) => capability.key);
    expect(keys).toContain("properties");
    expect(keys).toContain("charges");
    expect(keys).toContain("residential");
    expect(new Set(keys).size).toBe(keys.length);
    const properties = guide.capabilities.find(
      (capability) => capability.key === "properties",
    );
    expect(properties).toMatchObject({
      label: "Sites, buildings and units",
      description: null,
      href: null,
      group: "Operations",
    });
    expect(guide.availableCapabilities).toEqual([]);
  });

  it("merges domains when Sites run different use cases and has none before a Site exists", () => {
    const mixed = buildOrganizationGuide({
      organization,
      activation: organizationActivation(milestones, "place"),
      sites: [{ use_case: "residential" }, { use_case: "hospitality" }],
    });
    expect(mixed.domain).toBeNull();
    expect(mixed.capabilities.map((capability) => capability.key)).toEqual(
      expect.arrayContaining(["residential", "hospitality", "charges"]),
    );

    const empty = buildOrganizationGuide({
      organization,
      activation: organizationActivation(milestones, "place"),
      sites: [],
    });
    expect(empty.domain).toBeNull();
    expect(empty.capabilities).toEqual([]);
  });
});

describe("groupCapabilities", () => {
  it("keeps first-appearance group order and falls back to a stable key", () => {
    const groups = groupCapabilities([
      { key: "a", label: "A", description: null, href: null, group: "Finance" },
      { key: "b", label: "B", description: null, href: null, group: "Access" },
      { key: "c", label: "C", description: null, href: null, group: "Finance" },
    ]);

    expect(groups).toEqual([
      {
        key: "finance",
        label: "Finance",
        capabilities: [
          { key: "a", label: "A", description: null, href: null, group: "Finance" },
          { key: "c", label: "C", description: null, href: null, group: "Finance" },
        ],
      },
      {
        key: "access",
        label: "Access",
        capabilities: [
          { key: "b", label: "B", description: null, href: null, group: "Access" },
        ],
      },
    ]);
  });
});
