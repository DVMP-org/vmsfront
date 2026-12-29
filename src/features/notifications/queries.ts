"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getNotificationPolicies,
  getNotificationPreferences,
  saveNotificationPolicy,
  saveNotificationPreference,
} from "./api";

export const notificationPreferenceKeys = {
  all: ["notification-preferences"] as const,
  byScope: (organizationSlug: string | null, userId: string | undefined) =>
    ["notification-preferences", organizationSlug, userId] as const,
};

export const notificationPolicyKeys = {
  byOrganization: (organizationSlug: string | null) =>
    ["notification-policies", organizationSlug] as const,
};

export function useNotificationPreferences(
  organizationSlug: string | null | undefined,
  userId: string | undefined,
) {
  return useQuery({
    queryKey: notificationPreferenceKeys.byScope(
      organizationSlug ?? null,
      userId,
    ),
    queryFn: getNotificationPreferences,
    enabled: Boolean(organizationSlug && userId),
    staleTime: 30_000,
    retry: false,
  });
}

export function useSaveNotificationPreference(
  organizationSlug: string | null | undefined,
  userId: string | undefined,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveNotificationPreference,
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: notificationPreferenceKeys.byScope(
          organizationSlug ?? null,
          userId,
        ),
      }),
  });
}

export function useNotificationPolicies(
  organizationSlug: string | null | undefined,
) {
  return useQuery({
    queryKey: notificationPolicyKeys.byOrganization(organizationSlug ?? null),
    queryFn: getNotificationPolicies,
    enabled: Boolean(organizationSlug),
    staleTime: 30_000,
    retry: false,
  });
}

export function useSaveNotificationPolicy(
  organizationSlug: string | null | undefined,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveNotificationPolicy,
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: notificationPolicyKeys.byOrganization(
          organizationSlug ?? null,
        ),
      }),
  });
}
