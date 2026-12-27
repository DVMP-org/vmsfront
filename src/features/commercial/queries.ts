"use client";

import { useQuery } from "@tanstack/react-query";

import { maintenanceApi } from "@/features/maintenance/api";
import { contractorsApi } from "@/features/contractors/api";

import { commercialApi } from "./api";

type CompleteList<T> = { items: T[]; total: number };

async function loadCompleteList<T>(
  loadPage: (page: number) => Promise<{
    items: T[];
    total: number;
    total_pages: number;
  }>,
): Promise<CompleteList<T>> {
  const listError = "This section could not be loaded. Please try again.";
  const firstPage = await loadPage(1);
  if (!Array.isArray(firstPage?.items)) {
    throw new Error(listError);
  }
  const totalPages = Number.isFinite(firstPage.total_pages)
    ? firstPage.total_pages
    : 1;
  if (totalPages <= 1) {
    return { items: firstPage.items, total: firstPage.total };
  }

  const items = [...firstPage.items];
  for (let pageNumber = 2; pageNumber <= totalPages; pageNumber += 1) {
    const page = await loadPage(pageNumber);
    if (!Array.isArray(page?.items)) {
      throw new Error(listError);
    }
    items.push(...page.items);
  }

  return { items, total: firstPage.total };
}

/**
 * Commercial overview data. Every screen in this feature reads through here so
 * the maintenance summary and the maintenance page share one source: the
 * generic `/admin/maintenance` table, filtered by `domain=commercial`.
 */
export const commercialKeys = {
  tree: (contextKey: string) => ["commercial", contextKey, "tree"] as const,
  relationships: (contextKey: string) =>
    ["commercial", contextKey, "relationships"] as const,
  /** Every relationship, live or ended: inventory shows who occupies a space. */
  inventoryRelationships: (contextKey: string) =>
    ["commercial", contextKey, "relationships", "all"] as const,
  assignments: (contextKey: string) =>
    ["commercial", contextKey, "charges"] as const,
  maintenance: (contextKey: string) =>
    ["commercial", contextKey, "maintenance"] as const,
  contractors: (siteId?: string | null) =>
    ["commercial", siteId ?? "no-site", "contractors"] as const,
};

export function useCommercialTree(contextKey: string, enabled: boolean) {
  return useQuery({
    queryKey: commercialKeys.tree(contextKey),
    queryFn: commercialApi.tree,
    enabled,
  });
}

export function useCommercialRelationships(
  contextKey: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: commercialKeys.relationships(contextKey),
    queryFn: () => commercialApi.relationships({ status: "active" }),
    enabled,
  });
}

export function useCommercialInventoryRelationships(
  contextKey: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: commercialKeys.inventoryRelationships(contextKey),
    queryFn: () => commercialApi.relationships(),
    enabled,
  });
}

export function useCommercialChargeAssignments(
  contextKey: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: commercialKeys.assignments(contextKey),
    queryFn: commercialApi.chargeAssignments,
    enabled,
  });
}

export function useCommercialMaintenance(contextKey: string, enabled: boolean) {
  return useQuery({
    queryKey: commercialKeys.maintenance(contextKey),
    queryFn: () =>
      loadCompleteList((page) =>
        maintenanceApi.list({ domain: "commercial", page, page_size: 100 }),
      ),
    enabled,
    retry: false,
  });
}

export function useCommercialContractors(
  contextKey: string,
  siteId?: string | null,
) {
  return useQuery({
    queryKey: commercialKeys.contractors(siteId),
    queryFn: () =>
      loadCompleteList((page) => contractorsApi.list({ page, page_size: 100 })),
    enabled: Boolean(siteId),
    retry: false,
  });
}
