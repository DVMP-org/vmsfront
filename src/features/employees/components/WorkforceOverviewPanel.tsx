"use client";

import Link from "next/link";
import { Users } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";

import type { SiteEmployeeStatus, WorkforceOverview } from "../api";
import { workforceAlertHref, workforceAlertTone } from "../lib";

type WorkforceMetricKey = Exclude<keyof WorkforceOverview, "alerts">;

const METRICS: Array<{
  key: WorkforceMetricKey;
  label: string;
  status?: SiteEmployeeStatus;
}> = [
  { key: "total_employees", label: "Total employees" },
  { key: "active_employees", label: "Active employees", status: "active" },
  {
    key: "suspended_employees",
    label: "Suspended employees",
    status: "suspended",
  },
  { key: "ended_employees", label: "Ended employees", status: "ended" },
  { key: "employees_without_roles", label: "No employee role" },
  { key: "active_badges", label: "Active badges" },
  { key: "expiring_badges", label: "Expiring badges" },
  { key: "assigned_open_work", label: "Open work" },
  {
    key: "inactive_with_assignments",
    label: "Inactive with work",
  },
];

export function WorkforceOverviewPanel({
  siteId,
  overview,
  isPending,
  isError,
  isFetching,
  errorMessage,
  onRetry,
  canViewRoles = false,
  activeStatus = "",
  onFilterStatus,
}: {
  siteId: string;
  overview: WorkforceOverview | undefined;
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  errorMessage?: string | null;
  onRetry: () => void;
  canViewRoles?: boolean;
  activeStatus?: SiteEmployeeStatus | "";
  onFilterStatus?: (status: SiteEmployeeStatus) => void;
}) {
  return (
    <section
      aria-labelledby="workforce-overview-heading"
      className="space-y-4 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="workforce-overview-heading"
            className="flex items-center gap-2 text-lg font-semibold text-[var(--vms-ink)]"
          >
            <Users className="h-5 w-5" aria-hidden="true" />
            Workforce overview
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[var(--vms-ink-muted)]">
            Site staff counts, badge coverage and assigned work. Select a status
            count to filter the register.
          </p>
        </div>
        {canViewRoles ? (
          <Button asChild variant="outline" size="sm">
            <Link
              href={`/admin/site/configuration?tab=roles&site_id=${encodeURIComponent(siteId)}`}
            >
              Employee roles
            </Link>
          </Button>
        ) : null}
      </div>

      {isPending && !overview ? (
        <div
          role="status"
          aria-label="Loading workforce overview"
          className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5"
        >
          {Array.from({ length: 9 }).map((_, index) => (
            <Skeleton key={index} className="h-[72px] w-full" />
          ))}
        </div>
      ) : isError && !overview ? (
        <InlineAlert
          tone="danger"
          title="Could not load workforce overview"
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              isLoading={isFetching}
              onClick={onRetry}
            >
              Retry
            </Button>
          }
        >
          {errorMessage || "The workforce summary could not be loaded."}
        </InlineAlert>
      ) : overview ? (
        <>
          {isError ? (
            <InlineAlert
              tone="warning"
              title="Could not refresh workforce overview"
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11"
                  isLoading={isFetching}
                  onClick={onRetry}
                >
                  Retry
                </Button>
              }
            >
              Showing the last loaded counts.
            </InlineAlert>
          ) : null}

          <div
            role="group"
            aria-label="Workforce metrics"
            className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5"
          >
            {METRICS.map((metric) => {
              const value = overview[metric.key];
              const filterable =
                Boolean(metric.status && onFilterStatus) &&
                metric.key !== "total_employees";
              const active = Boolean(
                filterable && metric.status && activeStatus === metric.status,
              );
              const content = (
                <>
                  <span className="block text-xs font-medium text-[var(--vms-ink-muted)]">
                    {metric.label}
                  </span>
                  <span className="mt-1 block text-2xl font-semibold tabular-nums text-[var(--vms-ink)]">
                    {value}
                  </span>
                  {active ? (
                    <span className="mt-1 block text-[11px] font-semibold text-[var(--vms-ink)]">
                      Filtering
                    </span>
                  ) : null}
                </>
              );
              if (filterable && metric.status && onFilterStatus) {
                return (
                  <button
                    key={metric.key}
                    type="button"
                    aria-pressed={active}
                    aria-label={`Filter register by ${metric.label.toLowerCase()}`}
                    onClick={() => onFilterStatus(metric.status!)}
                    className={cn(
                      "rounded-[var(--vms-radius-control)] border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]",
                      active
                        ? "border-[var(--vms-ink)] bg-[var(--vms-surface-subtle)]"
                        : "border-[var(--vms-line)] hover:bg-[var(--vms-surface-subtle)]",
                    )}
                  >
                    {content}
                  </button>
                );
              }
              return (
                <div
                  key={metric.key}
                  className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3 py-2.5"
                >
                  {content}
                </div>
              );
            })}
          </div>

          {overview.alerts.length ? (
            <ul aria-label="Workforce alerts" className="space-y-2">
              {overview.alerts.map((alert) => (
                <li key={`${alert.kind}-${alert.label}`}>
                  <InlineAlert
                    tone={workforceAlertTone(alert.severity)}
                    title={`${alert.label} · ${alert.count}`}
                    action={
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="min-h-11"
                      >
                        <Link href={workforceAlertHref(alert.kind, siteId)}>
                          Review
                        </Link>
                      </Button>
                    }
                  >
                    {alert.detail}
                  </InlineAlert>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[var(--vms-ink-muted)]">
              No workforce alerts.
            </p>
          )}
        </>
      ) : null}
    </section>
  );
}
