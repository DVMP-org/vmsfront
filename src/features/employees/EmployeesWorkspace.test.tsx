import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EmployeesWorkspace } from "./EmployeesWorkspace";

const mocks = vi.hoisted(() => ({
  add: vi.fn(),
  update: vi.fn(),
  replaceRoles: vi.fn(),
  employees: vi.fn(),
  workforce: vi.fn(),
  roles: vi.fn(),
  startImport: vi.fn(),
  importRun: vi.fn(),
  addMutation: {} as Record<string, unknown>,
  updateMutation: {} as Record<string, unknown>,
  rolesMutation: {} as Record<string, unknown>,
  importMutation: {} as Record<string, unknown>,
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
    allowed: () => true,
  }),
}));

vi.mock("./queries", () => ({
  useSiteEmployees: (...args: unknown[]) => mocks.employees(...args),
  useWorkforceOverview: () => mocks.workforce(),
  useEmployeeRoles: () => mocks.roles(),
  useAddSiteEmployee: () => mocks.addMutation,
  useUpdateSiteEmployee: () => mocks.updateMutation,
  useReplaceSiteEmployeeRoles: () => mocks.rolesMutation,
  useStartSiteEmployeeImport: () => mocks.importMutation,
  useSiteEmployeeImport: (
    _siteId: string | undefined,
    importId: string | null,
  ) => mocks.importRun(importId),
  useSiteEmployeeImports: () => ({
    data: { items: [], total: 0, page: 1, page_size: 5, total_pages: 0 },
    isPending: false,
    isFetching: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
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
    window.history.replaceState(null, "", "/admin/employees");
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
    mocks.importMutation = {
      mutate: mocks.startImport,
      reset: vi.fn(),
      isPending: false,
      isError: false,
      error: null,
    };
    mocks.importRun.mockImplementation((importId: string | null) =>
      importId
        ? {
            data: {
              id: importId,
              site_id: "site-1",
              job_id: "job-1",
              file_name: "employees.csv",
              requested_by_user_id: "admin-1",
              status: "completed",
              total_rows: 2,
              successful_rows: 1,
              failed_rows: 1,
              results: [
                {
                  row: 1,
                  name: "Ada Spark",
                  email: "ada@example.test",
                  success: true,
                  employee_id: "employee-2",
                },
                {
                  row: 2,
                  name: "Bad Role",
                  email: "bad@example.test",
                  success: false,
                  error: "Unknown employee role: nope",
                },
              ],
              error_code: null,
              created_at: "2026-01-01T00:00:00Z",
              updated_at: "2026-01-01T00:00:00Z",
              completed_at: "2026-01-01T00:00:05Z",
            },
            isError: false,
            error: null,
          }
        : { data: undefined, isError: false, error: null },
    );
    mocks.workforce.mockReturnValue({
      data: {
        total_employees: 3,
        active_employees: 1,
        suspended_employees: 1,
        ended_employees: 1,
        employees_without_roles: 1,
        active_badges: 2,
        expired_badges: 1,
        expiring_badges: 1,
        assigned_open_work: 4,
        inactive_with_assignments: 1,
        alerts: [
          {
            kind: "expired_badges",
            label: "Expired badges",
            detail: "One active badge has expired and needs review.",
            count: 1,
            severity: "critical",
          },
          {
            kind: "expiring_badges",
            label: "Badges expiring soon",
            detail: "One badge expires within 30 days.",
            count: 1,
            severity: "warning",
          },
        ],
      },
      isPending: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
    mocks.employees.mockReturnValue({
      data: {
        site: { id: "site-1", name: "Harbour Heights" },
        total: 1,
        page: 1,
        page_size: 10,
        total_pages: 1,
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

  it("renders the Site employee register with roles and workforce overview", () => {
    mount();
    expect(screen.getByText("Site employees")).toBeVisible();
    expect(screen.getByText("Workforce overview")).toBeVisible();
    expect(screen.getAllByText("Gate Guard").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/SEC-001/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Security officer").length).toBeGreaterThan(0);
    expect(screen.getByText("Badges expiring soon · 1")).toBeVisible();
    expect(screen.getByText("Open assigned work")).toBeVisible();
    expect(screen.getByText("Active employees")).toBeVisible();
    expect(screen.getByText("More workforce counts")).toBeVisible();
    expect(screen.getByText("Total employees")).not.toBeVisible();
    expect(
      screen.getByRole("link", { name: /Employee roles/ }),
    ).toHaveAttribute(
      "href",
      "/admin/site/configuration?tab=roles&site_id=site-1",
    );
  });

  it("filters the register by status from the workforce overview", async () => {
    mount();
    fireEvent.click(screen.getByText("More workforce counts"));
    fireEvent.click(
      screen.getByRole("button", {
        name: /Filter register by suspended employees/i,
      }),
    );
    await waitFor(() =>
      expect(mocks.employees).toHaveBeenLastCalledWith(
        "site-1",
        expect.objectContaining({ page: 1, status: "suspended" }),
        true,
      ),
    );
  });

  it("links to the employee detail hub while keeping register state", () => {
    window.history.replaceState(
      null,
      "",
      "/admin/employees?site_id=site-1&list.site-employees.v=1&list.site-employees.q=guard",
    );
    mount();
    const viewLink = screen
      .getAllByRole("link", { name: "View" })
      .find((link) => link.getAttribute("href")?.includes("employee-1"));
    expect(viewLink).toBeTruthy();
    const href = viewLink?.getAttribute("href") ?? "";
    expect(href).toContain("/admin/employees/employee-1");
    expect(href).toContain("list.site-employees.q=guard");
    expect(href).toContain("site_id=site-1");
  });

  it("requires a reason when suspending an employee", async () => {
    mount();
    fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    const drawer = screen.getByRole("dialog", { name: "Edit employee" });
    expect(
      within(drawer).getByRole("button", { name: "Save changes" }),
    ).toBeDisabled();
    fireEvent.change(within(drawer).getByLabelText("Status"), {
      target: { value: "suspended" },
    });
    expect(screen.getByLabelText(/^Reason/)).toBeVisible();
    fireEvent.click(
      within(drawer).getByRole("button", { name: "Save changes" }),
    );
    expect(
      await screen.findByText("Add a reason for suspending this employee."),
    ).toBeVisible();
    expect(mocks.update).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/^Reason/), {
      target: { value: "Missed two shifts" },
    });
    fireEvent.click(
      within(drawer).getByRole("button", { name: "Save changes" }),
    );
    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith(
        {
          employeeId: "employee-1",
          body: {
            employee_number: "SEC-001",
            status: "suspended",
            reason: "Missed two shifts",
          },
        },
        expect.anything(),
      ),
    );
  });

  it("opens the Site employee badge manager from the register", () => {
    mount();
    fireEvent.click(screen.getAllByRole("button", { name: "Badges" })[0]);
    expect(
      screen.getByRole("dialog", { name: /Employee badge/i }),
    ).toBeVisible();
  });

  it("saves employee role changes only after a role is edited", async () => {
    mount();
    fireEvent.click(screen.getAllByRole("button", { name: "Roles" })[0]);
    const drawer = screen.getByRole("dialog", { name: "Employee roles" });
    expect(
      within(drawer).getByRole("button", { name: "Save roles" }),
    ).toBeDisabled();
    fireEvent.click(within(drawer).getByRole("checkbox", { name: "Cleaner" }));
    fireEvent.click(within(drawer).getByRole("button", { name: "Save roles" }));
    await waitFor(() =>
      expect(mocks.replaceRoles).toHaveBeenCalledWith(
        {
          employeeId: "employee-1",
          roleIds: ["role-security", "role-cleaner"],
        },
        expect.anything(),
      ),
    );
  });

  it("adds an employee with the chosen role", async () => {
    mount();
    fireEvent.click(screen.getAllByRole("button", { name: "Add employee" })[0]);
    const drawer = screen.getByRole("dialog", { name: "Add employee" });
    expect(
      within(drawer).getByRole("button", { name: "Add employee" }),
    ).toBeDisabled();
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

  it("starts an employee CSV import and shows the import result", async () => {
    mocks.startImport.mockImplementation(
      (
        _file: File,
        options?: { onSuccess?: (queued: { id: string }) => void },
      ) => {
        options?.onSuccess?.({ id: "import-1" });
      },
    );
    mount();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Import employees" })[0],
    );
    expect(
      screen.getByRole("dialog", { name: /Import employees/i }),
    ).toBeVisible();
    const input = screen.getByLabelText(/Employee CSV file/i);
    const file = new File(
      ["name,email\nAda Spark,ada@example.test\n"],
      "employees.csv",
      { type: "text/csv" },
    );
    fireEvent.change(input, { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Start import" }));
    await waitFor(() => expect(mocks.startImport).toHaveBeenCalled());
    expect(mocks.startImport.mock.calls[0][0]).toBe(file);
    expect(await screen.findByText(/1 imported, 1 failed/i)).toBeVisible();
    expect(screen.getByText(/Unknown employee role: nope/i)).toBeVisible();
  });
});
