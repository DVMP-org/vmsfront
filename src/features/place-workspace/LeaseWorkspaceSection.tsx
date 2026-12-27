"use client";

import Link from "next/link";
import { Check, FileSignature } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { formatMoney } from "@/lib/currency";
import { formatDate, formatDateRange } from "@/lib/datetime";
import { titleCase } from "@/lib/strings";
import { cn } from "@/lib/utils";
import { parseApiError } from "@/lib/error-utils";

import { AgreementCard } from "./AgreementCard";
import { cadenceLabel } from "./cadence";
import { leaseStep, type LeaseStepKey } from "./lease-summary";
import { useLeaseAgreements } from "./queries";
import { EmptyRow, StatusPill } from "./ui";

const stages: Array<{ stage: number; label: string }> = [
  { stage: 1, label: "Review terms" },
  { stage: 2, label: "Choose cadence" },
  { stage: 3, label: "Activate lease" },
  { stage: 4, label: "Lease details" },
];

function stageLabel(stage: number, stepKey: LeaseStepKey) {
  if (stage === 2 && stepKey === "documents") return "Acknowledge documents";
  return stages.find((item) => item.stage === stage)?.label ?? "";
}

/**
 * The tenant's lease workspace.
 *
 * Reviewing the offer, choosing a cadence and activating all happen here; once
 * active the same page is the durable lease record. The home strip links here.
 */
export function LeaseWorkspaceSection({
  placeId,
  partyId,
}: {
  placeId: string;
  partyId: string;
}) {
  const agreements = useLeaseAgreements(placeId, partyId);
  const leases = agreements.data?.items ?? [];

  if (agreements.isPending && !agreements.data) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading lease">
        <div className="h-44 animate-pulse motion-reduce:animate-none rounded-2xl border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)]" />
        <div className="h-32 animate-pulse motion-reduce:animate-none rounded-2xl border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)]" />
      </div>
    );
  }

  if (agreements.isError && !agreements.data) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--vms-warning-accent)] bg-[var(--vms-warning-subtle)] px-4 py-3 text-sm text-[var(--vms-ink)]"
      >
        <p className="min-w-0">
          Your lease could not be loaded.{" "}
          {parseApiError(agreements.error).message}
        </p>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void agreements.refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }

  if (!leases.length) {
    return (
      <div className="space-y-4">
        {agreements.isError ? (
          <InlineAlert
            tone="warning"
            title="Lease refresh failed"
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => void agreements.refetch()}
              >
                Retry
              </Button>
            }
          >
            {parseApiError(agreements.error).message}
          </InlineAlert>
        ) : null}
        <div className="rounded-2xl border border-[var(--vms-line)] bg-white p-2">
          <EmptyRow
            icon={FileSignature}
            title="No lease on file"
            description="When the office issues your lease, it will appear here for review and activation."
            action={
              <Button asChild variant="outline" size="sm">
                <Link href={`/workspace/${placeId}`}>Back to home</Link>
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  const primary =
    leases.find((item) => item.status === "pending_signature") ??
    leases.find(
      (item) => item.status === "active" || item.status === "expiring",
    ) ??
    leases[0];
  const step = leaseStep(primary);
  const term = primary.ends_at
    ? formatDateRange(primary.starts_at, primary.ends_at)
    : `${formatDate(primary.starts_at)} · open ended`;

  return (
    <div className="space-y-5">
      {agreements.isError ? (
        <InlineAlert
          tone="warning"
          title="Showing the latest available lease"
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => void agreements.refetch()}
            >
              Retry
            </Button>
          }
        >
          {parseApiError(agreements.error).message}
        </InlineAlert>
      ) : null}
      <section
        aria-labelledby="lease-workspace-summary-heading"
        className="overflow-hidden rounded-2xl border border-[var(--vms-line)] bg-white shadow-sm"
      >
        <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-6">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--vms-ink-muted)]">
              Your lease
            </p>
            <h2
              id="lease-workspace-summary-heading"
              className="mt-1 flex min-w-0 items-center gap-2 text-xl font-semibold tracking-[-0.025em] text-[var(--vms-ink)]"
            >
              <FileSignature
                aria-hidden
                className="size-5 shrink-0 text-[var(--vms-ink-muted)]"
              />
              <span className="truncate">
                {titleCase(primary.kind)} ·{" "}
                {primary.reference ?? "Agreement"}
              </span>
            </h2>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              {primary.rent_cadence
                ? `${formatMoney(primary.rent_amount, primary.currency)} for the term · billed ${cadenceLabel(
                    primary.rent_cadence,
                  ).toLowerCase()}`
                : term}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <StatusPill status={primary.status} />
            <Button asChild variant="outline" size="sm">
              <Link href={`/workspace/${placeId}`}>Back to home</Link>
            </Button>
          </div>
        </div>

        <div className="grid border-t border-[var(--vms-line)] sm:grid-cols-3">
          <div className="border-b border-[var(--vms-line)] px-5 py-4 sm:border-b-0 sm:border-r sm:px-6">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
              Rent
            </p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--vms-ink)]">
              {primary.rent_amount != null
                ? formatMoney(primary.rent_amount, primary.currency)
                : "Not set"}
            </p>
            <p className="text-xs text-[var(--vms-ink-muted)]">
              {primary.rent_cadence
                ? `for the term · billed ${cadenceLabel(primary.rent_cadence).toLowerCase()}`
                : "Cadence not set"}
            </p>
          </div>
          <div className="border-b border-[var(--vms-line)] px-5 py-4 sm:border-b-0 sm:border-r sm:px-6">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
              Term
            </p>
            <p className="mt-1 text-sm font-semibold leading-5 text-[var(--vms-ink)]">
              {term}
            </p>
            <p className="text-xs text-[var(--vms-ink-muted)]">
              {primary.notice_days} days notice
            </p>
          </div>
          <div className="px-5 py-4 sm:px-6">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
              Next step
            </p>
            <p className="mt-1 text-sm font-semibold leading-5 text-[var(--vms-ink)]">
              {step.label}
            </p>
            <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
              {step.detail}
            </p>
          </div>
        </div>
      </section>

      <ol
        aria-label="Lease progress"
        className="grid gap-2 sm:grid-cols-4"
      >
        {stages.map((stage) => {
          const complete = stage.stage < step.stage;
          const current = stage.stage === step.stage;
          return (
            <li
              key={stage.stage}
              aria-current={current ? "step" : undefined}
              className={cn(
                "flex min-h-14 items-center gap-2.5 rounded-xl border px-3 py-2.5",
                current
                  ? "border-[var(--vms-active-accent)] bg-[var(--vms-coral-soft)]"
                  : complete
                    ? "border-[var(--vms-line)] bg-white"
                    : "border-[var(--vms-line)] bg-[var(--vms-surface-subtle)]",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold",
                  current
                    ? "bg-[var(--vms-active-accent)] text-white"
                    : complete
                      ? "bg-[var(--vms-success)] text-white"
                      : "bg-white text-[var(--vms-ink-muted)] ring-1 ring-[var(--vms-line)]",
                )}
              >
                {complete ? <Check className="size-3.5" /> : stage.stage}
              </span>
              <span
                className={cn(
                  "min-w-0 text-xs font-semibold leading-4",
                  current || complete
                    ? "text-[var(--vms-ink)]"
                    : "text-[var(--vms-ink-muted)]",
                )}
              >
                {stageLabel(stage.stage, step.key)}
              </span>
            </li>
          );
        })}
      </ol>

      <AgreementCard
        placeId={placeId}
        partyId={partyId}
        alwaysExpanded
      />
    </div>
  );
}
