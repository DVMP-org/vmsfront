import { apiClient } from "@/lib/api-client";
import type { ApiResponse, PaginatedResponse } from "@/types";

export interface VisitorRegisterItem {
  guest_id: string;
  invitation_id: string;
  code: string;
  suffix: string;
  guest_name: string;
  email: string | null;
  phone: string | null;
  host_name: string;
  destination_name: string | null;
  valid_to: string;
  guest_state: string;
  status: string;
  authorization_status: string;
}

export interface VisitorRegisterParams {
  page: number;
  page_size: number;
  search?: string;
  status?: string;
  sort?: string;
}

export const visitorRegisterApi = {
  list: async (params: VisitorRegisterParams) =>
    (
      await apiClient.get<ApiResponse<PaginatedResponse<VisitorRegisterItem>>>(
        "/admin/visit-authorizations/visitor-register",
        { params },
      )
    ).data,
};
