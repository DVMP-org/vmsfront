import { describe, expect, it } from "vitest";

import type { CurrentUserContext } from "@/types";

import { invitationSummary } from "./invitation-context";

const baseContext = {
  organization: { id: "org-1", name: "Harbour Estate", slug: "harbour" },
  party: null,
  admin: null,
  workspaces: [],
} as unknown as CurrentUserContext;

describe("invitationSummary", () => {
  it("names the Organization, Site and employee roles on a staff invite", () => {
    const summary = invitationSummary({
      ...baseContext,
      employee_workspaces: [
        {
          employee_id: "employee-1",
          status: "active",
          site: {
            id: "site-1",
            name: "Harbour Court",
          },
          roles: [
            { id: "role-1", name: "Security officer" },
            { id: "role-2", name: "Maintenance technician" },
          ],
          effective_permissions: [],
          maintenance_categories: [],
        },
      ],
    } as unknown as CurrentUserContext);

    expect(summary).toEqual({
      organizationName: "Harbour Estate",
      siteName: "Harbour Court",
      roleName: "Security officer · Maintenance technician",
    });
  });

  it("names a Site administrator invitation", () => {
    const summary = invitationSummary({
      ...baseContext,
      site_workspaces: [
        {
          assignment_id: "admin-1",
          role: "site_admin",
          site: { id: "site-1", name: "Harbour Court" },
          effective_permissions: [],
        },
      ],
    } as unknown as CurrentUserContext);

    expect(summary.siteName).toBe("Harbour Court");
    expect(summary.roleName).toBe("Site administrator");
  });

  it("names an Organization-wide administrator invitation", () => {
    const summary = invitationSummary({
      ...baseContext,
      admin: {
        id: "admin-1",
        roles: [{ id: "role-1", name: "Organization owner" }],
      },
    } as unknown as CurrentUserContext);

    expect(summary.siteName).toBe("Organization-wide");
    expect(summary.roleName).toBe("Organization owner");
  });

  it("names the Site and resident role for a Place invitation", () => {
    const summary = invitationSummary({
      ...baseContext,
      workspaces: [
        {
          id: "relationship-1",
          role: "resident_of",
          place: {
            id: "place-1",
            name: "Apartment 4B",
            site_name: "Harbour Court",
          },
        },
      ],
    } as unknown as CurrentUserContext);

    expect(summary.siteName).toBe("Harbour Court");
    expect(summary.roleName).toBe("Resident");
  });

  it("does not invent context when the server returned none", () => {
    expect(invitationSummary(baseContext)).toEqual({
      organizationName: "Harbour Estate",
      siteName: null,
      roleName: null,
    });
    expect(invitationSummary(null)).toEqual({
      organizationName: null,
      siteName: null,
      roleName: null,
    });
  });
});
