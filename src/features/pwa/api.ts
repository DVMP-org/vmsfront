import { apiClient } from "@/lib/api-client";
import type { ApiResponse } from "@/types";

export interface PwaInstallPromptPreference {
  dismissed: boolean;
}

export async function getPwaInstallPromptPreference(): Promise<PwaInstallPromptPreference> {
  const response = await apiClient.get<
    ApiResponse<PwaInstallPromptPreference>
  >("/user/pwa-install-preference");
  return response.data;
}

export async function dismissPwaInstallPrompt(): Promise<PwaInstallPromptPreference> {
  const response = await apiClient.put<
    ApiResponse<PwaInstallPromptPreference>
  >("/user/pwa-install-preference/dismiss", {});
  return response.data;
}
