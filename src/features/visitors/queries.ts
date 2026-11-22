"use client";

import { useQuery } from "@tanstack/react-query";

import { invitationApprovalsApi } from "@/features/invitation-approvals/api";

export const visitorKeys = {
  all: ["visitors"] as const,
  site: (siteId?: string | null) => ["visitors", siteId ?? "no-site"] as const,
};

/** Loads the complete Site invitation collection before projecting its guests. */
export function useVisitors(siteId?: string | null) {
  return useQuery({
    queryKey: [...visitorKeys.site(siteId), "all"] as const,
    queryFn: async () => {
      const params = {
        status: "all",
        pageSize: 100,
        site_id: siteId ?? undefined,
      } as const;
      const firstPage = await invitationApprovalsApi.list({ ...params, page: 1 });
      const pageCount = Math.ceil(firstPage.total / 100);
      const pages: typeof firstPage[] = [firstPage];

      for (let start = 2; start <= pageCount; start += 5) {
        const pageNumbers = Array.from(
          { length: Math.min(5, pageCount - start + 1) },
          (_, index) => start + index,
        );
        pages.push(
          ...(await Promise.all(
            pageNumbers.map((page) =>
              invitationApprovalsApi.list({ ...params, page }),
            ),
          )),
        );
      }

      return {
        ...firstPage,
        items: pages.flatMap((page) => page.items),
      };
    },
    enabled: Boolean(siteId),
    retry: false,
  });
}
