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
});
