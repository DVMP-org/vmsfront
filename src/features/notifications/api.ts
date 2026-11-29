import { apiClient } from "@/lib/api-client";
import type { ApiResponse } from "@/types";

export interface PushConfig {
  provider: string | null;
  app_id: string | null;
}

export interface WebPushDeviceRegistration {
  token: string;
  platform: "web";
  device_name: string;
  app_version: string;
}

export async function getPushConfig(): Promise<PushConfig> {
  const response = await apiClient.get<ApiResponse<PushConfig>>(
    "/user/push-config",
  );
  return response.data;
}

export async function registerWebPushDevice(
  device: WebPushDeviceRegistration,
): Promise<void> {
  await apiClient.post("/user/device-tokens", device);
}
