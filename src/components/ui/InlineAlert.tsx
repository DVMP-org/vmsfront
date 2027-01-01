import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide-react";

import { cn } from "@/lib/utils";

export type InlineAlertTone = "info" | "success" | "warning" | "danger";

const toneClasses: Record<InlineAlertTone, string> = {
  info: "border-[color-mix(in_srgb,var(--vms-info)_24%,var(--vms-line))] bg-[var(--vms-surface)]",
  success:
    "border-[color-mix(in_srgb,var(--vms-success)_24%,var(--vms-line))] bg-[var(--vms-surface)]",
  warning:
    "border-[color-mix(in_srgb,var(--vms-warning)_30%,var(--vms-line))] bg-[var(--vms-surface)]",
  danger:
    "border-[color-mix(in_srgb,var(--vms-danger)_24%,var(--vms-line))] bg-[var(--vms-surface)]",
};

const iconToneClasses: Record<InlineAlertTone, string> = {
  info: "text-[var(--vms-info)]",
  success: "text-[var(--vms-success)]",
  warning: "text-[var(--vms-warning)]",
  danger: "text-[var(--vms-danger)]",
};

const icons = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleAlert,
} as const;

export function InlineAlert({
  tone = "info",
  title,
  children,
  action,
  onDismiss,
  dismissLabel = "Dismiss notification",
  className,
}: {
  tone?: InlineAlertTone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
}) {
  const Icon = icons[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-[var(--vms-radius-surface)] border px-4 py-3 text-sm",
        toneClasses[tone],
        className,
      )}
    >
      <Icon
        className={cn("mt-0.5 h-4 w-4 shrink-0", iconToneClasses[tone])}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        {title ? (
          <p className="font-semibold text-[var(--vms-ink)]">{title}</p>
        ) : null}
        {children ? (
          <div
            className={cn(
              "leading-5 text-[var(--vms-ink-muted)]",
              title && "mt-0.5",
            )}
          >
            {children}
          </div>
        ) : null}
      </div>
      {action ? (
        <div className="shrink-0 max-sm:w-full max-sm:pl-7 [&_button]:max-sm:w-full">
          {action}
        </div>
      ) : null}
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className="-mr-2 -mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--vms-ink-muted)] transition-colors hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
