import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/lib/api-client";
import { employeesApi } from "./api";

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

describe("employees API", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists the Site employee register", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { employees: [] } });
    await employeesApi.list("site-1");
    expect(apiClient.get).toHaveBeenCalledWith(
      "/admin/sites/site-1/employees",
    );
  });

  it("creates an employee with employee roles", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { id: "employee-1" } });
    await employeesApi.add("site-1", {
      email: "guard@example.test",
      display_name: "Gate Guard",
      role_ids: ["role-security"],
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      "/admin/sites/site-1/employees",
      {
        email: "guard@example.test",
        display_name: "Gate Guard",
        role_ids: ["role-security"],
      },
    );
  });

  it("updates status and replaces employee roles", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ data: { id: "employee-1" } });
    await employeesApi.update("site-1", "employee-1", {
      status: "suspended",
      employee_number: "SEC-002",
    });
    await employeesApi.replaceRoles("site-1", "employee-1", ["role-cleaner"]);
    expect(apiClient.patch).toHaveBeenCalledWith(
      "/admin/sites/site-1/employees/employee-1",
      { status: "suspended", employee_number: "SEC-002" },
    );
    expect(apiClient.patch).toHaveBeenCalledWith(
      "/admin/sites/site-1/employees/employee-1/roles",
      { role_ids: ["role-cleaner"] },
    );
  });

  it("loads employee-audience roles only", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { items: [] } });
    await employeesApi.roles();
    expect(apiClient.get).toHaveBeenCalledWith("/admin/site-roles", {
      params: { page: 1, page_size: 100, audience: "employee" },
    });
  });

  it("uploads an employee import as multipart CSV and reads its status", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { id: "import-1", status: "queued" },
    });
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { id: "import-1", status: "completed" },
    });
    const file = new File(["name,email\nAda,ada@example.test\n"], "employees.csv", {
      type: "text/csv",
    });

    await employeesApi.startImport("site-1", file);
    expect(apiClient.post).toHaveBeenCalledWith(
      "/admin/sites/site-1/employees/imports",
      expect.any(FormData),
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    const form = vi.mocked(apiClient.post).mock.calls[0][1] as FormData;
    expect(form.get("file")).toBe(file);

    await employeesApi.getImport("site-1", "import-1");
    expect(apiClient.get).toHaveBeenCalledWith(
      "/admin/sites/site-1/employees/imports/import-1",
    );
  });

    it("lists, issues and updates Site employee badges", async () => {
        vi.mocked(apiClient.get).mockResolvedValue({
            data: { credentials: [{ id: "badge-1", status: "active" }] },
        });
        vi.mocked(apiClient.post)
            .mockResolvedValueOnce({
                data: { id: "badge-1", credential: "EMP-AAAA-BBBB-CCCCCC" },
            })
            .mockResolvedValueOnce({ data: { id: "badge-1", status: "suspended" } });

        await employeesApi.badges("site-1", "employee-1");
        expect(apiClient.get).toHaveBeenCalledWith(
            "/admin/sites/site-1/employees/employee-1/credentials",
        );

        await employeesApi.issueBadge("site-1", "employee-1", {
            credential_type: "badge_qr",
            label: "Main badge",
        });
        expect(apiClient.post).toHaveBeenCalledWith(
            "/admin/sites/site-1/employees/employee-1/credentials",
            { credential_type: "badge_qr", label: "Main badge" },
        );

        await employeesApi.updateBadge(
            "site-1",
            "employee-1",
            "badge-1",
            "suspend",
        );
        expect(apiClient.post).toHaveBeenCalledWith(
            "/admin/sites/site-1/employees/employee-1/credentials/badge-1/lifecycle",
            { action: "suspend" },
        );
    });
});
