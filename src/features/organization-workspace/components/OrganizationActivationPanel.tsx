"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { formatDate } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";

import type { OrganizationActivation } from "../api";
import {
  activationCount,
  activationNextStep,
  activationProgress,
  activationStep,
} from "../lib";
import { SectionHeading, SurfaceCard } from "./organization-ui";

/**
 * First-value progress for the organization.
 *
 * The milestones are measured by the server from committed records, so this
 * panel never asks the organization to report its own progress. The human
 * sentence for each machine key comes from `activationStep`, keeping the copy
 * in one place.
 */
export function OrganizationActivationPanel({
  activation,
  isLoading = false,
  error,
  onRetry,
}: {
  activation?: OrganizationActivation;
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
}) {
  const heading = (
    <SectionHeading
      title="Activation"
      description="The first-value steps this organization has actually reached."
      action={
        activation ? (
          <Badge
            variant={
              activation.completed === activation.total ? "success" : "neutral"
            }
          >
            {activation.completed} of {activation.total}
          </Badge>
        ) : null
      }
    />
  );

  if (error) {
    return (
      <SurfaceCard>
        {heading}
        <div className="px-4 py-3 sm:px-5">
          <InlineAlert
            tone="warning"
            title="Activation is unavailable"
            action={
              onRetry ? (
                <Button size="sm" variant="outline" onClick={onRetry}>
                  Retry
                </Button>
              ) : null
            }
          >
            {parseApiError(error).message}
          </InlineAlert>
        </div>
      </SurfaceCard>
    );
  }

  if (isLoading || !activation) {
    return (
      <SurfaceCard>
        {heading}
        <div role="status" className="space-y-3 px-4 py-4 sm:px-5">
          <span className="sr-only">Loading activation</span>
          <div className="h-2 w-full animate-pulse motion-reduce:animate-none rounded-full bg-[var(--vms-surface-subtle)]" />
          <div className="h-14 w-full animate-pulse motion-reduce:animate-none rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)]" />
          <div className="h-24 w-full animate-pulse motion-reduce:animate-none rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)]" />
        </div>
      </SurfaceCard>
    );
  }

  const nextStep = activationNextStep(activation);
  // A payload without milestones still renders the summary instead of taking
  // the organization surface down through the app-level error boundary.
  const milestones = activation.milestones ?? [];
  const percent =
    activation.total > 0
      ? Math.round((activation.completed / activation.total) * 100)
      : 0;

  return (
    <SurfaceCard>
      {heading}
      <div className="space-y-3 px-4 py-3.5 sm:px-5">
        <div>
          <div
            role="progressbar"
            aria-label="Activation progress"
            aria-valuemin={0}
            aria-valuemax={activation.total}
            aria-valuenow={activation.completed}
            aria-valuetext={activationProgress(activation)}
            className="h-2 w-full overflow-hidden rounded-full bg-[var(--vms-surface-subtle)]"
          >
            <div
              className="h-full rounded-full bg-[var(--vms-ink)] transition-[width] motion-reduce:transition-none"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="mt-2 text-xs leading-5 text-[var(--vms-ink-muted)]">
            {activationProgress(activation)}
          </p>
        </div>

        {nextStep ? (
          <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
              Next step
            </p>
            <p className="mt-1 text-[13px] font-semibold text-[var(--vms-ink)]">
              {nextStep.label}
            </p>
            <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
              {nextStep.description}
            </p>
            <Button size="sm" variant="outline" asChild className="mt-2">
              <Link href={nextStep.action.href}>
                {nextStep.action.label}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        ) : (
          <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-3">
            <p className="text-[13px] font-semibold text-[var(--vms-ink)]">
              Every step is complete
            </p>
            <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
              This organization has reached all {activation.total} first-value
              steps.
            </p>
          </div>
        )}
      </div>

      <ol className="divide-y divide-[var(--vms-line)] border-t border-[var(--vms-line)]">
        {milestones.map((milestone) => {
          const step = activationStep(milestone.key);
          const isNext = milestone.key === nextStep?.key;
          return (
            <li
              key={milestone.key}
              className="flex items-start gap-3 px-4 py-2.5 sm:px-5"
            >
              {milestone.complete ? (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vms-success)]"
                  aria-hidden="true"
                />
              ) : (
                <Circle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vms-ink-muted)]"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium leading-5 text-[var(--vms-ink)]">
                  {step.label}
                </p>
                <p className="mt-0.5 text-[11px] leading-4 text-[var(--vms-ink-muted)]">
                  {milestone.complete
                    ? [
                        activationCount(milestone.count, step.unit),
                        milestone.first_at
                          ? `first reached ${formatDate(milestone.first_at)}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : "Not reached yet"}
                </p>
              </div>
              {isNext ? (
                <Badge variant="warning">Next</Badge>
              ) : milestone.complete ? (
                <Badge variant="success">Done</Badge>
              ) : null}
            </li>
          );
        })}
      </ol>
    </SurfaceCard>
  );
}
