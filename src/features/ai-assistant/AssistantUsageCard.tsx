"use client";

import { Bot } from "lucide-react";

import { InlineAlert } from "@/components/ui/InlineAlert";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDate } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { formatNumber } from "@/lib/utils";
import { useOrganizationAssistantUsage } from "./queries";

export function AssistantUsageCard() {
  const usageQuery = useOrganizationAssistantUsage();
  const data = usageQuery.data;

  return (
    <section
      aria-labelledby="assistant-usage-heading"
      className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]">
          <Bot className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 id="assistant-usage-heading" className="font-semibold">
            AI assistant usage
          </h2>
          <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
            Monthly allowance and rate limits for this organization.
          </p>
        </div>
      </div>

      {usageQuery.isLoading ? (
        <div className="mt-4 space-y-2">
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-4 w-48" />
        </div>
      ) : usageQuery.isError ? (
        <div className="mt-4">
          <InlineAlert
            tone="danger"
            title="Assistant usage could not be loaded"
          >
            {parseApiError(usageQuery.error).message}
          </InlineAlert>
        </div>
      ) : data ? (
        <div className="mt-4 space-y-4">
          <p className="text-xs text-[var(--vms-ink-muted)]">
            Current period: {formatDate(data.usage.period_start)} to{" "}
            {formatDate(data.usage.period_end)}
          </p>
          {!data.entitled ? (
            <InlineAlert
              tone="warning"
              title="AI assistant is not included in the current plan"
            >
              {data.entitlement.plan_name
                ? `${data.entitlement.plan_name} does not include the AI assistant.`
                : "Activate a plan that includes the AI assistant to use these tools."}
            </InlineAlert>
          ) : null}
          {data.entitled && !data.provider_configured ? (
            <InlineAlert
              tone="warning"
              title="AI Chat Model integration is not configured"
            >
              Enable and configure the organization AI Chat Model integration
              before using the assistant.
            </InlineAlert>
          ) : null}
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-3">
              <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
                Requests this month
              </dt>
              <dd className="mt-1 text-sm font-semibold">
                {formatNumber(data.usage.requests_used)} of{" "}
                {formatNumber(data.usage.requests_limit)} used
              </dd>
              <dd className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                {formatNumber(data.usage.remaining_requests)} remaining
              </dd>
            </div>
            <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-3">
              <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
                Tokens this month
              </dt>
              <dd className="mt-1 text-sm font-semibold">
                {formatNumber(data.usage.tokens_used)} of{" "}
                {formatNumber(data.usage.tokens_limit)} used
              </dd>
              <dd className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                {formatNumber(data.usage.remaining_tokens)} remaining
              </dd>
            </div>
          </dl>
          <p className="text-xs text-[var(--vms-ink-muted)]">
            Rate limits: {data.rate_limits.user_requests_per_minute} requests
            per user and {data.rate_limits.organization_requests_per_minute} per
            organization every {data.rate_limits.window_seconds} seconds.
          </p>
        </div>
      ) : null}
    </section>
  );
}
