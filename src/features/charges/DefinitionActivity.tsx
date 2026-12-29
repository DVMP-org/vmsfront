"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { ChargesActivityChart } from "@/features/charges/my-charges/ChargesActivityChart";
import {
  ALL_CHARGE_SERIES_KEYS,
  type ChargeSeriesKey,
} from "@/features/charges/my-charges/chart";
import { formatMoneyWithCode } from "@/lib/currency";
import { parseApiError } from "@/lib/error-utils";

import type { useChargeDefinitionActivity } from "./queries";

export function DefinitionActivity({
  query,
}: {
  query: ReturnType<typeof useChargeDefinitionActivity>;
}) {
  const [visibleSeries, setVisibleSeries] = useState<Set<ChargeSeriesKey>>(
    () => new Set(ALL_CHARGE_SERIES_KEYS),
  );
  const toggleSeries = (key: ChargeSeriesKey) =>
    setVisibleSeries((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const monthlyActivity = (query.data?.monthly_activity ?? []).map((point) => ({
    ...point,
    billed: Number(point.billed),
    paid: Number(point.paid),
    outstanding: Number(point.outstanding),
  }));
  const isLeaseDefinition =
    Boolean(query.data?.assignment_count) &&
    query.data?.lease_assignment_count === query.data?.assignment_count;
  const hasMultipleSchedules =
    monthlyActivity.reduce((count, point) => count + point.count, 0) > 1;
  const showTrend =
    !isLeaseDefinition ||
    ((query.data?.assignment_count ?? 0) > 1 && hasMultipleSchedules);

  return (
    <section
      className="space-y-3"
      aria-labelledby="definition-activity-heading"
    >
      <div>
        <h2
          id="definition-activity-heading"
          className="text-base font-semibold"
        >
          Billing activity
        </h2>
        <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
          Payments received and balances still due under this charge
        </p>
      </div>

      {query.isPending ? (
        <div
          role="status"
          className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-4 py-6 text-sm text-[var(--vms-ink-muted)]"
        >
          Loading billing activity…
        </div>
      ) : query.isError && !query.data ? (
        <InlineAlert
          tone="danger"
          title="Billing activity is unavailable"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void query.refetch()}
            >
              Retry
            </Button>
          }
        >
          {parseApiError(query.error).message}
        </InlineAlert>
      ) : query.data ? (
        <div className="space-y-3">
          {query.isError ? (
            <InlineAlert
              tone="warning"
              title="Showing the last activity snapshot"
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void query.refetch()}
                >
                  Refresh
                </Button>
              }
            >
              {parseApiError(query.error).message}
            </InlineAlert>
          ) : null}
          <MetricStrip
            label="Charge activity totals"
            metrics={[
              {
                label: "Assignments",
                value: query.data.assignment_count,
                detail: `${query.data.active_assignment_count} active · ${query.data.suspended_assignment_count} suspended · ${query.data.ended_assignment_count} ended`,
              },
              {
                label: "Schedules",
                value: query.data.schedule_count,
                detail: `${query.data.scheduled_schedule_count} scheduled${
                  query.data.partial_schedule_count
                    ? ` (${query.data.partial_schedule_count} part-paid)`
                    : ""
                } · ${query.data.paid_schedule_count} paid · ${query.data.void_schedule_count} void`,
              },
              {
                label: "Paid",
                value: formatMoneyWithCode(
                  query.data.paid_amount,
                  query.data.currency,
                ),
                detail: `${query.data.paid_schedule_count} settled · ${query.data.partial_schedule_count} part-paid`,
              },
              {
                label: "Outstanding",
                value: formatMoneyWithCode(
                  query.data.outstanding_amount,
                  query.data.currency,
                ),
                detail: `${formatMoneyWithCode(query.data.waived_amount, query.data.currency)} waived`,
              },
            ]}
          />
          {showTrend ? (
            <ChargesActivityChart
              items={[]}
              activityPoints={monthlyActivity}
              currency={query.data.currency}
              visible={visibleSeries}
              onToggle={toggleSeries}
              title="Collection trend"
              description="Compare billed charges, collected payments, and the remaining balance by month."
            />
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
