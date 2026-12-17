import Link from "next/link";
import { ReportPanel } from "@/features/dashboard/DashboardPrimitives";

export { ReportPanel };

export function PanelSkeleton({ rows }: { rows: number }) {
  return (
    <div role="status" aria-label="Loading panel" className="space-y-2.5">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="h-8 animate-pulse rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

export function EmptyRow({
  message,
  href,
  label,
}: {
  message: string;
  href?: string;
  label?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] px-3 py-3 text-sm text-[var(--vms-ink-muted)]">
      <span>{message}</span>
      {href && label ? (
        <Link
          href={href}
          className="text-xs font-semibold text-[var(--vms-ink)] underline-offset-4 hover:underline"
        >
          {label}
        </Link>
      ) : null}
    </div>
  );
}

export function Stat({
  label,
  value,
  attention = false,
}: {
  label: string;
  value: number | string;
  attention?: boolean;
}) {
  return (
    <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
        {label}
      </p>
      <p
        className={
          attention
            ? "mt-1 text-2xl font-semibold tabular-nums text-[var(--vms-warning)]"
            : "mt-1 text-2xl font-semibold tabular-nums"
        }
      >
        {value}
      </p>
    </div>
  );
}
