import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { formatDateTime } from "@/lib/datetime";

import { SiteStaffWorkspace } from "./SiteStaffWorkspace";

function setStaffHash(hash: string) {
  window.history.replaceState(null, "", `/staff/site-1${hash}`);
  fireEvent(window, new HashChangeEvent("hashchange"));
}

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  context: vi.fn(),
  maintenance: vi.fn(),
  movementLog: vi.fn(),
  updateMutation: {} as Record<string, unknown>,
}));

vi.mock("@/store/app-store", () => ({
  useAppStore: (selector: (state: unknown) => unknown) =>
    selector({
      selectedSite: { id: "site-1", name: "Harbour Heights" },
      setSelectedSite: vi.fn(),
    }),
}));

vi.mock("@/features/checkpoints/CheckpointConsolePage", () => ({
  CheckpointConsole: ({ staffMode }: { staffMode?: boolean }) => (
    <div data-testid="checkpoint-console" data-staff={String(staffMode)} />
  ),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("./queries", () => ({
  useStaffContext: () => mocks.context(),
  useStaffMaintenance: (...args: unknown[]) => mocks.maintenance(...args),
  useStaffMovementLog: () => mocks.movementLog(),
  useUpdateStaffMaintenance: () => mocks.updateMutation,
}));

describe("SiteStaffWorkspace", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    window.history.replaceState(null, "", "/staff/site-1");
    mocks.updateMutation = {
      mutate: mocks.update,
      reset: vi.fn(),
      isPending: false,
      isError: false,
      error: null,
    };
    mocks.context.mockReturnValue({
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
        effective_permissions: [
          "checkpoint_events.record",
          "maintenance_work.list",
          "maintenance_work.update",
        ],
        maintenance_categories: ["electrical"],
        sections: ["maintenance", "checkpoints"],
        movement_log_scope: "assigned_gate",
      },
      isPending: false,
      isError: false,
      error: null,
    });
    mocks.movementLog.mockReturnValue({
      data: {
        items: [
          {
            id: "passage-1",
            gate_id: "gate-1",
            gate_name: "North gate",
            direction: "entry",
            outcome: "allowed",
            reason_code: "allowed",
            person_name: "Ada Visitor",
            occurred_at: "2026-01-01T10:00:00Z",
          },
        ],
        total: 1,
        page: 1,
        page_size: 20,
        total_pages: 1,
      },
      isPending: false,
      isError: false,
      error: null,
    });
    mocks.maintenance.mockReturnValue({
      data: {
        items: [
          {
            id: "request-1",
            site_id: "site-1",
            place: { id: "place-1", name: "Block A" },
            domain: "residential",
            request_type: "request",
            category: "electrical",
            title: "Corridor light failure",
            description: "The second-floor corridor light is out.",
            priority: "high",
            status: "assigned",
            assigned_to_employee: {
              id: "employee-1",
              user_id: "user-2",
              display_name: "Gate Guard",
              email: "guard@example.test",
            },
            reported_by: null,
            contractor: null,
            approval_status: "not_required",
            scheduled_for: null,
            due_at: "2026-01-02T09:00:00Z",
            resolved_at: null,
            closed_at: null,
            resolution_notes: null,
            cost_estimate: null,
            actual_cost: null,
            currency: "NGN",
            requires_access_authorization: false,
            affects_room_availability: false,
            expense_allocation_required: false,
            created_at: "2026-01-01T09:00:00Z",
            updated_at: "2026-01-01T09:00:00Z",
            attachment_count: 0,
            attachment_thumbnail: null,
            activities: [],
          },
        ],
        total: 1,
        page: 1,
        page_size: 50,
        total_pages: 1,
      },
      isPending: false,
      isError: false,
      error: null,
    });
  });

  it("opens focused staff tasks from the mixed-role overview", async () => {
    render(<SiteStaffWorkspace siteId="site-1" />);
    expect(screen.getByText("Harbour Heights")).toBeVisible();
    expect(screen.getAllByText("Gate Guard").length).toBeGreaterThan(0);

    expect(
      screen.getByRole("heading", { name: "Choose a staff task" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Assigned work" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId("checkpoint-console")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: /Assigned work/ }));
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Assigned work" }),
      ).toBeVisible(),
    );
    expect(screen.getByText("Corridor light failure")).toBeVisible();
    expect(screen.getByText(/Work categories: Electrical/)).toBeVisible();
    const expectedDue = formatDateTime("2026-01-02T09:00:00Z", "Africa/Lagos");
    expect(
      screen.getAllByText((content) => content.includes(`Due ${expectedDue}`))
        .length,
    ).toBeGreaterThan(0);
    expect(screen.queryByTestId("checkpoint-console")).not.toBeInTheDocument();

    setStaffHash("#staff-checkpoint");
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Checkpoint operations" }),
      ).toBeVisible(),
    );
    expect(screen.getByTestId("checkpoint-console")).toHaveAttribute(
      "data-staff",
      "true",
    );
    expect(
      screen.queryByRole("heading", { name: "Assigned work" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Movement log" }),
    ).not.toBeInTheDocument();

    setStaffHash("#movement-log");
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Movement log" }),
      ).toBeVisible(),
    );
    expect(screen.queryByTestId("checkpoint-console")).not.toBeInTheDocument();
    expect(screen.getByText("Assigned checkpoint only")).toBeVisible();
    expect(screen.getAllByText("Ada Visitor").length).toBeGreaterThan(0);
    const expectedMovement = formatDateTime(
      "2026-01-01T10:00:00Z",
      "Africa/Lagos",
    );
    expect(screen.getAllByText(expectedMovement).length).toBeGreaterThan(0);
  });

  it("hides maintenance actions when the employee lacks update or resolve grants", () => {
    const context = mocks.context();
    mocks.context.mockReturnValue({
      ...context,
      data: {
        ...context.data,
        effective_permissions: ["maintenance_work.list"],
        sections: ["maintenance"],
      },
    });

    render(<SiteStaffWorkspace siteId="site-1" />);
    expect(screen.getByText("Corridor light failure")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Start work" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Resolve" }),
    ).not.toBeInTheDocument();
  });

  it("shows a generic access page for a new employee role", () => {
    const context = mocks.context();
    mocks.context.mockReturnValue({
      ...context,
      data: {
        ...context.data,
        roles: [
          {
            id: "role-new",
            name: "Concierge",
            code: "concierge",
            audience: "employee",
            domain: "hospitality",
            maintenance_categories: [],
            permissions: ["visitors.list", "visit_authorizations.show"],
          },
        ],
        effective_permissions: ["visitors.list", "visit_authorizations.show"],
        maintenance_categories: [],
        sections: [],
      },
    });

    render(<SiteStaffWorkspace siteId="site-1" />);
    expect(screen.getByText("Access overview")).toBeVisible();
    expect(screen.getAllByText("Concierge").length).toBeGreaterThan(0);
    expect(screen.getByText("Visitors")).toBeVisible();
    expect(screen.getByText("Visit authorizations")).toBeVisible();
    expect(screen.queryByTestId("checkpoint-console")).not.toBeInTheDocument();
  });

  it("starts assigned work through the staff maintenance endpoint", async () => {
    setStaffHash("#staff-work");
    render(<SiteStaffWorkspace siteId="site-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Start work" }));
    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith({
        requestId: "request-1",
        body: { status: "in_progress" },
      }),
    );
  });

  it("shows successful staff maintenance feedback inline", () => {
    setStaffHash("#staff-work");
    mocks.updateMutation = {
      ...mocks.updateMutation,
      isSuccess: true,
    };

    render(<SiteStaffWorkspace siteId="site-1" />);

    expect(screen.getByText("Maintenance request updated.")).toBeVisible();
  });

  it("shows staff maintenance errors inline", () => {
    setStaffHash("#staff-work");
    mocks.updateMutation = {
      ...mocks.updateMutation,
      isError: true,
      error: new Error("The request could not be updated."),
    };

    render(<SiteStaffWorkspace siteId="site-1" />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "The request could not be updated.",
    );
  });

  it("hides Start work while the request is awaiting approval", () => {
    setStaffHash("#staff-work");
    const maintenance = mocks.maintenance();
    mocks.maintenance.mockReturnValue({
      ...maintenance,
      data: {
        ...maintenance.data,
        items: [
          {
            ...maintenance.data.items[0],
            status: "pending_approval",
            approval_status: "pending",
          },
        ],
      },
    });

    render(<SiteStaffWorkspace siteId="site-1" />);
    expect(
      screen.queryByRole("button", { name: "Start work" }),
    ).not.toBeInTheDocument();
  });

  it("pauses started work back to the assigned queue", async () => {
    setStaffHash("#staff-work");
    const maintenance = mocks.maintenance();
    mocks.maintenance.mockReturnValue({
      ...maintenance,
      data: {
        ...maintenance.data,
        items: [
          {
            ...maintenance.data.items[0],
            status: "in_progress",
          },
        ],
      },
    });

    render(<SiteStaffWorkspace siteId="site-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Pause work" }));
    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith({
        requestId: "request-1",
        body: { status: "assigned" },
      }),
    );
  });

  it("paginates through assigned work", async () => {
    setStaffHash("#staff-work");
    const maintenance = mocks.maintenance();
    mocks.maintenance.mockReturnValue({
      ...maintenance,
      data: {
        ...maintenance.data,
        total: 60,
        total_pages: 2,
      },
    });

    render(<SiteStaffWorkspace siteId="site-1" />);
    expect(mocks.maintenance).toHaveBeenCalledWith("site-1", 1);
    fireEvent.click(
      screen.getByRole("button", { name: "Next assigned work page" }),
    );
    await waitFor(() =>
      expect(mocks.maintenance).toHaveBeenLastCalledWith("site-1", 2),
    );
  });
});
