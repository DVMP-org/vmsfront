import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EmployeeDetailScreen } from "./EmployeeDetailScreen";

const mocks = vi.hoisted(() => ({
  overview: vi.fn(),
  events: vi.fn(),
  resend: vi.fn(),
  allowed: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

vi.mock("@/store/app-store", () => ({
  useAppStore: (selector: (state: unknown) => unknown) =>
    selector({ selectedSite: { id: "site-1", name: "Harbour Heights" } }),
}));

vi.mock("@/features/context/use-site-access", () => ({
  useSiteAccess: () => ({
    isAdministrator: true,
    allowed: (permission: string) => mocks.allowed(permission),
    siteTimezone: "Africa/Lagos",
  }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("../queries", () => ({
  useSiteEmployeeOverview: () => mocks.overview(),
  useSiteEmployeeEvents: (...args: unknown[]) => mocks.events(...args),
  useResendSiteEmployeeOnboarding: () => ({
    mutate: mocks.resend,
    isPending: false,
    isError: false,
    error: null,
  }),
  useUpdateSiteEmployee: () => ({
    mutate: vi.fn(),
    isPending: false,
    isError: false,
    error: null,
  }),
  useReplaceSiteEmployeeRoles: () => ({
    mutate: vi.fn(),
    isPending: false,
    isError: false,
    error: null,
  }),
  useEmployeeRoles: () => ({ data: [], isPending: false, isError: false }),
  useEmployeeBadges: () => ({
    data: [],
    isPending: false,
    isFetching: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  useIssueEmployeeBadge: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateEmployeeBadge: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

const employee = {
  id: "employee-1",
  organization_id: "org-1",
  site_id: "site-1",
  employee_number: "SEC-001",
  status: "active",
  started_at: "2026-01-01T00:00:00Z",
  ended_at: null,
  roles: [
    {
      id: "role-security",
      name: "Security officer",
      code: "security_officer",
      audience: "employee",
      domain: "security",
      maintenance_categories: [],
      permissions: ["checkpoint_events.record"],
    },
  ],
  effective_permissions: ["checkpoint_events.record", "maintenance_work.list"],
  maintenance_categories: ["electrical"],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-02T00:00:00Z",
  user: {
    id: "user-2",
    first_name: "Gate",
    last_name: "Guard",
    name: "Gate Guard",
    email: "guard@example.test",
    phone: "+15555550101",
    is_active: true,
  },
};

function overviewResult() {
  return {
    data: {
      employee,
      events: [],
      credentials: [
        {
          id: "badge-1",
          site_employee_id: "employee-1",
          credential_type: "badge_qr",
          label: "Main gate badge",
          status: "active",
          issued_at: "2026-01-03T00:00:00Z",
          expires_at: "2026-12-31T00:00:00Z",
          last_used_at: "2026-01-04T00:00:00Z",
        },
      ],
      checkpoint_assignments: [
        {
          id: "assignment-1",
          gate_id: "gate-1",
          gate_name: "North gate",
          assigned_at: "2026-01-03T00:00:00Z",
        },
      ],
      maintenance: { assigned_open: 2, in_progress: 1, overdue: 1 },
    },
    isPending: false,
    isFetching: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  };
}

function eventsResult(page = 1) {
  return {
    data: {
      items: [
        {
          id: `event-${page}`,
          site_employee_id: "employee-1",
          event_type: page === 1 ? "created" : "status_changed",
          actor_name: "Site Admin",
          source: "manual",
          reason: page === 1 ? null : "Missed two shifts",
          data: {},
          occurred_at: "2026-01-02T00:00:00Z",
        },
      ],
      total: 20,
      page,
      page_size: 10,
      total_pages: 2,
    },
    isPending: false,
    isFetching: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  };
}

describe("EmployeeDetailScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState(null, "", "/admin/employees/employee-1");
    mocks.allowed.mockReturnValue(true);
    mocks.overview.mockReturnValue(overviewResult());
    mocks.events.mockImplementation((_siteId, _employeeId, params) =>
      eventsResult(params?.page ?? 1),
    );
  });

  it("renders the employee action hub with profile, assignments and activity", () => {
    render(<EmployeeDetailScreen employeeId="employee-1" />);

    expect(
      screen.getByRole("heading", { name: "Gate Guard" }),
    ).toBeVisible();
    expect(screen.getByText("Profile and lifecycle")).toBeVisible();
    expect(screen.getAllByText("Security officer").length).toBeGreaterThan(0);
    expect(screen.getByText("Effective permissions")).toBeVisible();
    expect(screen.getByText("Badge summary")).toBeVisible();
    expect(screen.getByText("Main gate badge")).toBeVisible();
    expect(screen.getByText("Checkpoint assignments")).toBeVisible();
    expect(screen.getByText("North gate")).toBeVisible();
    expect(screen.getAllByText("Maintenance work").length).toBeGreaterThan(0);
    expect(screen.getByText("Needs attention")).toBeVisible();
    expect(screen.getByText("Activity timeline")).toBeVisible();
    expect(screen.getByText("Created")).toBeVisible();
    expect(screen.getByText("Site Admin · Manual")).toBeVisible();
  });

  it("paginates the employee activity timeline", async () => {
    render(<EmployeeDetailScreen employeeId="employee-1" />);
    fireEvent.click(
      screen.getByRole("button", { name: "Next activity page" }),
    );
    await waitFor(() =>
      expect(mocks.events).toHaveBeenLastCalledWith(
        "site-1",
        "employee-1",
        { page: 2, page_size: 10 },
        true,
      ),
    );
    expect(await screen.findByText("Status changed")).toBeVisible();
  });

  it("resends employee onboarding from the detail hub", async () => {
    render(<EmployeeDetailScreen employeeId="employee-1" />);
    fireEvent.click(
      screen.getByRole("button", { name: /Resend onboarding/ }),
    );
    await waitFor(() => expect(mocks.resend).toHaveBeenCalledWith("employee-1"));
  });

  it("explains when the viewer cannot open the employee record", () => {
    mocks.allowed.mockReturnValue(false);
    render(<EmployeeDetailScreen employeeId="employee-1" />);
    expect(
      screen.getByText(
        /Viewing a Site employee requires the employees.show Site permission/,
      ),
    ).toBeVisible();
    expect(mocks.overview).toHaveBeenCalled();
  });

  it("offers Edit employee when the viewer can update the employee", () => {
    render(<EmployeeDetailScreen employeeId="employee-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Edit employee" }));
    expect(
      screen.getByRole("dialog", { name: "Edit Site employee" }),
    ).toBeVisible();
  });
});
