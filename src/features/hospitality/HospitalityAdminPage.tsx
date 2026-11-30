"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { MetricStrip } from "@/features/dashboard/MetricStrip";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { PageHeader } from "@/components/ui/PageHeader";
import PageLoader from "@/components/ui/PageLoader";
import { humanize } from "@/lib/strings";

import type { useHospitalityAccess } from "./use-hospitality-access";

type HospitalityAccess = ReturnType<typeof useHospitalityAccess>;

export function HospitalityAdminPage({
  access,
  title,
  description,
  primaryAction,
  secondaryActions,
  permission = "list",
  children,
}: {
  access: HospitalityAccess;
  title: string;
  description: string;
  primaryAction?: ReactNode;
  secondaryActions?: ReactNode;
  permission?: string;
  children: ReactNode;
}) {
  if (access.isLoading) {
    return (
      <main className="mx-auto w-full max-w-[1440px] pb-10 pt-3 text-[var(--vms-ink)]">
        <PageLoader message="Loading hospitality permissions…" />
      </main>
    );
  }

  if (access.profile.isError) {
    return (
      <main className="mx-auto w-full max-w-[1440px] pb-10 pt-3 text-[var(--vms-ink)]">
        <InlineAlert
          tone="danger"
          title="Could not verify hospitality access"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => access.profile.refetch()}
            >
              Retry
            </Button>
          }
        >
          Check your connection or ask an organization administrator for access.
        </InlineAlert>
      </main>
    );
  }

  if (!access.allowed(permission)) {
    return (
      <main className="mx-auto w-full max-w-[1440px] pb-10 pt-3 text-[var(--vms-ink)]">
        <InlineAlert tone="warning" title="Hospitality access required">
          You do not have permission to view hospitality operations.
        </InlineAlert>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[1440px] pb-10 pt-3 text-[var(--vms-ink)]">
      <PageHeader
        eyebrow="Operations Hub / Hospitality"
        title={title}
        description={description}
        primaryAction={primaryAction}
        secondaryActions={secondaryActions}
      />

      <div className="mt-5 min-w-0">{children}</div>
    </main>
  );
}
export function RoomStatus({
  status,
  housekeeping,
}: {
  status: string;
  housekeeping?: string;
}) {
  const tone =
    status === "available"
      ? "success"
      : status === "out_of_service"
        ? "danger"
        : status === "cleaning"
          ? "warning"
          : status === "occupied"
            ? "info"
            : "neutral";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <StatusPill tone={tone}>{humanize(status)}</StatusPill>
      {housekeeping ? (
        <StatusPill
          tone={
            housekeeping === "clean" || housekeeping === "inspected"
              ? "success"
              : housekeeping === "dirty"
                ? "warning"
                : "neutral"
          }
        >
          {humanize(housekeeping)}
        </StatusPill>
      ) : null}
    </div>
  );
}

export function StatusPill({
  tone,
  children,
}: {
  tone: "neutral" | "info" | "success" | "warning" | "danger";
  children: ReactNode;
}) {
  return (
    <span className="inline-flex min-h-6 items-center rounded-full bg-[var(--vms-surface-subtle)] px-2.5 text-xs font-semibold capitalize text-[var(--vms-ink-muted)] ring-1 ring-inset ring-[var(--vms-line)]">
      <span
        aria-hidden="true"
        className={
          tone === "success"
            ? "mr-1.5 h-1.5 w-1.5 rounded-full bg-[var(--vms-success)]"
            : tone === "warning"
              ? "mr-1.5 h-1.5 w-1.5 rounded-full bg-[var(--vms-warning)]"
              : tone === "danger"
                ? "mr-1.5 h-1.5 w-1.5 rounded-full bg-[var(--vms-danger)]"
                : tone === "info"
                  ? "mr-1.5 h-1.5 w-1.5 rounded-full bg-[var(--vms-info)]"
                  : "mr-1.5 h-1.5 w-1.5 rounded-full bg-[var(--vms-ink-muted)]"
        }
      />
      {children}
    </span>
  );
}

export function ModuleMetrics({
  items,
}: {
  items: Array<{
    label: string;
    value: string | number;
    detail: string;
    icon: LucideIcon;
    state?: "ready" | "loading" | "error";
  }>;
}) {
  return (
    <MetricStrip
      label="Hospitality summary"
      metrics={items.map(({ label, value, detail, icon, state }) => ({
        label,
        value,
        detail,
        icon,
        state,
      }))}
    />
  );
}

export function ModulePanel({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--vms-line)] px-4 py-3 sm:px-5">
        <div>
          <h2 className="text-base font-semibold leading-6">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-sm leading-5 text-[var(--vms-ink-muted)]">
              {description}
            </p>
          ) : null}
        </div>
        {action}
      </header>
      <div className="min-w-0 p-4 sm:p-5">{children}</div>
    </section>
  );
}
