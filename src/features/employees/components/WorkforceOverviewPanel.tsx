"use client";

import Link from "next/link";
import { ChevronDown, Users } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";

import type { SiteEmployeeStatus, WorkforceOverview } from "../api";
import { workforceAlertHref, workforceAlertTone } from "../lib";

type WorkforceMetricKey = Exclude<keyof WorkforceOverview, "alerts">;

const PRIMARY_METRICS: Array<{
  key: WorkforceMetricKey;
  label: string;
  supportingText?: (overview: WorkforceOverview) => string;
  status?: SiteEmployeeStatus;
}> = [
  {
    key: "active_employees",
    label: "Active employees",
    supportingText: (overview) => `of ${overview.total_employees} employees`,
    status: "active",
  },
  { key: "assigned_open_work", label: "Open assigned work" },
  { key: "expiring_badges", label: "Badges expiring soon" },
];

const SECONDARY_METRICS: Array<{
  key: WorkforceMetricKey;
  label: string;
  status?: SiteEmployeeStatus;
}> = [
  { key: "total_employees", label: "Total employees" },
  {
    key: "suspended_employees",
    label: "Suspended employees",
    status: "suspended",
  },
  { key: "ended_employees", label: "Ended employees", status: "ended" },
  { key: "employees_without_roles", label: "No employee role" },
  { key: "active_badges", label: "Active badges" },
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
          className="grid gap-2 sm:grid-cols-3"
        >
          {Array.from({ length: PRIMARY_METRICS.length }).map((_, index) => (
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

          <dl
            aria-label="Priority workforce signals"
            className="divide-y divide-[var(--vms-line)] overflow-hidden rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0"
          >
            {PRIMARY_METRICS.map((metric) => {
              const value = overview[metric.key];
              const filterable = Boolean(metric.status && onFilterStatus);
              const active = Boolean(
                filterable && metric.status && activeStatus === metric.status,
              );
              const content = (
                <div className="flex min-h-[3.5rem] items-center justify-between gap-3 px-3 py-2.5">
                  <dt className="min-w-0 text-xs font-medium text-[var(--vms-ink-muted)]">
                    {metric.label}
                    {metric.supportingText ? (
                      <span className="mt-0.5 block font-normal">
                        {metric.supportingText(overview)}
                      </span>
                    ) : null}
                  </dt>
                  <dd className="shrink-0 text-xl font-semibold tabular-nums text-[var(--vms-ink)]">
                    {value}
                  </dd>
                </div>
              );
              if (filterable && metric.status && onFilterStatus) {
                return (
                  <div
                    key={metric.key}
                    className={cn(
                      "min-w-0",
                      active
                        ? "bg-[var(--vms-surface-subtle)]"
                        : "bg-[var(--vms-surface)]",
                    )}
                  >
                    <button
                      type="button"
                      aria-pressed={active}
                      aria-label={`Filter register by ${metric.label.toLowerCase()}`}
                      onClick={() => onFilterStatus(metric.status!)}
                      className="block w-full text-left transition-colors hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)]"
                    >
                      {content}
                    </button>
                  </div>
                );
              }
              return (
                <div key={metric.key} className="bg-[var(--vms-surface)]">
                  {content}
                </div>
              );
            })}
          </dl>

          {overview.alerts.length ? (
            <ul aria-label="Workforce alerts" className="space-y-2">
              {overview.alerts.map((alert) => (
                <li key={`${alert.kind}-${alert.label}`}>
                  <InlineAlert
                    tone={workforceAlertTone(alert.severity)}
                    title={`${alert.label} · ${alert.count}`}
                    className="max-sm:flex-wrap"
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

          <details className="group border-t border-[var(--vms-line)] pt-3">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-[var(--vms-radius-control)] text-sm font-medium text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] [&::-webkit-details-marker]:hidden">
              <span>More workforce counts</span>
              <ChevronDown
                aria-hidden="true"
                className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180"
              />
            </summary>
            <dl
              aria-label="Additional workforce counts"
              className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3"
            >
              {SECONDARY_METRICS.map((metric) => {
                const value = overview[metric.key];
                const filterable = Boolean(metric.status && onFilterStatus);
                const active = Boolean(
                  filterable && metric.status && activeStatus === metric.status,
                );
                const content = (
                  <div className="flex min-h-[3.25rem] items-center justify-between gap-3 px-3 py-2">
                    <dt className="min-w-0 text-xs font-medium text-[var(--vms-ink-muted)]">
                      {metric.label}
                    </dt>
                    <dd className="shrink-0 text-lg font-semibold tabular-nums text-[var(--vms-ink)]">
                      {value}
                    </dd>
                  </div>
                );
                if (filterable && metric.status && onFilterStatus) {
                  return (
                    <div
                      key={metric.key}
                      className={cn(
                        "overflow-hidden rounded-[var(--vms-radius-control)] border",
                        active
                          ? "border-[var(--vms-ink)] bg-[var(--vms-surface-subtle)]"
                          : "border-[var(--vms-line)] bg-[var(--vms-surface)]",
                      )}
                    >
                      <button
                        type="button"
                        aria-pressed={active}
                        aria-label={`Filter register by ${metric.label.toLowerCase()}`}
                        onClick={() => onFilterStatus(metric.status!)}
                        className="block w-full text-left hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)]"
                      >
                        {content}
                      </button>
                    </div>
                  );
                }
                return (
                  <div
                    key={metric.key}
                    className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)]"
                  >
                    {content}
                  </div>
                );
              })}
            </dl>
          </details>
        </>
      ) : null}
    </section>
  );
}
