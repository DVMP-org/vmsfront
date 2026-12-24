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

export interface SiteEmployeeListParams {
  page?: number;
  page_size?: number;
  search?: string;
  status?: SiteEmployeeStatus;
  role_id?: string;
}

export interface SiteEmployees {
  site: Site;
  employees: SiteEmployee[];
  total?: number;
  page?: number;
  page_size?: number;
  total_pages?: number;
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
  reason?: string;
}

export interface SiteEmployeeEvent {
  id: string;
  site_employee_id: string;
  event_type: string;
  actor_user_id?: string | null;
  actor_name?: string | null;
  source?: string | null;
  reason?: string | null;
  data?: Record<string, unknown> | null;
  occurred_at: string;
}

export interface SiteEmployeeEventListParams {
  page?: number;
  page_size?: number;
}

export interface SiteEmployeeCheckpointAssignment {
  id: string;
  gate_id: string;
  gate_name: string;
  assigned_at: string;
}

export interface SiteEmployeeMaintenanceSummary {
  assigned_open: number;
  in_progress: number;
  overdue: number;
}

export interface SiteEmployeeOverview {
  employee: SiteEmployee;
  events: SiteEmployeeEvent[];
  credentials: EmployeeBadge[];
  checkpoint_assignments: SiteEmployeeCheckpointAssignment[];
  maintenance: SiteEmployeeMaintenanceSummary;
}

export interface WorkforceAlert {
  kind: string;
  label: string;
  detail: string;
  count: number;
  severity: string;
}

export interface WorkforceOverview {
  total_employees: number;
  active_employees: number;
  suspended_employees: number;
  ended_employees: number;
  employees_without_roles: number;
  active_badges: number;
  expired_badges: number;
  expiring_badges: number;
  assigned_open_work: number;
  inactive_with_assignments: number;
  alerts: WorkforceAlert[];
}

export type SiteEmployeeImportStatus =
  | "queued"
  | "running"
  | "completed"
  | "failed";

export interface SiteEmployeeImportRowResult {
  row: number;
  name: string;
  email?: string | null;
  success: boolean;
  employee_id?: string | null;
  error?: string | null;
}

export interface SiteEmployeeImport {
  id: string;
  site_id: string;
  job_id?: string | null;
  file_name?: string | null;
  requested_by_user_id?: string | null;
  requested_by_name?: string | null;
  status: SiteEmployeeImportStatus;
  total_rows: number;
  successful_rows: number;
  failed_rows: number;
  results: SiteEmployeeImportRowResult[];
  error_code?: string | null;
  created_at: string;
  updated_at: string;
  completed_at?: string | null;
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

function compactParams(params: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );
}

export const employeesApi = {
  list: async (
    siteId: string,
    params: SiteEmployeeListParams = {},
  ) => {
    const query = compactParams({
      page: params.page,
      page_size: params.page_size,
      search: params.search?.trim() || undefined,
      status: params.status,
      role_id: params.role_id,
    });
    const response = Object.keys(query).length
      ? await apiClient.get<ApiResponse<SiteEmployees>>(
          `/admin/sites/${siteId}/employees`,
          { params: query },
        )
      : await apiClient.get<ApiResponse<SiteEmployees>>(
          `/admin/sites/${siteId}/employees`,
        );
    return response.data;
  },
  add: async (siteId: string, body: SiteEmployeeInput) =>
    (
      await apiClient.post<ApiResponse<SiteEmployee>>(
        `/admin/sites/${siteId}/employees`,
        body,
      )
    ).data,
  startImport: async (siteId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return (
      await apiClient.post<ApiResponse<SiteEmployeeImport>>(
        `/admin/sites/${siteId}/employees/imports`,
        form,
        { headers: { "Content-Type": "multipart/form-data" } },
      )
    ).data;
  },
  listImports: async (
    siteId: string,
    params: SiteEmployeeEventListParams = {},
  ) => {
    const query = compactParams({
      page: params.page,
      page_size: params.page_size,
    });
    const response = Object.keys(query).length
      ? await apiClient.get<ApiResponse<PaginatedResponse<SiteEmployeeImport>>>(
          `/admin/sites/${siteId}/employees/imports`,
          { params: query },
        )
      : await apiClient.get<ApiResponse<PaginatedResponse<SiteEmployeeImport>>>(
          `/admin/sites/${siteId}/employees/imports`,
        );
    return response.data;
  },
  getImport: async (siteId: string, importId: string) =>
    (
      await apiClient.get<ApiResponse<SiteEmployeeImport>>(
        `/admin/sites/${siteId}/employees/imports/${importId}`,
      )
    ).data,
  overview: async (siteId: string, employeeId: string) =>
    (
      await apiClient.get<ApiResponse<SiteEmployeeOverview>>(
        `/admin/sites/${siteId}/employees/${employeeId}/overview`,
      )
    ).data,
  events: async (
    siteId: string,
    employeeId: string,
    params: SiteEmployeeEventListParams = {},
  ) => {
    const query = compactParams({
      page: params.page,
      page_size: params.page_size,
    });
    const response = Object.keys(query).length
      ? await apiClient.get<ApiResponse<PaginatedResponse<SiteEmployeeEvent>>>(
          `/admin/sites/${siteId}/employees/${employeeId}/events`,
          { params: query },
        )
      : await apiClient.get<ApiResponse<PaginatedResponse<SiteEmployeeEvent>>>(
          `/admin/sites/${siteId}/employees/${employeeId}/events`,
        );
    return response.data;
  },
  workforceOverview: async (siteId: string) =>
    (
      await apiClient.get<ApiResponse<WorkforceOverview>>(
        `/admin/sites/${siteId}/workforce/overview`,
      )
    ).data,
  resendOnboarding: async (siteId: string, employeeId: string) =>
    (
      await apiClient.post<ApiResponse<{ employee_id: string }>>(
        `/admin/sites/${siteId}/employees/${employeeId}/onboarding`,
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
