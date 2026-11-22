"use client";

import { useQuery } from "@tanstack/react-query";

import { visitorRegisterApi, type VisitorRegisterParams } from "./api";

export const visitorKeys = {
  all: ["visitors"] as const,
  register: (
    siteId: string | null | undefined,
    params: VisitorRegisterParams,
  ) => ["visitors", siteId ?? "no-site", "register", params] as const,
};

/** Loads one server-filtered and server-paginated page of visitor rows. */
export function useVisitors(
  siteId: string | null | undefined,
  params: VisitorRegisterParams,
) {
  return useQuery({
    queryKey: visitorKeys.register(siteId, params),
    queryFn: () => visitorRegisterApi.list(params),
    enabled: Boolean(siteId),
    retry: false,
  });
}
