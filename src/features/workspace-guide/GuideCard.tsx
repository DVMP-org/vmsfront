"use client";

import Link from "next/link";
import { ArrowRight, X } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

/** Shared surface so the wizard and page guides read as one guide system. */
export const GUIDE_CARD_SURFACE =
  "rounded-[14px] border border-[var(--vms-line)] bg-[var(--vms-surface)] text-[var(--vms-ink)] shadow-[var(--vms-shadow-overlay)]";

export function GuideHeader({
  step,
  total,
  onClose,
}: {
  step: number;
  total: number;
  onClose: () => void;
}) {
  return (
    <header className="flex shrink-0 items-start justify-between gap-3 px-5 pt-5 sm:px-6">
      <div className="flex items-center gap-2.5 pt-1.5">
        <span className="flex items-center gap-1" aria-hidden="true">
          {Array.from({ length: total }, (_, index) => (
            <span
              key={index}
              className={cn(
                "h-1 w-5 rounded-full transition-colors duration-[var(--vms-motion)]",
                index <= step
                  ? "bg-[var(--vms-ink)]"
                  : "bg-[var(--vms-line-strong)]",
              )}
            />
          ))}
        </span>
        <span
          className="text-xs font-medium tabular-nums text-[var(--vms-ink-muted)]"
          aria-live="polite"
        >
          Step {step + 1} of {total}
        </span>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close guide"
        className="-mr-1.5 -mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-[var(--vms-radius-control)] text-[var(--vms-ink-muted)] transition-colors hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </header>
  );
}

export function GuideTitle({
  titleId,
  descriptionId,
  eyebrow,
  eyebrowId,
  title,
  description,
  className,
}: {
  titleId: string;
  descriptionId: string;
  eyebrow?: string;
  eyebrowId?: string;
  title: string;
  description: string;
  className?: string;
}) {
  return (
    <div className={cn("shrink-0 px-5 pb-4 pt-3 sm:px-6", className)}>
      {eyebrow ? (
        <p
          id={eyebrowId}
          className="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]"
        >
          {eyebrow}
        </p>
      ) : null}
      <h2
        id={titleId}
        className="text-xl font-semibold leading-7 tracking-[-0.02em]"
      >
        {title}
      </h2>
      <p
        id={descriptionId}
        className="mt-1.5 text-sm leading-6 text-[var(--vms-ink-muted)]"
      >
        {description}
      </p>
    </div>
  );
}

export function GuideFooter({
  skipLabel,
  onSkip,
  onBack,
  onNext,
  nextHref,
  onDone,
  last,
}: {
  skipLabel?: string | null;
  onSkip?: () => void;
  onBack?: () => void;
  onNext?: () => void;
  nextHref?: string;
  onDone?: () => void;
  last: boolean;
}) {
  return (
    <footer className="flex shrink-0 items-center justify-between gap-3 px-5 pb-5 pt-4 sm:px-6">
      <div className="min-w-0">
        {skipLabel && onSkip ? (
          <button
            type="button"
            onClick={onSkip}
            className="rounded-[var(--vms-radius-control)] px-1 py-1 text-sm text-[var(--vms-ink-muted)] transition-colors hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            {skipLabel}
          </button>
        ) : null}
      </div>
      <div className="flex items-center gap-2">
        {onBack ? (
          <Button type="button" variant="ghost" size="sm" onClick={onBack}>
            Back
          </Button>
        ) : null}
        {last ? (
          <Button type="button" size="sm" onClick={onDone}>
            Done
          </Button>
        ) : nextHref ? (
          <Button asChild size="sm">
            <Link href={nextHref} onClick={onNext}>
              Next
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        ) : (
          <Button type="button" size="sm" onClick={onNext}>
            Next
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>
    </footer>
  );
}
