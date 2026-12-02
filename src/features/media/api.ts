import { apiClient } from "@/lib/api-client";
import type { ApiResponse, PaginatedResponse } from "@/types";

import type { SiteMediaKind, SiteMediaPage } from "./types";

export const siteMediaApi = {
  list: async (
    siteId: string,
    params: {
      kind: SiteMediaKind;
      search?: string;
      folder_id?: string;
      root_only?: boolean;
      page: number;
      page_size: number;
    },
    signal?: AbortSignal,
  ): Promise<SiteMediaPage> =>
    (
      await apiClient.get<
        ApiResponse<PaginatedResponse<SiteMediaPage["items"][number]>>
      >(`/admin/sites/${siteId}/media-library`, { params, signal })
    ).data,
};
