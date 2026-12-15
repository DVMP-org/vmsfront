import { apiClient } from "@/lib/api-client";
import type { ApiResponse } from "@/types";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export interface UserPreference<T = JsonValue> {
  key: string;
  exists: boolean;
  value: T | null;
}

export async function getUserPreference<T = JsonValue>(
  key: string,
): Promise<UserPreference<T>> {
  const response = await apiClient.get<ApiResponse<UserPreference<T>>>(
    "/user/preference",
    { params: { key } },
  );
  return response.data;
}

export async function setUserPreference<T>(
  key: string,
  value: T,
): Promise<UserPreference<T>> {
  const response = await apiClient.put<ApiResponse<UserPreference<T>>>(
    "/user/preference",
    { key, value },
  );
  return response.data;
}
