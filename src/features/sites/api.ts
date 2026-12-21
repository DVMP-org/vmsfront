import { apiClient } from "@/lib/api-client";
import type { ApiResponse, PaginatedResponse } from "@/types";
import type { Place, PlaceInput } from "@/features/places/api";
import type { UseCase } from "@/features/context/api";
import type {
  LocationResponse,
  ManualLocationInput,
} from "@/features/location/location";

export interface SiteNotificationSettings {
  maintenance_updates: boolean;
  resident_announcements: boolean;
  emergency_alerts: boolean;
  visitor_arrivals: boolean;
  weekly_operations_summary: boolean;
}

export interface SiteCredentialPrefixes {
  invitation: string;
  party_badge: string;
  contractor_permit: string;
  employee_badge: string;
}

export interface Site {
  id: string;
  organization_id: string;
  parent_site_id: string | null;
  name: string;
  slug: string;
  use_case: UseCase;
  description: string | null;
  address: string;
  location?: LocationResponse | null;
  timezone: string;
  is_active: boolean;
  notification_settings: SiteNotificationSettings;
  credential_prefixes: SiteCredentialPrefixes;
  created_at: string;
  updated_at: string;
}

export interface SiteDetail extends Site {
  ancestors: Site[];
  child_sites: Site[];
  places: Place[];
}

export interface SiteInput {
  name: string;
  admin_email: string;
  admin_name?: string | null;
  admin_phone?: string | null;
  use_case: UseCase;
  parent_site_id?: string | null;
  description?: string | null;
  address?: string;
  location?: ManualLocationInput | null;
}
export type SiteUpdateInput = Partial<
  Pick<SiteInput, "name" | "description" | "address">
> & {
  location?: ManualLocationInput | null;
  notification_settings?: SiteNotificationSettings;
  credential_prefixes?: SiteCredentialPrefixes;
};

export interface SiteCreated extends Site {
  site_admin: import("@/features/managers/api").SiteManager;
  onboarding_email: "queued" | "not_required";
  user_created: boolean;
}

export interface SitePlaceInput extends Omit<
  PlaceInput,
  "site_id" | "parent_id"
> {
  parent_id?: string | null;
}

const base = "/admin/sites";

export const sitesApi = {
  list: async (params: {
    page: number;
    page_size: number;
    search?: string;
    parent_site_id?: string;
    root_only?: boolean;
    is_active?: boolean;
  }) =>
    (
      await apiClient.get<ApiResponse<PaginatedResponse<Site>>>(base, {
        params,
      })
    ).data,
  get: async (id: string) =>
    (await apiClient.get<ApiResponse<SiteDetail>>(`${base}/${id}`)).data,
  create: async (body: SiteInput) =>
    (await apiClient.post<ApiResponse<SiteCreated>>(base, body)).data,
  update: async (id: string, body: SiteUpdateInput) =>
    (await apiClient.patch<ApiResponse<Site>>(`${base}/${id}`, body)).data,
  move: async (id: string, parent_site_id: string | null) =>
    (
      await apiClient.post<ApiResponse<Site>>(`${base}/${id}/move`, {
        parent_site_id,
      })
    ).data,
  toggle: async (id: string, active: boolean) =>
    (
      await apiClient.post<ApiResponse<Site>>(
        `${base}/${id}/${active ? "activate" : "archive"}`,
      )
    ).data,
  createPlace: async (siteId: string, body: SitePlaceInput) =>
    (await apiClient.post<ApiResponse<Place>>(`${base}/${siteId}/places`, body))
      .data,
};
