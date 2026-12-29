import { apiClient } from "@/lib/api-client";
import type { ApiResponse } from "@/types";

export type AssistantUnavailableReason =
  | "global_disabled"
  | "workspace_unsupported"
  | "module_disabled"
  | "subscription_required"
  | "plan_upgrade_required"
  | "provider_not_configured"
  | "usage_budget_exhausted";

export interface AssistantUsage {
  period_start: string;
  period_end: string;
  requests_used: number;
  requests_limit: number;
  remaining_requests: number;
  tokens_used: number;
  tokens_limit: number;
  remaining_tokens: number;
}

export interface AssistantEntitlement {
  licensed: boolean;
  status: string;
  source: string | null;
  reason: string | null;
  plan_id: string | null;
  plan_name: string | null;
  grace_ends_at: string | null;
}

export interface AssistantAvailability {
  available: boolean;
  reason: AssistantUnavailableReason | string | null;
  module: "ai_assistant";
  workspace: "site" | "place" | "organization";
  principal: "site_admin" | "party" | "organization_admin" | null;
  module_enabled: boolean;
  entitled: boolean;
  provider_configured: boolean;
  usage: AssistantUsage | null;
  entitlement: AssistantEntitlement | null;
}

export interface AssistantOrganizationUsage {
  organization_id: string;
  module: "ai_assistant";
  entitled: boolean;
  provider_configured: boolean;
  entitlement: AssistantEntitlement;
  usage: AssistantUsage;
  rate_limits: {
    user_requests_per_minute: number;
    organization_requests_per_minute: number;
    window_seconds: number;
  };
}

export interface ChatRequest {
  conversation_id: string | null;
  message: string;
}

export interface ChatResult {
  trace_id?: string;
  conversation_id: string;
  answer: string;
  sources?: string[] | null;
  tool_runs?: Array<{ name: string; status: string }> | null;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  } | null;
  model?: string;
  latency_ms?: number;
}

export const assistantApi = {
  availability: async () =>
    (
      await apiClient.get<ApiResponse<AssistantAvailability>>(
        "/admin/ai-assistant/availability",
      )
    ).data,

  chat: async (body: ChatRequest) =>
    (
      await apiClient.post<ApiResponse<ChatResult>>(
        "/admin/ai-assistant/chat",
        body,
      )
    ).data,

  chatForPlace: async (placeId: string, body: ChatRequest) =>
    (
      await apiClient.post<ApiResponse<ChatResult>>(
        `/workspace/places/${encodeURIComponent(placeId)}/ai-assistant/chat`,
        body,
      )
    ).data,

  organizationUsage: async () =>
    (
      await apiClient.get<ApiResponse<AssistantOrganizationUsage>>(
        "/admin/organization/ai-assistant/usage",
      )
    ).data,
};
