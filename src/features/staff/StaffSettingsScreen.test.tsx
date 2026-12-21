import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { StaffSettingsScreen } from "./StaffSettingsScreen";

const mocks = vi.hoisted(() => ({
  context: vi.fn(),
  badges: vi.fn(),
}));

vi.mock("@/store/app-store", () => ({
  useAppStore: (selector: (state: unknown) => unknown) =>
    selector({
      selectedSite: { id: "site-1", name: "Harbour Heights" },
      setSelectedSite: vi.fn(),
    }),
}));

vi.mock("./queries", () => ({
  useStaffContext: () => mocks.context(),
  useStaffBadges: () => mocks.badges(),
}));

const context = {
  data: {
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
    effective_permissions: ["checkpoint_events.record"],
    maintenance_categories: ["electrical"],
    sections: ["checkpoints"],
    movement_log_scope: "assigned_gate",
  },
  isPending: false,
  isError: false,
  error: null,
};

const activeBadge = {
  id: "badge-1",
  credential_type: "badge_qr",
  label: "Main gate badge",
  status: "active",
  issued_at: "2026-12-01T08:00:00Z",
  expires_at: "2027-03-01T00:00:00Z",
  suspended_at: null,
  revoked_at: null,
  last_used_at: "2026-12-20T08:15:00Z",
};

describe("StaffSettingsScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.context.mockReturnValue(context);
    mocks.badges.mockReturnValue({
      data: { credentials: [activeBadge] },
      isPending: false,
      isError: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it("shows the employee profile and active checkpoint badge", () => {
    render(<StaffSettingsScreen siteId="site-1" />);

    expect(screen.getByRole("heading", { name: "Settings" })).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Checkpoint badge" }),
    ).toBeVisible();
    expect(screen.getByText("Main gate badge")).toBeVisible();
    expect(screen.getByText("Badge QR")).toBeVisible();
    expect(screen.getAllByText("Gate Guard").length).toBeGreaterThan(0);
    expect(screen.getByText("SEC-001")).toBeVisible();
    expect(screen.getByText("Security officer")).toBeVisible();
    expect(screen.getByText("Electrical")).toBeVisible();
  });

  it("shows an empty badge state when no badge has been issued", () => {
    mocks.badges.mockReturnValue({
      data: { credentials: [] },
      isPending: false,
      isError: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    });

    render(<StaffSettingsScreen siteId="site-1" />);
    expect(screen.getByText("No badge issued")).toBeVisible();
    expect(
      screen.getByText("Ask a Site administrator to issue your employee badge."),
    ).toBeVisible();
  });

  it("retries a failed badge load", async () => {
    const refetch = vi.fn();
    mocks.badges.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      isFetching: false,
      error: new Error("Badge service unavailable"),
      refetch,
    });

    render(<StaffSettingsScreen siteId="site-1" />);
    const alert = screen.getByRole("alert");
    expect(within(alert).getByText("Could not load badge")).toBeVisible();
    fireEvent.click(within(alert).getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1));
  });

  it("shows a warning when only an inactive badge exists", () => {
    mocks.badges.mockReturnValue({
      data: {
        credentials: [{ ...activeBadge, status: "suspended" }],
      },
      isPending: false,
      isError: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    });

    render(<StaffSettingsScreen siteId="site-1" />);
    expect(screen.getByText("No active badge")).toBeVisible();
    expect(screen.getByText("Badge history")).toBeVisible();
  });
});
