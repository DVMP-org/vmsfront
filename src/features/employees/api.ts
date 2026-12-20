import { apiClient } from "@/lib/api-client";
import type { AdminRole, ApiResponse, PaginatedResponse, User } from "@/types";
import type { Site } from "@/features/sites/api";

export type SiteEmployeeStatus = "active" | "suspended" | "ended";

export interface SiteEmployeeRole {
  id: string;
  name: string;
  code: string;
  audience: "employee";
  domain: string | null;
  maintenance_categories: string[];
  permissions: string[];
}

export interface SiteEmployee {
  id: string;
  organization_id: string;
  site_id: string;
  user: User;
  employee_number: string | null;
  status: SiteEmployeeStatus;
  started_at: string;
  ended_at: string | null;
  roles: SiteEmployeeRole[];
  effective_permissions: string[];
  maintenance_categories: string[];
  created_at: string;
  updated_at: string;
}

export interface SiteEmployees {
  site: Site;
  employees: SiteEmployee[];
}

export interface SiteEmployeeInput {
  display_name?: string;
  email: string;
  phone?: string;
  employee_number?: string;
  status?: SiteEmployeeStatus;
  role_ids?: string[];
}

export interface SiteEmployeeUpdateInput {
  employee_number?: string | null;
  status?: SiteEmployeeStatus;
  started_at?: string | null;
  ended_at?: string | null;
}

export type EmployeeBadgeType = "badge_qr" | "permanent_code";

/**
 * An employee badge belongs only to the Site employee who owns it. The secret
 * is returned once when it is issued or replaced.
 */
export interface EmployeeBadge {
    id: string;
    site_employee_id: string;
    credential_type: EmployeeBadgeType;
    label?: string | null;
    status: string;
    issued_at: string;
    expires_at?: string | null;
    suspended_at?: string | null;
    revoked_at?: string | null;
    last_used_at?: string | null;
    credential?: string;
    warning?: string;
}

export interface EmployeeBadgeIssueInput {
    credential_type: EmployeeBadgeType;
    label?: string;
    expires_at?: string;
}

export const employeesApi = {
  list: async (siteId: string) =>
    (
      await apiClient.get<ApiResponse<SiteEmployees>>(
        `/admin/sites/${siteId}/employees`,
      )
    ).data,
  add: async (siteId: string, body: SiteEmployeeInput) =>
    (
      await apiClient.post<ApiResponse<SiteEmployee>>(
        `/admin/sites/${siteId}/employees`,
        body,
      )
    ).data,
  update: async (
    siteId: string,
    employeeId: string,
    body: SiteEmployeeUpdateInput,
  ) =>
    (
      await apiClient.patch<ApiResponse<SiteEmployee>>(
        `/admin/sites/${siteId}/employees/${employeeId}`,
        body,
      )
    ).data,
  replaceRoles: async (
    siteId: string,
    employeeId: string,
    roleIds: string[],
  ) =>
    (
      await apiClient.patch<
        ApiResponse<{
          employee_id: string;
          roles: SiteEmployeeRole[];
          effective_permissions: string[];
          maintenance_categories: string[];
        }>
      >(`/admin/sites/${siteId}/employees/${employeeId}/roles`, {
        role_ids: roleIds,
      })
    ).data,
  roles: async () =>
    (
      await apiClient.get<ApiResponse<PaginatedResponse<AdminRole>>>(
        "/admin/site-roles",
        { params: { page: 1, page_size: 100, audience: "employee" } },
      )
    ).data,
    badges: async (siteId: string, employeeId: string) =>
        (
            await apiClient.get<ApiResponse<{ credentials: EmployeeBadge[] }>>(
                `/admin/sites/${siteId}/employees/${employeeId}/credentials`,
            )
        ).data.credentials,
    issueBadge: async (
        siteId: string,
        employeeId: string,
        body: EmployeeBadgeIssueInput,
    ) =>
        (
            await apiClient.post<ApiResponse<EmployeeBadge>>(
                `/admin/sites/${siteId}/employees/${employeeId}/credentials`,
                body,
            )
        ).data,
    updateBadge: async (
        siteId: string,
        employeeId: string,
        credentialId: string,
        action: "suspend" | "revoke" | "replace",
    ) =>
        (
            await apiClient.post<ApiResponse<EmployeeBadge>>(
                `/admin/sites/${siteId}/employees/${employeeId}/credentials/${credentialId}/lifecycle`,
                { action },
            )
        ).data,
};
