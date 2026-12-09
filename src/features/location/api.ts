import { apiClient } from "@/lib/api-client";
import type { ApiResponse } from "@/types";
import type { LocationResponse } from "./location";

export interface LocationSuggestion {
  provider_reference: string;
  formatted_address: string;
  main_text: string;
  secondary_text: string;
  result_type: string;
  provider: string;
}

export const locationApi = {
  async autocomplete(
    query: string,
    country?: string,
  ): Promise<LocationSuggestion[]> {
    const response = await apiClient.get<ApiResponse<LocationSuggestion[]>>(
      "/locations/autocomplete",
      {
        params: {
          q: query,
          limit: 8,
          ...(country ? { country } : {}),
        },
      },
    );
    return response.data;
  },

  /** Resolve a provider reference for display; the server resolves it again on save. */
  async resolve(reference: string): Promise<LocationResponse> {
    const response = await apiClient.get<ApiResponse<LocationResponse>>(
      "/locations/resolve",
      { params: { reference } },
    );
    return response.data;
  },
};
