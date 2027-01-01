import { apiClient } from "@/lib/api-client";
import type { ApiResponse } from "@/types";

/** One Site first-value step. `key` is a machine value; this feature owns the sentence. */
export interface SiteActivationMilestone {
  key: string;
  complete: boolean;
  count: number;
  first_at: string | null;
}

/** `GET /admin/sites/{site_id}/activation` — read-only, module-gated Site activation state. */
export interface SiteActivation {
  site_id: string;
  site_slug: string;
  completed: number;
  total: number;
  next_step: string | null;
  milestones: SiteActivationMilestone[];
}

export const siteActivationApi = {
  get: async (siteId: string) =>
    (
      await apiClient.get<ApiResponse<SiteActivation>>(
        `/admin/sites/${siteId}/activation`,
      )
    ).data,
};
