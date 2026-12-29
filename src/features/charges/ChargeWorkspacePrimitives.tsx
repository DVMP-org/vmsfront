"use client";

import type { ComponentType, ReactNode } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { formatMoneyWithCode } from "@/lib/currency";
import { parseApiError } from "@/lib/error-utils";

export function MoneyFact({
  label,
  amount,
  currency,
}: {
  label: string;
  amount: string;
  currency: string;
}) {
  return (
    <div>
      <dt className="text-xs text-[var(--vms-ink-muted)]">{label}</dt>
      <dd className="mt-1 font-semibold tabular-nums">
        {formatMoneyWithCode(amount, currency)}
      </dd>
    </div>
  );
}

export function ActionPanel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-[var(--vms-line)] bg-white p-4 shadow-[0_1px_2px_rgba(15,27,49,0.04)]">
      <h2 className="text-sm font-semibold">{title}</h2>
      <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
        {description}
      </p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-[var(--vms-line)] px-4 py-3.5 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0">
      <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--vms-ink-muted)]">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-semibold">{value}</dd>
    </div>
  );
}

export function ReviewFact({
  icon: Icon,
  label,
  value,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value?: string;
}) {
  return (
    <div className="flex items-start gap-3 border-b border-[var(--vms-line)] pb-3 last:border-0 last:pb-0">
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vms-action)]" />
      <div>
        <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
          {label}
        </dt>
        <dd className="mt-0.5 font-medium text-[var(--vms-ink)]">
          {value || "Not selected"}
        </dd>
      </div>
    </div>
  );
}

export function StatusBadge({ active }: { active: boolean }) {
  return (
    <span
      className={
        active
          ? "w-fit rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700"
          : "w-fit rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600"
      }
    >
      {active ? "Active" : "Inactive"}
    </span>
  );
}

export function RestrictedState({ detail }: { detail: string }) {
  return (
    <div className="flex items-start gap-3 px-4 py-6 text-sm text-[var(--vms-ink-muted)]">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      {detail}
    </div>
  );
}

export function InlineError({ error }: { error: unknown }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-[var(--vms-radius-control)] border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] px-3 py-2 text-xs text-[var(--vms-danger)]"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      {parseApiError(error).message}
    </p>
  );
}

export function InlineFailure({
  title,
  error,
  onRetry,
}: {
  title: string;
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="px-5 py-8 text-center">
      <AlertCircle className="mx-auto h-6 w-6 text-red-600" />
      <h3 className="mt-3 text-sm font-semibold">{title}</h3>
      <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
        {parseApiError(error).message}
      </p>
      <Button variant="secondary" className="mt-4" onClick={onRetry}>
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        Retry
      </Button>
    </div>
  );
}

export function StaleRefreshNotice({
  subject,
  error,
  isRetrying,
  onRetry,
}: {
  subject: string;
  error: unknown;
  isRetrying: boolean;
  onRetry: () => void;
}) {
  return (
    <div
      role="status"
      className="flex flex-col gap-2 rounded-[var(--vms-radius-control)] border border-[var(--vms-warning)] bg-[var(--vms-warning-subtle)] px-4 py-3 text-sm text-[var(--vms-warning)] sm:flex-row sm:items-center sm:justify-between"
    >
      <p>
        Could not refresh this {subject}. Showing previously loaded details.{" "}
        {parseApiError(error).message}
      </p>
      <Button
        variant="outline"
        size="sm"
        isLoading={isRetrying}
        onClick={onRetry}
        className="shrink-0"
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        Retry
      </Button>
    </div>
  );
}

export function PageState({
  title,
  detail,
  onRetry,
}: {
  title: string;
  detail: string;
  onRetry?: () => void;
}) {
  return (
    <section
      role={onRetry ? "alert" : "alert"}
      className="rounded-lg border border-[var(--vms-line)] bg-white p-6 text-center shadow-[0_1px_2px_rgba(15,27,49,0.04)]"
    >
      <AlertCircle className="mx-auto h-6 w-6 text-[var(--vms-ink-muted)]" />
      <h1 className="mt-3 text-base font-semibold">{title}</h1>
      <p className="mx-auto mt-1 max-w-lg text-sm leading-6 text-[var(--vms-ink-muted)]">
        {detail}
      </p>
      {onRetry ? (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </section>
  );
}

export function PageSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-4" role="status">
      <span className="sr-only">{label}</span>
      <div className="h-24 animate-pulse motion-reduce:animate-none rounded-lg bg-[var(--vms-surface-subtle)]" />
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="h-24 animate-pulse motion-reduce:animate-none rounded-lg bg-[var(--vms-surface-subtle)]"
          />
        ))}
      </div>
      <div className="h-72 animate-pulse motion-reduce:animate-none rounded-lg bg-[var(--vms-surface-subtle)]" />
    </div>
  );
}

export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[var(--vms-line)] px-4" role="status">
      <span className="sr-only">Loading charge rows</span>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="h-14 animate-pulse motion-reduce:animate-none py-3"
        >
          <div className="h-full rounded bg-[var(--vms-surface-subtle)]" />
        </div>
      ))}
    </div>
  );
}
