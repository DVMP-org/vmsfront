import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EmployeesWorkspace } from "./EmployeesWorkspace";

const mocks = vi.hoisted(() => ({
  add: vi.fn(),
  update: vi.fn(),
  replaceRoles: vi.fn(),
  employees: vi.fn(),
  roles: vi.fn(),
  addMutation: {} as Record<string, unknown>,
  updateMutation: {} as Record<string, unknown>,
  rolesMutation: {} as Record<string, unknown>,
}));

vi.mock("@/store/app-store", () => ({
  useAppStore: (selector: (state: unknown) => unknown) =>
    selector({ selectedSite: { id: "site-1", name: "Harbour Heights" } }),
}));

vi.mock("@/features/context/use-site-access", () => ({
  useSiteAccess: () => ({
    isAdministrator: true,
    allowed: () => true,
  }),
}));

vi.mock("./queries", () => ({
  useSiteEmployees: () => mocks.employees(),
  useEmployeeRoles: () => mocks.roles(),
  useAddSiteEmployee: () => mocks.addMutation,
  useUpdateSiteEmployee: () => mocks.updateMutation,
  useReplaceSiteEmployeeRoles: () => mocks.rolesMutation,
    useEmployeeBadges: () => ({
        data: [],
        isPending: false,
        isFetching: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
    }),
    useIssueEmployeeBadge: () => ({
        mutateAsync: vi.fn(),
        isPending: false,
    }),
    useUpdateEmployeeBadge: () => ({
        mutateAsync: vi.fn(),
        isPending: false,
    }),
}));

function mount() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <EmployeesWorkspace />
    </QueryClientProvider>,
  );
}

describe("EmployeesWorkspace", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.addMutation = {
      mutate: mocks.add,
      reset: vi.fn(),
      isPending: false,
      isError: false,
      error: null,
    };
    mocks.updateMutation = {
      mutate: mocks.update,
      reset: vi.fn(),
      isPending: false,
      isError: false,
      error: null,
    };
    mocks.rolesMutation = {
      mutate: mocks.replaceRoles,
      reset: vi.fn(),
      isPending: false,
      isError: false,
      error: null,
    };
    mocks.employees.mockReturnValue({
      data: {
        site: { id: "site-1", name: "Harbour Heights" },
        employees: [
          {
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
            effective_permissions: ["checkpoint_events.record"],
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
          },
        ],
      },
      isPending: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
    mocks.roles.mockReturnValue({
      data: [
        {
          id: "role-security",
          name: "Security officer",
          code: "security_officer",
          description: "Gate and patrol coverage",
          permissions_parsed: ["checkpoint_events.record"],
          maintenance_categories: [],
        },
        {
          id: "role-cleaner",
          name: "Cleaner",
          code: "cleaner",
          description: "Cleaning duties",
          permissions_parsed: ["maintenance_work.list"],
          maintenance_categories: ["cleaning"],
        },
      ],
    });
  });

  it("renders the Site employee register with roles", () => {
    mount();
    expect(screen.getByText("Site employees")).toBeVisible();
    expect(screen.getAllByText("Gate Guard").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/SEC-001/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Security officer").length).toBeGreaterThan(0);
  });

    it("opens the Site employee badge manager from the register", () => {
        mount();
        fireEvent.click(screen.getAllByRole("button", { name: "Badges" })[0]);
        expect(screen.getByRole("dialog", { name: /Checkpoint badge/i })).toBeVisible();
    });

  it("adds an employee with the chosen role", async () => {
    mount();
    fireEvent.click(screen.getAllByRole("button", { name: "Add employee" })[0]);
    fireEvent.change(screen.getByLabelText(/^Full name/), {
      target: { value: "Night Cleaner" },
    });
    fireEvent.change(screen.getByLabelText(/^Email/), {
      target: { value: "cleaner@example.test" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Cleaner" }));
    fireEvent.click(
      screen.getAllByRole("button", { name: "Add employee" }).at(-1)!,
    );
    await waitFor(() =>
      expect(mocks.add).toHaveBeenCalledWith(
        expect.objectContaining({
          display_name: "Night Cleaner",
          email: "cleaner@example.test",
          role_ids: ["role-cleaner"],
        }),
        expect.anything(),
      ),
    );
  });
});
