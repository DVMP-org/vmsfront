import { apiClient } from "@/lib/api-client";
import type { ApiResponse, PaginatedResponse } from "@/types";
import type { MaintenanceRequest } from "@/features/maintenance/api";
import type { Site } from "@/features/sites/api";
import type { SiteEmployeeRole } from "@/features/employees/api";

export interface StaffContext {
  site: Site;
  employee_id: string;
  employee_number: string | null;
  status: string;
  roles: SiteEmployeeRole[];
  effective_permissions: string[];
  maintenance_categories: string[];
  sections: Array<"checkpoints" | "maintenance">;
}

export interface StaffMaintenanceUpdate {
  status?: MaintenanceRequest["status"];
  comment?: string;
  resolution_notes?: string;
}

export const staffApi = {
  context: async (siteId: string) =>
    (
      await apiClient.get<ApiResponse<StaffContext>>("/staff/context", {
        headers: siteId ? { "X-Site": siteId } : undefined,
      })
    ).data,
  maintenance: async (
    siteId: string,
    params: { page?: number; page_size?: number; status?: string } = {},
  ) =>
    (
      await apiClient.get<ApiResponse<PaginatedResponse<MaintenanceRequest>>>(
        "/staff/maintenance",
        {
          params: { page: 1, page_size: 50, ...params },
          headers: { "X-Site": siteId },
        },
      )
    ).data,
  maintenanceDetail: async (siteId: string, requestId: string) =>
    (
      await apiClient.get<ApiResponse<MaintenanceRequest>>(
        `/staff/maintenance/${requestId}`,
        { headers: { "X-Site": siteId } },
      )
    ).data,
  updateMaintenance: async (
    siteId: string,
    requestId: string,
    body: StaffMaintenanceUpdate,
  ) =>
    (
      await apiClient.patch<ApiResponse<MaintenanceRequest>>(
        `/staff/maintenance/${requestId}`,
        body,
        { headers: { "X-Site": siteId } },
      )
    ).data,
};
