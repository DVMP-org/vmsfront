import { apiClient } from "@/lib/api-client";
import type { ApiResponse } from "@/types";

export interface LocationSuggestion {
  provider_reference: string;
  formatted_address: string;
  result_type: string;
}

export const locationApi = {
  async autocomplete(query: string): Promise<LocationSuggestion[]> {
    const response = await apiClient.get<ApiResponse<LocationSuggestion[]>>(
      "/locations/autocomplete",
      { params: { q: query, limit: 8 } },
    );
    return response.data;
  },
};
