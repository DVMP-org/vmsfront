import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { StaffContext } from "./api";
import { StaffSidebar } from "./StaffSidebar";

const baseContext = {
  site: {
    id: "site-1",
    organization_id: "org-1",
    parent_site_id: null,
    name: "Harbour Heights",
    slug: "harbour-heights",
    use_case: "residential",
    description: null,
    address: "1 Harbour Way",
    timezone: "Africa/Lagos",
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
  employee_id: "employee-1",
  employee_name: "Gate Guard",
  employee_number: "SEC-001",
  status: "active",
  roles: [
    {
      id: "role-1",
      name: "Security officer",
      code: "security_officer",
      audience: "employee",
      domain: "security",
      maintenance_categories: [],
      permissions: ["checkpoint_events.record"],
    },
  ],
  effective_permissions: [
    "checkpoint_events.record",
    "maintenance_work.list",
    "maintenance_work.update",
  ],
  maintenance_categories: ["electrical"],
  sections: ["checkpoints", "maintenance"],
  movement_log_scope: "assigned_gate",
} as unknown as StaffContext;

describe("StaffSidebar", () => {
  it("shows the staff identity and links to every available work section", () => {
    render(<StaffSidebar context={baseContext} />);

    expect(screen.getByText("Gate Guard")).toBeVisible();
    expect(screen.getByText("Harbour Heights")).toBeVisible();
    expect(screen.getByText("SEC-001")).toBeVisible();
    expect(screen.getByText("Security officer")).toBeVisible();
    const navigation = screen.getByRole("navigation", {
      name: "Staff workspace navigation",
    });
    expect(navigation).toBeVisible();
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute(
      "href",
      "#staff-overview",
    );
    expect(screen.getByRole("link", { name: "Assigned work" })).toHaveAttribute(
      "href",
      "#staff-work",
    );
    expect(
      screen.getByRole("link", { name: "Checkpoint operations" }),
    ).toHaveAttribute("href", "#staff-checkpoint");
    expect(screen.getByRole("link", { name: "Movement log" })).toHaveAttribute(
      "href",
      "#movement-log",
    );
    expect(
      screen.getByRole("link", { name: "All workspaces" }),
    ).toHaveAttribute("href", "/?lobby=1");
  });

  it("shows the access overview for an employee with a generic role", () => {
    render(
      <StaffSidebar
        context={
          {
            ...baseContext,
            sections: [],
            permissions: [],
            effective_permissions: ["visitors.list"],
          } as unknown as StaffContext
        }
      />,
    );

    expect(
      screen.getByRole("link", { name: "Access overview" }),
    ).toHaveAttribute("href", "#staff-access");
    expect(
      screen.queryByRole("link", { name: "Checkpoint operations" }),
    ).not.toBeInTheDocument();
  });
});
