"use client";

import { BadgeCheck } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { attachmentUrl } from "@/features/files/api";
import { formatMoney } from "@/lib/currency";
import { formatDate, formatDateRange } from "@/lib/datetime";
import { titleCase } from "@/lib/strings";

import type { LeaseAgreement } from "./api";
import {
  useAcceptLease,
  useAcknowledgeLeaseDocument,
  useLeaseAgreements,
} from "./queries";
import { SectionCard, StatusPill } from "./ui";

function cadence(value: string | null): string {
  return value ? titleCase(value) : "";
}

function LeaseTerms({ lease }: { lease: LeaseAgreement }) {
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      <div className="flex items-baseline justify-between gap-3 sm:block">
        <dt className="text-xs text-[var(--vms-ink-muted)]">Term</dt>
        <dd className="text-[var(--vms-ink)]">
          {lease.ends_at
            ? formatDateRange(lease.starts_at, lease.ends_at)
            : `${formatDate(lease.starts_at)} · open ended`}
        </dd>
      </div>
      <div className="flex items-baseline justify-between gap-3 sm:block">
        <dt className="text-xs text-[var(--vms-ink-muted)]">Rent</dt>
        <dd className="text-[var(--vms-ink)]">
          {lease.rent_amount
            ? `${formatMoney(lease.rent_amount, lease.currency)} ${cadence(
                lease.rent_cadence,
              ).toLowerCase()}`
            : "Not set"}
        </dd>
      </div>
      {lease.deposit_amount ? (
        <div className="flex items-baseline justify-between gap-3 sm:block">
          <dt className="text-xs text-[var(--vms-ink-muted)]">Deposit</dt>
          <dd className="text-[var(--vms-ink)]">
            {formatMoney(lease.deposit_amount, lease.currency)}
          </dd>
        </div>
      ) : null}
      <div className="flex items-baseline justify-between gap-3 sm:block">
        <dt className="text-xs text-[var(--vms-ink-muted)]">Notice</dt>
        <dd className="text-[var(--vms-ink)]">{lease.notice_days} days</dd>
      </div>
    </dl>
  );
}

function PlanLines({ lease }: { lease: LeaseAgreement }) {
  if (lease.charge_lines.length === 0) return null;
  return (
    <ul className="mt-3 divide-y divide-[var(--vms-line)] rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)]">
      {lease.charge_lines.map((line) => (
        <li
          key={line.id}
          className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
        >
          <span className="min-w-0">
            <span className="block truncate text-[var(--vms-ink)]">
              {line.name}
            </span>
            <span className="text-xs text-[var(--vms-ink-muted)]">
              {cadence(line.recurrence)}
            </span>
          </span>
          <span className="whitespace-nowrap tabular-nums text-[var(--vms-ink)]">
            {formatMoney(line.amount, line.currency)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function LeaseDocuments({
  lease,
  placeId,
  partyId,
}: {
  lease: LeaseAgreement;
  placeId: string;
  partyId: string;
}) {
  const acknowledge = useAcknowledgeLeaseDocument(placeId, partyId, lease.id);
  if (!lease.documents?.length) return null;
  return (
    <section className="mt-3 border-t border-[var(--vms-line)] pt-3">
      <h3 className="text-xs font-semibold text-[var(--vms-ink-muted)]">
        Agreement documents
      </h3>
      <ul className="mt-1 space-y-2">
        {lease.documents.map((document) => (
          <li key={document.id} className="flex flex-wrap items-center justify-between gap-2">
            <a
              href={attachmentUrl(document.url) ?? undefined}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium text-[var(--vms-action)] underline-offset-2 hover:underline"
            >
              {document.title}
            </a>
            {document.requires_acknowledgement ? (
              document.acknowledged_at ? (
                <span className="text-xs text-[var(--vms-success)]">Acknowledged</span>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={acknowledge.isPending}
                  onClick={() => acknowledge.mutate(document.id)}
                >
                  {acknowledge.isPending ? "Saving…" : "Acknowledge"}
                </Button>
              )
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The tenant's agreement for this Place, and their acknowledgement of it.
 *
 * A pending offer is reviewed here before an administrator activates it and
 * starts billing. Previously activated leases retain their acknowledgement
 * affordance for the historical flow.
 */
export function AgreementCard({
  placeId,
  partyId,
}: {
  placeId: string;
  partyId: string;
}) {
  const agreements = useLeaseAgreements(placeId, partyId);
  const accept = useAcceptLease(placeId, partyId);
  const leases = agreements.data?.items ?? [];

  if (agreements.isError || leases.length === 0) return null;

  return (
    <SectionCard
      title="Your agreement"
      description="Review lease terms and required documents here. Charges appear on My charges after the Site confirms the accepted lease."
    >
      <ul className="space-y-4">
        {leases.map((lease) => {
          const acknowledged = Boolean(lease.accepted_at);
          const requiredDocumentsAcknowledged = (lease.documents ?? []).every(
            (document) =>
              !document.requires_acknowledgement ||
              Boolean(document.acknowledged_at),
          );
          return (
            <li
              key={lease.id}
              className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] p-3"
            >
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <StatusPill status={lease.status} />
                <span className="text-xs text-[var(--vms-ink-muted)]">
                  {lease.reference ?? titleCase(lease.kind)}
                </span>
              </div>

              <LeaseTerms lease={lease} />
              <PlanLines lease={lease} />
              <LeaseDocuments lease={lease} placeId={placeId} partyId={partyId} />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                {acknowledged ? (
                  <p className="flex items-center gap-1.5 text-xs text-[var(--vms-ink-muted)]">
                    <BadgeCheck
                      aria-hidden
                      className="h-3.5 w-3.5 text-[var(--vms-success)]"
                    />
                    You accepted these terms on {formatDate(lease.accepted_at!)}
                  </p>
                ) : (
                  <p className="text-xs text-[var(--vms-ink-muted)]">
                    {lease.status === "pending_signature"
                      ? requiredDocumentsAcknowledged
                        ? "A Site administrator will confirm the lease after you accept."
                        : "Acknowledge each required document before accepting the lease."
                      : "Let the office know you have seen these terms."}
                  </p>
                )}
                {!acknowledged &&
                (lease.status === "pending_signature" ||
                  lease.status === "active" ||
                  lease.status === "expiring") ? (
                  <Button
                    size="sm"
                    onClick={() => accept.mutate(lease.id)}
                    disabled={
                      accept.isPending ||
                      (lease.status === "pending_signature" &&
                        !requiredDocumentsAcknowledged)
                    }
                  >
                    {accept.isPending
                      ? "Saving…"
                      : lease.status === "pending_signature"
                        ? "Accept lease"
                        : "Accept terms"}
                  </Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
}
