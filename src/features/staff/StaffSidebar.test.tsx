import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { StaffContext } from "./api";
import { StaffSidebar } from "./StaffSidebar";

const m = vi.hoisted(() => ({ pathname: "/staff/site-1" }));

vi.mock("next/navigation", () => ({
  usePathname: () => m.pathname,
}));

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
  beforeEach(() => {
    m.pathname = "/staff/site-1";
  });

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
    expect(
      screen.getByRole("link", { name: "Overview" }),
    ).toHaveAttribute("href", "/staff/site-1#staff-overview");
    expect(
      screen.getByRole("link", { name: "Assigned work" }),
    ).toHaveAttribute("href", "/staff/site-1#staff-work");
    expect(
      screen.getByRole("link", { name: "Checkpoint console" }),
    ).toHaveAttribute("href", "/staff/site-1#staff-checkpoint");
    expect(
      screen.getByRole("link", { name: "Movement log" }),
    ).toHaveAttribute("href", "/staff/site-1#movement-log");
    expect(
      screen.getByRole("link", { name: "Settings" }),
    ).toHaveAttribute("href", "/staff/site-1/settings");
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
    ).toHaveAttribute("href", "/staff/site-1#staff-access");
    expect(
      screen.queryByRole("link", { name: "Checkpoint console" }),
    ).not.toBeInTheDocument();
  });

  it("marks Settings as the current page on the settings route", () => {
    m.pathname = "/staff/site-1/settings";
    render(<StaffSidebar context={baseContext} />);
    expect(
      screen.getByRole("link", { name: "Settings" }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("link", { name: "Overview" }),
    ).not.toHaveAttribute("aria-current");
  });
});
