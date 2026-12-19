"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/lib/query-keys";
import { useAppStore } from "@/store/app-store";
import { useAuthStore } from "@/store/auth-store";
import { assistantApi, type ChatRequest } from "./api";

export const assistantKeys = {
  availability: (scope: ReturnType<typeof queryKeys.scope>) =>
    ["assistant", "availability", scope] as const,
  organizationUsage: (organizationId?: string | null) =>
    ["assistant", "organization-usage", organizationId ?? ""] as const,
};

export function useAssistantAvailability(enabled = true) {
  const organization = useAppStore((state) => state.organization);
  const site = useAppStore((state) => state.selectedSite);
  const user = useAuthStore((state) => state.user);
  const scope = useMemo(
    () => queryKeys.scope(organization?.id, site?.id, user?.id),
    [organization?.id, site?.id, user?.id],
  );
  return useQuery({
    queryKey: assistantKeys.availability(scope),
    queryFn: assistantApi.availability,
    enabled: enabled && Boolean(organization?.id) && Boolean(site?.id),
    retry: false,
    staleTime: 0,
    refetchOnMount: "always",
  });
}

export function useAssistantChat(placeId?: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: ChatRequest) =>
      placeId
        ? assistantApi.chatForPlace(placeId, body)
        : assistantApi.chat(body),
    onSettled: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["assistant"] }),
        client.invalidateQueries({ queryKey: ["workspace-context"] }),
        ...(placeId
          ? [client.invalidateQueries({ queryKey: ["place-workspace"] })]
          : []),
      ]);
    },
  });
}

export function useOrganizationAssistantUsage(enabled = true) {
  const organization = useAppStore((state) => state.organization);
  return useQuery({
    queryKey: assistantKeys.organizationUsage(organization?.id),
    queryFn: assistantApi.organizationUsage,
    enabled: enabled && Boolean(organization?.id),
    retry: false,
  });
}
