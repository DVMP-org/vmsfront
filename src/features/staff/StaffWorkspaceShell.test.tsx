import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { StaffContext } from "./api";
import { StaffWorkspaceShell } from "./StaffWorkspaceShell";

const mocks = vi.hoisted(() => ({
  context: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/staff/site-1",
}));

vi.mock("@/components/layout/Header", () => ({
  Header: ({ onMenuClick }: { onMenuClick?: () => void }) => (
    <header>
      <button type="button" onClick={onMenuClick}>
        Open staff navigation
      </button>
    </header>
  ),
}));

vi.mock("@/components/ui/Drawer", () => ({
  Drawer: ({
    isOpen,
    children,
  }: {
    isOpen: boolean;
    children: React.ReactNode;
  }) => (isOpen ? <div role="dialog">{children}</div> : null),
}));

vi.mock("./queries", () => ({
  useStaffContext: () => mocks.context(),
}));

const context = {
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
  roles: [],
  effective_permissions: ["checkpoint_events.record"],
  maintenance_categories: [],
  sections: ["checkpoints"],
  movement_log_scope: "assigned_gate",
} as unknown as StaffContext;

describe("StaffWorkspaceShell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.context.mockReturnValue({ data: context, isPending: false });
  });

  it("renders the staff sidebar beside the workspace content", () => {
    render(
      <StaffWorkspaceShell siteId="site-1">
        <p>Staff work content</p>
      </StaffWorkspaceShell>,
    );

    expect(screen.getByText("Staff work content")).toBeVisible();
    expect(
      screen.getByRole("navigation", { name: "Staff workspace navigation" }),
    ).toBeVisible();
    expect(screen.getByText("Harbour Heights")).toBeVisible();
  });

  it("opens the staff sidebar in the mobile drawer", () => {
    render(
      <StaffWorkspaceShell siteId="site-1">
        <p>Staff work content</p>
      </StaffWorkspaceShell>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Open staff navigation" }),
    );
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(
      screen.getByRole("navigation", { name: "Staff workspace navigation" }),
    ).toBeVisible();
  });
});
