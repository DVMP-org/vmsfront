import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  dismissPwaInstallPrompt,
  getPwaInstallPromptPreference,
} from "./api";

export const pwaInstallPreferenceKeys = {
  byUser: (userId: string | null) =>
    ["user-preference", userId, "pwa_install_prompt"] as const,
};

export function usePwaInstallPromptPreference(
  userId: string | null,
  enabled: boolean,
) {
  return useQuery({
    queryKey: pwaInstallPreferenceKeys.byUser(userId),
    queryFn: getPwaInstallPromptPreference,
    enabled: Boolean(userId && enabled),
    staleTime: Infinity,
    retry: false,
  });
}

export function useDismissPwaInstallPrompt(userId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: dismissPwaInstallPrompt,
    onSuccess: (preference) =>
      queryClient.setQueryData(
        pwaInstallPreferenceKeys.byUser(userId),
        preference,
      ),
  });
}
