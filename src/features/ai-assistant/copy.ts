import { formatNumber } from "@/lib/utils";
import type { AssistantUsage } from "./api";

const unavailableCopy: Record<string, { title: string; description: string }> =
  {
    global_disabled: {
      title: "AI assistant is turned off",
      description: "The assistant is disabled for this deployment.",
    },
    workspace_unsupported: {
      title: "AI assistant is not available in this workspace",
      description: "Open a Site or Place workspace to use the assistant.",
    },
    module_disabled: {
      title: "AI assistant is not enabled for this Site",
      description:
        "A Site administrator can enable the AI assistant module in Site configuration.",
    },
    subscription_required: {
      title: "AI assistant needs an active plan",
      description: "Choose an active subscription plan to use the assistant.",
    },
    plan_upgrade_required: {
      title: "AI assistant is not included in the current plan",
      description: "Upgrade the organization plan to include the assistant.",
    },
    provider_not_configured: {
      title: "AI Chat Model is not configured",
      description:
        "An organization administrator can enable the AI Chat Model integration in Organization Integrations.",
    },
    usage_budget_exhausted: {
      title: "Monthly assistant allowance is exhausted",
      description:
        "This organization has used its request or token allowance for the current month.",
    },
  };

export function assistantUnavailableCopy(reason?: string | null) {
  return (
    unavailableCopy[reason ?? ""] ?? {
      title: "AI assistant is unavailable",
      description: "The assistant cannot be used in this workspace right now.",
    }
  );
}

export function assistantUsageCopy(usage?: AssistantUsage | null) {
  if (!usage) return null;
  return `${formatNumber(usage.remaining_requests)} of ${formatNumber(usage.requests_limit)} requests and ${formatNumber(usage.remaining_tokens)} of ${formatNumber(usage.tokens_limit)} tokens left this month`;
}
