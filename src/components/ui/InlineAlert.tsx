import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";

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
  className,
}: {
  tone?: InlineAlertTone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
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
    </div>
  );
}
