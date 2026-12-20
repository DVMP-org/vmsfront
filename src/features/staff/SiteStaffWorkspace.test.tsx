import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SiteStaffWorkspace } from "./SiteStaffWorkspace";

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  context: vi.fn(),
  maintenance: vi.fn(),
  updateMutation: {} as Record<string, unknown>,
}));

vi.mock("@/store/app-store", () => ({
  useAppStore: (selector: (state: unknown) => unknown) =>
    selector({
      selectedSite: { id: "site-1", name: "Harbour Heights" },
      setSelectedSite: vi.fn(),
    }),
}));

vi.mock("@/features/checkpoints/CheckpointPages", () => ({
  CheckpointConsole: ({ staffMode }: { staffMode?: boolean }) => (
    <div data-testid="checkpoint-console" data-staff={String(staffMode)} />
  ),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("./queries", () => ({
  useStaffContext: () => mocks.context(),
  useStaffMaintenance: () => mocks.maintenance(),
  useUpdateStaffMaintenance: () => mocks.updateMutation,
}));

describe("SiteStaffWorkspace", () => {
  beforeEach(() => {
    vi.resetAllMocks();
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
          is_active: true,
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z",
        },
        employee_id: "employee-1",
        employee_number: "SEC-001",
        status: "active",
        roles: [{ id: "role-1", name: "Security officer" }],
        effective_permissions: [
          "checkpoint_events.record",
          "maintenance_work.list",
          "maintenance_work.update",
        ],
        maintenance_categories: ["electrical"],
        sections: ["maintenance", "checkpoints"],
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
            due_at: null,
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
      },
      isPending: false,
      isError: false,
      error: null,
    });
  });

  it("renders assigned work and the staff checkpoint console", () => {
    render(<SiteStaffWorkspace siteId="site-1" />);
    expect(screen.getByText("Harbour Heights")).toBeVisible();
    expect(screen.getByText("Corridor light failure")).toBeVisible();
    expect(screen.getByText(/Work categories: electrical/)).toBeVisible();
    expect(screen.getByTestId("checkpoint-console")).toHaveAttribute(
      "data-staff",
      "true",
    );
  });

  it("starts assigned work through the staff maintenance endpoint", async () => {
    render(<SiteStaffWorkspace siteId="site-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Start work" }));
    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith({
        requestId: "request-1",
        body: { status: "in_progress" },
      }),
    );
  });
});
