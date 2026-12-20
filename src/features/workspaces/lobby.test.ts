import { describe, expect, it } from "vitest";
import type { CurrentUserContext } from "@/types";
import { buildLobbyWorkspaces, resolveLobbyWorkspaces } from "./lobby";

function context(
  overrides: Partial<CurrentUserContext> = {},
): CurrentUserContext {
  return {
    user: { id: "user", email: "alex@example.com" } as never,
    party: null,
    admin: null,
    workspaces: [],
    site_workspaces: [],
    ...overrides,
  } as CurrentUserContext;
}

const siteWorkspace = {
  assignment_id: "assignment-1",
  role: "site_admin" as const,
  site: {
    id: "site-1",
    organization_id: "org-1",
    parent_site_id: null,
    name: "Pebble Court",
    slug: "pebble-court",
    use_case: "residential" as const,
    description: null,
    address: "1 Pebble Way",
    is_active: true,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
  },
  effective_permissions: ["places.list"],
};

const relationship = {
  id: "relationship-1",
  organization_id: "org-1",
  site_id: "site-1",
  role: "resident",
  status: "active",
  effective_from: null,
  effective_to: null,
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
  party: { id: "party-1", display_name: "Alex Morgan" },
  place: {
    id: "place-1",
    name: "APT 01",
    slug: "apt-01",
    kind: "unit",
    parent_id: "site-1",
    site_id: "site-1",
    site_name: "Pebble Court",
    is_active: true,
    effective_use_case: "residential",
  },
};

const organization = {
  id: "org-1",
  name: "Harbour Estate",
  slug: "harbour",
  use_case: "residential" as const,
  subscription: null,
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
};

const admin = {
  id: "admin-1",
  user_id: "user",
  role_id: "role-1",
  permissions: "*",
  role: { id: "role-1", name: "Super Admin" },
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
};

describe("buildLobbyWorkspaces", () => {
  it("does not offer organization administration without an organization admin record", () => {
    const workspaces = buildLobbyWorkspaces({
      context: context({ workspaces: [] as never }),
      organization,
    });

    expect(workspaces).toEqual([]);
  });

  it("offers organization administration only when the admin record exists", () => {
    const workspaces = buildLobbyWorkspaces({
      context: context({ admin: admin as never }),
      organization,
    });

    expect(workspaces).toHaveLength(1);
    expect(workspaces[0]).toMatchObject({
      type: "organization",
      title: "Organization administration",
      destination: "/organization",
      roleLabel: "Super Admin",
    });
  });

  it("keeps Site staff employment separate from Site administration", () => {
    const workspaces = buildLobbyWorkspaces({
      context: context({
        employee_workspaces: [
          {
            employee_id: "employee-1",
            employee_number: "SEC-001",
            status: "active",
            site: siteWorkspace.site,
            roles: [
              {
                id: "role-employee",
                name: "Security officer",
                code: "security_officer",
                audience: "employee",
                domain: "security",
                maintenance_categories: [],
                permissions: ["checkpoint_events.record"],
              } as never,
            ],
            effective_permissions: ["checkpoint_events.record"],
            maintenance_categories: [],
          },
        ],
      }),
      organization,
    });

    expect(workspaces).toHaveLength(1);
    expect(workspaces[0]).toMatchObject({
      type: "site_employee",
      title: "Pebble Court",
      category: "RESIDENTIAL STAFF",
      roleLabel: "Security officer",
      destination: "/staff/site-1?site_id=site-1",
      selection: { id: "site-1", name: "Pebble Court" },
    });
  });

  it("keeps site administration and party membership as separate destinations", () => {
    const workspaces = buildLobbyWorkspaces({
      context: context({
        workspaces: [relationship] as never,
        site_workspaces: [siteWorkspace],
      }),
      organization,
    });

    const siteCard = workspaces.find((item) => item.type === "site_admin");
    const partyCard = workspaces.find((item) => item.type === "party");

    expect(siteCard).toMatchObject({
      title: "Pebble Court",
      category: "RESIDENTIAL PROPERTY",
      destination: "/admin?site_id=site-1",
      roleLabel: "Site administrator",
      selection: { id: "site-1", name: "Pebble Court" },
    });
    expect(partyCard).toMatchObject({
      title: "Pebble Court - APT 01",
      category: "RESIDENTIAL HOME",
      roleLabel: "Resident",
      destination: "/workspace/place-1",
      // A party workspace still operates inside its Site.
      selection: { id: "site-1", name: "Pebble Court" },
    });
  });

  it("drops administrative place relationships from party cards", () => {
    const workspaces = buildLobbyWorkspaces({
      context: context({
        workspaces: [
          {
            ...relationship,
            role: "admin",
            is_super_admin: true,
          },
        ] as never,
      }),
      organization,
    });

    expect(workspaces).toEqual([]);
  });

  it("merges multiple memberships at one place into a single card", () => {
    const workspaces = buildLobbyWorkspaces({
      context: context({
        workspaces: [
          relationship,
          { ...relationship, id: "relationship-2", role: "owner" },
        ] as never,
      }),
      organization,
    });

    expect(workspaces).toHaveLength(1);
    expect(workspaces[0].title).toBe("Pebble Court - APT 01");
    expect(workspaces[0].roleLabel).toContain("Resident");
    expect(workspaces[0].roleLabel).toContain("Owner");
  });
});

