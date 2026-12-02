import { useQuery } from "@tanstack/react-query";

import { siteMediaApi } from "./api";
import type { SiteMediaKind } from "./types";

export const siteMediaKeys = {
  all: ["site-media"] as const,
  list: (
    siteId: string | null | undefined,
    kind: SiteMediaKind,
    search: string,
    page: number,
  ) => ["site-media", siteId ?? "unknown", kind, search, page] as const,
};

export function useSiteMedia(
  siteId: string | null | undefined,
  kind: SiteMediaKind,
  search: string,
  page: number,
  folderId: string | null,
  enabled: boolean,
) {
  return useQuery({
    queryKey: [
      ...siteMediaKeys.list(siteId, kind, search, page),
      folderId ?? "root",
    ],
    queryFn: ({ signal }) =>
      siteMediaApi.list(
        siteId!,
        {
          kind,
          search: search || undefined,
          folder_id: folderId ?? undefined,
          root_only: !folderId,
          page,
          page_size: 48,
        },
        signal,
      ),
    enabled: Boolean(siteId && enabled),
    staleTime: 20_000,
  });
}
