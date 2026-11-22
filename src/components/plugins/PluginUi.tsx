import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type NoticeTone = "info" | "success" | "warning" | "danger";

const noticeTone: Record<NoticeTone, string> = {
  info: "border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] text-[var(--vms-ink)]",
  success:
    "border-[color-mix(in_srgb,var(--vms-success)_32%,white)] bg-[var(--vms-success-subtle)] text-[var(--vms-success)]",
  warning:
    "border-[color-mix(in_srgb,var(--vms-warning)_32%,white)] bg-[var(--vms-warning-subtle)] text-[var(--vms-warning)]",
  danger:
    "border-[color-mix(in_srgb,var(--vms-danger)_32%,white)] bg-[var(--vms-danger-subtle)] text-[var(--vms-danger)]",
};

export function PluginNotice({
  tone = "info",
  title,
  children,
  action,
}: {
  tone?: NoticeTone;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-3 rounded-[var(--vms-radius-surface)] border p-4 sm:flex-row sm:items-start sm:justify-between",
        noticeTone[tone],
      )}
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        {children ? (
          <div className="mt-1 text-sm leading-5 opacity-90">{children}</div>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </section>
  );
}
