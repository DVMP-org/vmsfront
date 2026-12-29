"use client";

import Link from "next/link";
import { ArrowRight, FileSignature } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { formatMoney } from "@/lib/currency";
import { formatDate, formatDateRange } from "@/lib/datetime";
import { titleCase } from "@/lib/strings";

import { cadenceLabel } from "./cadence";
import { leaseStep } from "./lease-summary";
import { useLeaseAgreements } from "./queries";
import { StatusPill } from "./ui";

/**
 * A single agreement strip for the workspace home.
 *
 * It carries the rent/term summary and the next action without taking over the
 * page. Opening it goes to the lease workspace for cadence selection,
 * activation and the full record.
 */
export function LeaseSummaryCard({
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
      <section className="rounded-2xl border border-[var(--vms-line)] bg-white px-5 py-4 shadow-sm sm:px-6">
        <div
          className="flex items-center gap-3"
          role="status"
          aria-label="Loading lease summary"
        >
          <div className="size-10 animate-pulse motion-reduce:animate-none rounded-lg bg-[var(--vms-surface-subtle)]" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3 w-24 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
            <div className="h-4 w-2/3 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
          </div>
        </div>
      </section>
    );
  }

  if (agreements.isError) {
    return (
      <section className="rounded-2xl border border-[var(--vms-line)] bg-white px-5 py-4 shadow-sm sm:px-6">
        <h2 className="text-sm font-semibold">Agreement</h2>
        <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
          Agreement details are unavailable right now.
        </p>
      </section>
    );
  }

  if (!leases.length) {
    return (
      <section className="rounded-2xl border border-[var(--vms-line)] bg-white px-5 py-4 shadow-sm sm:px-6">
        <h2 className="text-sm font-semibold">Agreement</h2>
        <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
          No agreement is on file for this Place yet.
        </p>
      </section>
    );
  }

  const lease =
    leases.find((item) => item.status === "pending_signature") ??
    leases.find(
      (item) => item.status === "active" || item.status === "expiring",
    ) ??
    leases[0];
  const step = leaseStep(lease);
  const term = lease.ends_at
    ? formatDateRange(lease.starts_at, lease.ends_at)
    : `${formatDate(lease.starts_at)} · open ended`;
  const rent = lease.rent_amount
    ? `${formatMoney(lease.rent_amount, lease.currency)} for the term${
        lease.rent_cadence
          ? ` · billed ${cadenceLabel(lease.rent_cadence).toLowerCase()}`
          : ""
      }`
    : "Rent not set";
  const cta = step.key === "active" ? "View lease" : "Review agreement";

  return (
    <section className="rounded-2xl border border-[var(--vms-line)] bg-white px-5 py-4 shadow-sm sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[var(--vms-coral-soft)] text-[var(--vms-coral)]">
            <FileSignature aria-hidden className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--vms-ink-muted)]">
              Agreement
            </h2>
            <p className="mt-0.5 truncate text-sm font-semibold text-[var(--vms-ink)]">
              {titleCase(lease.kind)} agreement
              {lease.reference ? ` · ${lease.reference}` : ""}
            </p>
            <p className="mt-0.5 truncate text-xs text-[var(--vms-ink-muted)]">
              {rent} · {term}
            </p>
            <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-[var(--vms-ink-muted)]">
              {step.detail}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <StatusPill status={lease.status} />
          <Button asChild size="sm" variant="outline">
            <Link href={`/workspace/${placeId}/lease`}>
              {cta}
              <ArrowRight aria-hidden className="size-3.5" />
            </Link>
          </Button>
        </div>
      </div>
      {leases.length > 1 ? (
        <p className="mt-2 border-t border-[var(--vms-line)] pt-2 text-xs text-[var(--vms-ink-muted)]">
          {leases.length} agreements on this Place.{" "}
          <Link
            href={`/workspace/${placeId}/lease`}
            className="font-semibold text-[var(--vms-ink)] underline-offset-2 hover:underline"
          >
            View all
          </Link>
        </p>
      ) : null}
    </section>
  );
}
