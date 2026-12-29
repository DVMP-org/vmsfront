"use client";

import { useId, type ReactNode } from "react";
import { CircleAlert, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

type RequestErrorTone = "danger" | "warning";

const toneStyles: Record<
  RequestErrorTone,
  { icon: string; surface: string; eyebrow: string }
> = {
  danger: {
    icon: "text-[var(--vms-danger)]",
    surface:
      "border-[color-mix(in_srgb,var(--vms-danger)_24%,var(--vms-line))] bg-[var(--vms-surface)]",
    eyebrow: "text-[var(--vms-danger)]",
  },
  warning: {
    icon: "text-[var(--vms-warning)]",
    surface:
      "border-[color-mix(in_srgb,var(--vms-warning)_35%,var(--vms-line))] bg-[var(--vms-surface)]",
    eyebrow: "text-[var(--vms-warning)]",
  },
};

export function RequestErrorState({
  title,
  description,
  onRetry,
  isRetrying = false,
  retryLabel = "Retry",
  tone = "danger",
  variant = "inline",
  secondaryAction,
  className,
}: {
  title: string;
  description: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  retryLabel?: string;
  tone?: RequestErrorTone;
  variant?: "inline" | "blocking";
  secondaryAction?: ReactNode;
  className?: string;
}) {
  const styles = toneStyles[tone];
  const role = variant === "blocking" || tone === "danger" ? "alert" : "status";
  const titleId = useId();

  if (variant === "blocking") {
    return (
      <section
        role={role}
        aria-labelledby={titleId}
        className={cn(
          "flex min-h-[min(58vh,620px)] items-center justify-center px-4 py-10",
          className,
        )}
      >
        <div
          className={cn(
            "w-full max-w-xl rounded-[var(--vms-radius-surface)] border p-6 shadow-sm sm:p-8",
            styles.surface,
          )}
        >
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--vms-surface-subtle)]">
              <CircleAlert
                className={cn("h-5 w-5", styles.icon)}
                aria-hidden="true"
              />
            </span>
            <div className="min-w-0 pt-0.5">
              <p
                className={cn(
                  "text-xs font-semibold uppercase tracking-[0.08em]",
                  styles.eyebrow,
                )}
              >
                Temporary access issue
              </p>
              <h1
                id={titleId}
                className="mt-1 text-lg font-semibold tracking-tight text-[var(--vms-ink)] sm:text-xl"
              >
                {title}
              </h1>
              <p className="mt-2 max-w-lg text-sm leading-6 text-[var(--vms-ink-muted)]">
                {description}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                {onRetry ? (
                  <Button
                    onClick={onRetry}
                    isLoading={isRetrying}
                    loadingLabel="Checking access…"
                  >
                    {!isRetrying ? (
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    ) : null}
                    {retryLabel}
                  </Button>
                ) : null}
                {secondaryAction}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div
      role={role}
      aria-labelledby={titleId}
      className={cn(
        "flex flex-col gap-3 rounded-[var(--vms-radius-surface)] border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-5",
        styles.surface,
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <CircleAlert
          className={cn("mt-0.5 h-4 w-4 shrink-0", styles.icon)}
          aria-hidden="true"
        />
        <div className="min-w-0">
          <h2
            id={titleId}
            className="text-sm font-semibold text-[var(--vms-ink)]"
          >
            {title}
          </h2>
          <p className="mt-0.5 text-sm leading-5 text-[var(--vms-ink-muted)]">
            {description}
          </p>
        </div>
      </div>
      {onRetry || secondaryAction ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2 pl-7 sm:pl-0">
          {secondaryAction}
          {onRetry ? (
            <Button
              variant="outline"
              size="sm"
              onClick={onRetry}
              isLoading={isRetrying}
              loadingLabel="Retrying…"
            >
              {!isRetrying ? (
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              ) : null}
              {retryLabel}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
