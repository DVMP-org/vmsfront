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

export interface NotificationPreference {
  id: string;
  organization_id: string;
  user_id: string;
  event_type: string;
  channel: string;
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface NotificationPolicy {
  id: string;
  organization_id: string;
  site_id: string | null;
  event_type: string;
  version: number;
  active: boolean;
  required: boolean;
  channels: string[];
  recipient_roles: string[];
  template: Record<string, unknown>;
  schedule: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface DeviceToken {
  id: string;
  platform: "web" | "ios" | "android";
  device_name: string | null;
  is_active: boolean;
  last_seen_at: string;
  created_at: string;
}

export async function getPushConfig(): Promise<PushConfig> {
  const response =
    await apiClient.get<ApiResponse<PushConfig>>("/user/push-config");
  return response.data;
}

export async function registerWebPushDevice(
  device: WebPushDeviceRegistration,
): Promise<DeviceToken> {
  const response = await apiClient.post<ApiResponse<DeviceToken>>(
    "/user/device-tokens",
    device,
  );
  return response.data;
}

export async function revokeWebPushDevice(
  deviceId: string,
  authToken?: string,
): Promise<void> {
  await apiClient.delete(
    `/user/device-tokens/${encodeURIComponent(deviceId)}`,
    {
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    },
  );
}

export async function getNotificationPreferences(): Promise<
  NotificationPreference[]
> {
  const response = await apiClient.get<ApiResponse<NotificationPreference[]>>(
    "/user/notification-preferences",
  );
  return response.data;
}

export async function saveNotificationPreference(input: {
  event_type: string;
  channel: string;
  enabled: boolean;
}): Promise<NotificationPreference> {
  const response = await apiClient.put<ApiResponse<NotificationPreference>>(
    "/user/notification-preferences",
    input,
  );
  return response.data;
}

export async function getNotificationPolicies(): Promise<NotificationPolicy[]> {
  const response = await apiClient.get<ApiResponse<NotificationPolicy[]>>(
    "/admin/notification-policies",
  );
  return response.data;
}

export async function saveNotificationPolicy(input: {
  site_id: string | null;
  event_type: string;
  required: boolean;
  channels: string[];
  recipient_roles: string[];
  template: Record<string, unknown>;
  schedule: Record<string, unknown>;
}): Promise<NotificationPolicy> {
  const response = await apiClient.put<ApiResponse<NotificationPolicy>>(
    "/admin/notification-policies",
    input,
  );
  return response.data;
}
