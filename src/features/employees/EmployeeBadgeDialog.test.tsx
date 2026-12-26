import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EmployeeBadgeDialog } from "./EmployeeBadgeDialog";

const mocks = vi.hoisted(() => ({
  issue: vi.fn(),
  lifecycle: vi.fn(),
  badges: vi.fn(),
}));

vi.mock("@/features/context/use-site-access", () => ({
  useSiteAccess: () => ({ siteTimezone: "Africa/Lagos" }),
}));

vi.mock("@/components/ui/useConfirmAction", () => ({
  useConfirmAction: () => ({
    confirmAction: vi.fn(({ onConfirm }: { onConfirm: () => void }) =>
      onConfirm(),
    ),
    confirmationDialog: null,
  }),
}));

vi.mock("./queries", () => ({
  useEmployeeBadges: () => mocks.badges(),
  useIssueEmployeeBadge: () => ({
    mutateAsync: mocks.issue,
    isPending: false,
  }),
  useUpdateEmployeeBadge: () => ({
    mutateAsync: mocks.lifecycle,
    isPending: false,
  }),
}));

const employee = {
  id: "employee-1",
  organization_id: "org-1",
  site_id: "site-1",
  employee_number: "SEC-001",
  status: "active",
  started_at: "2026-01-01T00:00:00Z",
  ended_at: null,
  roles: [],
  effective_permissions: [],
  maintenance_categories: [],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  user: {
    id: "user-2",
    first_name: "Gate",
    last_name: "Guard",
    name: "Gate Guard",
    email: "guard@example.test",
    is_active: true,
  },
};

describe("EmployeeBadgeDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.issue.mockResolvedValue({ credential: "secret-badge-123" });
    mocks.lifecycle.mockResolvedValue({ credential: "new-secret-456" });
    mocks.badges.mockReturnValue({
      data: [
        {
          id: "badge-1",
          site_employee_id: "employee-1",
          credential_type: "badge_qr",
          label: "Main gate badge",
          status: "active",
          issued_at: "2026-01-03T00:00:00Z",
          expires_at: "2026-12-31T00:00:00Z",
          last_used_at: null,
        },
      ],
      isPending: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it("issues a badge with an optional expiry and reveals the secret once", async () => {
    render(
      <EmployeeBadgeDialog
        siteId="site-1"
        employee={employee}
        canManage
        onClose={() => undefined}
      />,
    );
    expect(screen.getByText("Main gate badge")).toBeVisible();
    expect(screen.getAllByText(/Expires/).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/^Label/), {
      target: { value: "Night shift badge" },
    });
    fireEvent.change(screen.getByLabelText(/^Expires/), {
      target: { value: "2027-01-15T09:30" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Issue badge" }));

    await waitFor(() =>
      expect(mocks.issue).toHaveBeenCalledWith({
        credential_type: "badge_qr",
        label: "Night shift badge",
        expires_at: new Date("2027-01-15T09:30").toISOString(),
      }),
    );
    expect(await screen.findByText("secret-badge-123")).toBeVisible();
    expect(screen.getByRole("button", { name: "Copy secret" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Print badge" })).toBeVisible();
  });

  it("replaces an active badge through the lifecycle controls", async () => {
    render(
      <EmployeeBadgeDialog
        siteId="site-1"
        employee={employee}
        canManage
        onClose={() => undefined}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Replace" }));
    await waitFor(() =>
      expect(mocks.lifecycle).toHaveBeenCalledWith({
        credentialId: "badge-1",
        action: "replace",
      }),
    );
    expect(await screen.findByText("new-secret-456")).toBeVisible();
  });

  it("shows a failed issuance inline in the dialog", async () => {
    mocks.issue.mockRejectedValueOnce(new Error("Badge limit reached"));
    render(
      <EmployeeBadgeDialog
        siteId="site-1"
        employee={employee}
        canManage
        onClose={() => undefined}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Issue badge" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Badge limit reached",
    );
  });

  it("prevents issuing a badge for an inactive employee", () => {
    render(
      <EmployeeBadgeDialog
        siteId="site-1"
        employee={{ ...employee, status: "suspended" }}
        canManage
        onClose={() => undefined}
      />,
    );
    expect(
      screen.getByText(/New badges can only be issued to an active employee/),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Issue badge" })).toBeDisabled();
  });
});
