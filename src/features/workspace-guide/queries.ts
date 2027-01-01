"use client";

import { useQuery } from "@tanstack/react-query";

import { siteModulesApi } from "@/features/modules/api";

import { siteActivationApi } from "./api";
import { loadWorkspaceGuidePreference } from "./state";

export function workspaceGuidePreferenceKey(userId: string | null) {
  return ["workspace-guide", "preference", userId] as const;
}

export function useSiteActivation(siteId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["workspace-guide", "site-activation", siteId],
    queryFn: () => siteActivationApi.get(siteId as string),
    enabled: !!siteId && enabled,
    retry: false,
  });
}

export function useSiteModuleList(siteId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["workspace-guide", "site-modules", siteId],
    queryFn: () => siteModulesApi.get(siteId as string),
    enabled: !!siteId && enabled,
    retry: false,
  });
}

export function useWorkspaceGuidePreference(userId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: workspaceGuidePreferenceKey(userId),
    queryFn: loadWorkspaceGuidePreference,
    enabled: !!userId && enabled,
    retry: false,
    staleTime: Infinity,
  });
}