describe("resolveLobbyWorkspaces", () => {
  const card = {
    id: "organization:org-1",
    type: "organization" as const,
    category: "ORGANIZATION",
    title: "Organization administration",
    roleLabel: "Owner",
    destination: "/organization",
  };

  it("reports an empty lobby", () => {
    expect(resolveLobbyWorkspaces([])).toEqual({ kind: "empty" });
  });

  it("redirects straight to a single authorized destination", () => {
    expect(resolveLobbyWorkspaces([card])).toEqual({
      kind: "redirect",
      workspace: card,
    });
  });

  it("shows the picker when more than one destination is authorized", () => {
    expect(
      resolveLobbyWorkspaces([card, { ...card, id: "party:place" }]),
    ).toEqual({ kind: "picker" });
  });
});

it("keeps inherited Sites distinct when they share one ancestor assignment", () => {
  const inherited = {
    ...siteWorkspace,
    site: {
      ...siteWorkspace.site,
      id: "child-site",
      parent_site_id: "site-1",
      name: "Annex",
    },
  };
  const cards = buildLobbyWorkspaces({
    context: context({ site_workspaces: [siteWorkspace, inherited] }),
    organization,
  });
  expect(new Set(cards.map((card) => card.id)).size).toBe(2);
  expect(cards.map((card) => card.selection?.id)).toEqual([
    "site-1",
    "child-site",
  ]);
});

it("uses the Site operating type independently of legacy organization and Place classification", () => {
  const workspaces = buildLobbyWorkspaces({
    context: context({
      site_workspaces: [
        {
          ...siteWorkspace,
          site: { ...siteWorkspace.site, use_case: "hospitality" },
        },
      ],
      workspaces: [relationship] as never,
    }),
    organization,
  });
  expect(workspaces.find((item) => item.type === "site_admin")).toMatchObject({
    useCase: "hospitality",
    category: "HOSPITALITY PROPERTY",
    destination: "/admin?site_id=site-1",
  });
  expect(workspaces.find((item) => item.type === "party")).toMatchObject({
    useCase: "residential",
    category: "RESIDENTIAL HOME",
  });
});

it.each([
  ["residential", "RESIDENTIAL PROPERTY", "RESIDENTIAL HOME"],
  ["commercial", "COMMERCIAL PROPERTY", "COMMERCIAL SPACE"],
  ["hospitality", "HOSPITALITY PROPERTY", "HOSPITALITY STAY"],
  ["mixed_use", "MIXED-USE PROPERTY", "MIXED-USE SPACE"],
] as const)(
  "uses the authoritative %s domain in both workspace cards",
  (useCase, siteCategory, personalCategory) => {
    const workspaces = buildLobbyWorkspaces({
      context: context({
        site_workspaces: [
          {
            ...siteWorkspace,
            site: { ...siteWorkspace.site, use_case: useCase },
          },
        ],
        workspaces: [
          {
            ...relationship,
            place: { ...relationship.place, effective_use_case: useCase },
          },
        ] as never,
      }),
      organization,
    });
    expect(
      workspaces.find((item) => item.type === "site_admin")?.category,
    ).toBe(siteCategory);
    expect(workspaces.find((item) => item.type === "party")?.category).toBe(
      personalCategory,
    );
  },
);
