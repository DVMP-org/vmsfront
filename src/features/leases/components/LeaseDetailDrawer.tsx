"use client";

import { useState } from "react";
import {
  BadgeCheck,
  FileSignature,
  FileText,
  Receipt,
  ShieldAlert,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { FinancialBarChart, type FinancialBarPoint } from "@/components/ui/FinancialBarChart";
import { SlideOver } from "@/components/ui/SlideOver";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatMoney } from "@/lib/currency";
import { formatDate } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { attachmentUrl } from "@/features/files/api";

import type { Lease } from "../api";
import {
  cadenceLabel,
  leaseAttentionReasons,
  leaseExpiryCopy,
  leaseKindLabel,
  leaseStatusLabel,
  leaseStatusTone,
  leaseTermLabel,
  leaseTermMonths,
} from "../lib";
import {
  useActivateLease,
  useLeasePlan,
  useSendLeaseForAcceptance,
} from "../queries";
import { LeasePlanSummary } from "./LeasePlanSummary";

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
        {label}
      </dt>
      <dd className="text-right text-sm text-[var(--vms-ink)]">{value}</dd>
    </div>
  );
}

/**
 * One lease in full, including what confirming it will do.
 *
 * The confirmation panel is the point of this screen: it names every charge
 * that will be created, says whether each one reuses a Site definition or
 * creates a new one, and shows the installment window. Nothing is written until
 * the operator presses confirm.
 */
export function LeaseDetailDrawer({
  isOpen,
  onClose,
  siteId,
  lease,
  placeLeaseable,
  siteTimezone,
  onEdit,
  onTerminate,
  onRenew,
  renewalPending = false,
  canRenew = true,
}: {
  isOpen: boolean;
  onClose: () => void;
  siteId?: string | null;
  lease: Lease | null;
  placeLeaseable?: boolean;
  siteTimezone?: string | null;
  onEdit: (lease: Lease) => void;
  onTerminate: (lease: Lease) => void;
  onRenew: (lease: Lease) => void;
  renewalPending?: boolean;
  canRenew?: boolean;
}) {
  const [reviewing, setReviewing] = useState(false);
  const activate = useActivateLease(siteId);
  const send = useSendLeaseForAcceptance(siteId);
  const plan = useLeasePlan(siteId, lease?.id, isOpen && reviewing);

  if (!lease) return null;

  const isDraft = lease.status === "draft";
  const awaitingParty =
    lease.status === "pending_signature" && !lease.accepted_at;
  const confirmable =
    lease.status === "pending_signature" && Boolean(lease.accepted_at);
  const expiry = leaseExpiryCopy(lease, new Date(), siteTimezone);
  const attention = leaseAttentionReasons(lease, new Date(), siteTimezone);
  const chargeSchedulePoints = (() => {
    const groups = new Map<string, FinancialBarPoint>();
    for (const line of lease.charge_lines) {
      if (line.status === "cancelled") continue;
      const key = `${line.recurrence}:${line.currency}`;
      const point = groups.get(key) ?? {
        label: `${cadenceLabel(line.recurrence)} · ${line.currency}`,
        currency: line.currency,
        primary: 0,
      };
      // The plan is read per payment: a line amount is the total for the term.
      point.primary +=
        line.installment_amount != null
          ? Number(line.installment_amount)
          : Number(line.amount);
      groups.set(key, point);
    }
    return [...groups.values()];
  })();

  function close() {
    setReviewing(false);
    activate.reset();
    send.reset();
    onClose();
  }

  return (
    <SlideOver
      isOpen={isOpen}
      onClose={close}
      title={lease.party_name ?? "Lease"}
      description={`${lease.place_name ?? "Space"} · ${leaseKindLabel(lease.kind)}`}
      size="lg"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          {canRenew &&
          !isDraft &&
          ["active", "expiring", "expired"].includes(lease.status) &&
          !lease.renewal_lease_id ? (
            <Button
              variant="secondary"
              onClick={() => onRenew(lease)}
              disabled={renewalPending}
            >
              <FileSignature className="mr-1.5 h-4 w-4" aria-hidden="true" />
              {renewalPending ? "Preparing…" : "Prepare renewal"}
            </Button>
          ) : null}
          {isDraft ? (
            <>
              <Button variant="secondary" onClick={() => onEdit(lease)}>
                Edit draft
              </Button>
              <Button
                variant="destructive-outlined"
                onClick={() => onTerminate(lease)}
              >
                Cancel draft
              </Button>
              {placeLeaseable ? (
                <Button
                  onClick={() => send.mutate(lease.id, { onSuccess: close })}
                  disabled={send.isPending}
                >
                  <FileSignature className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  {send.isPending ? "Sending…" : "Send for acceptance"}
                </Button>
              ) : placeLeaseable === false && reviewing ? (
                <Button
                  onClick={() =>
                    activate.mutate(lease.id, { onSuccess: close })
                  }
                  disabled={activate.isPending || !plan.data?.creates_assignments}
                >
                  <BadgeCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  {activate.isPending
                    ? "Confirming…"
                    : "Confirm and create charges"}
                </Button>
              ) : placeLeaseable === false ? (
                <Button onClick={() => setReviewing(true)}>
                  <FileSignature className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Review and confirm
                </Button>
              ) : (
                <Button disabled>Loading Place lease settings…</Button>
              )}
            </>
          ) : awaitingParty ? (
            <>
              <Button
                variant="destructive-outlined"
                onClick={() => onTerminate(lease)}
              >
                Withdraw offer
              </Button>
              <Button disabled>
                Waiting for Party acceptance
              </Button>
            </>
          ) : confirmable ? (
            <>
              <Button
                variant="destructive-outlined"
                onClick={() => onTerminate(lease)}
              >
                Withdraw offer
              </Button>
              {reviewing ? (
                <Button
                  onClick={() =>
                    activate.mutate(lease.id, { onSuccess: close })
                  }
                  disabled={
                    activate.isPending || !plan.data?.creates_assignments
                  }
                >
                  <BadgeCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  {activate.isPending
                    ? "Confirming…"
                    : "Confirm and create charges"}
                </Button>
              ) : (
                <Button onClick={() => setReviewing(true)}>
                  <FileSignature
                    className="mr-1.5 h-4 w-4"
                    aria-hidden="true"
                  />
                  Review and confirm
                </Button>
              )}
            </>
          ) : (
            <Button variant="secondary" onClick={close}>
              Close
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-6 pb-6">
        <section className="flex flex-wrap items-center gap-2">
          <StatusBadge tone={leaseStatusTone(lease.status)}>
            {leaseStatusLabel(lease.status)}
          </StatusBadge>
          {lease.status === "pending_signature" ? (
            <StatusBadge tone={lease.accepted_at ? "success" : "warning"}>
              {lease.accepted_at ? "Accepted by Party" : "Awaiting Party"}
            </StatusBadge>
          ) : null}
          <StatusBadge tone={expiry.tone}>{expiry.label}</StatusBadge>
          {lease.reference ? (
            <span className="text-xs text-[var(--vms-ink-muted)]">
              {lease.reference}
            </span>
          ) : null}
        </section>

        {attention.length > 0 ? (
          <ul className="space-y-1.5">
            {attention.map((reason) => (
              <li
                key={reason.id}
                className="flex items-start gap-2 text-xs text-[var(--vms-ink-muted)]"
              >
                <ShieldAlert
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vms-warning)]"
                  aria-hidden="true"
                />
                {reason.label}
              </li>
            ))}
          </ul>
        ) : null}

        <section>
          <h3 className="mb-1 text-sm font-semibold text-[var(--vms-ink)]">
            Agreement
          </h3>
          <dl className="divide-y divide-[var(--vms-line)]">
            <Row label="Term" value={leaseTermLabel(lease, siteTimezone)} />
            <Row
              label="Rent"
              value={
                lease.rent_amount
                  ? `${formatMoney(lease.rent_amount, lease.currency)} for the term${
                      lease.rent_cadence
                    ? ` · billed ${cadenceLabel(lease.rent_cadence).toLowerCase()}`
                        : ""
                    }`
                  : "Not set"
              }
            />
            <Row
              label="Deposit"
              value={
                lease.deposit_amount
                  ? formatMoney(lease.deposit_amount, lease.currency)
                  : "None"
              }
            />
            <Row label="Notice" value={`${lease.notice_days} days`} />
            <Row
              label="Signed"
              value={
                lease.signed_at
                  ? formatDate(lease.signed_at, siteTimezone)
                  : "Not signed"
              }
            />
            {lease.terminated_on ? (
              <Row
                label="Ended"
                value={`${formatDate(lease.terminated_on, siteTimezone)}${
                  lease.termination_reason
                    ? ` · ${lease.termination_reason}`
                    : ""
                }`}
              />
            ) : null}
          </dl>
        </section>

        {lease.renewed_from_id || lease.renewal_lease_id ? (
          <section>
            <h3 className="mb-1 text-sm font-semibold text-[var(--vms-ink)]">
              Renewal history
            </h3>
            <dl className="divide-y divide-[var(--vms-line)] rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] px-3">
              {lease.renewed_from_id ? (
                <Row
                  label="Renewed from"
                  value={`Agreement ${lease.renewed_from_id.slice(0, 8)}`}
                />
              ) : null}
              {lease.renewal_lease_id ? (
                <Row
                  label="Successor term"
                  value={`Agreement ${lease.renewal_lease_id.slice(0, 8)} · ${lease.renewal_lease_status ?? "in progress"}`}
                />
              ) : null}
            </dl>
          </section>
        ) : null}

        <section>
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-[var(--vms-ink)]">
            <Receipt className="h-4 w-4" aria-hidden="true" />
            Charges
          </h3>
          {chargeSchedulePoints.length ? (
            <FinancialBarChart
              title="Charge schedule by cadence"
              description="What one payment is at each cadence. A line's amount is the total for the whole term, so the cadence only decides how many payments that total becomes."
              points={chargeSchedulePoints}
              primaryLabel="Per payment"
            />
          ) : null}
          <LeasePlanSummary
            lines={lease.charge_lines}
            currency={lease.currency}
            termMonths={leaseTermMonths(lease)}
          />
        </section>

        <section>
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-[var(--vms-ink)]">
            <FileText className="h-4 w-4" aria-hidden="true" />
            Agreement documents
          </h3>
          {lease.documents?.length ? (
            <>
              {lease.document_folders?.length ? (
                <p className="mb-2 text-xs text-[var(--vms-ink-muted)]">
                  Assigned folders: {lease.document_folders.map((folder) => folder.name).join(", ")}
                </p>
              ) : null}
              <ul className="divide-y divide-[var(--vms-line)] rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)]">
                {lease.documents.map((document) => (
                  <li key={document.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                    <div className="min-w-0">
                      <a
                        href={attachmentUrl(document.url) ?? undefined}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-medium text-[var(--vms-action)] underline-offset-2 hover:underline"
                      >
                        {document.title}
                      </a>
                      <p className="mt-0.5 truncate text-xs text-[var(--vms-ink-muted)]">
                        {document.original_name}
                      </p>
                    </div>
                    {document.requires_acknowledgement ? (
                      <span className={`text-xs font-medium ${document.acknowledged_at ? "text-[var(--vms-success)]" : "text-[var(--vms-warning)]"}`}>
                        {document.acknowledged_at ? "Acknowledged" : "Acknowledgement required"}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-[var(--vms-ink-muted)]">
              No documents are attached to this agreement.
            </p>
          )}
        </section>

        {reviewing ? (
          <section
            aria-live="polite"
            className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-action)] bg-[var(--vms-surface-subtle)] p-4"
          >
            <h3 className="text-sm font-semibold text-[var(--vms-ink)]">
              Confirming will create
            </h3>
            {plan.isLoading ? (
              <p className="mt-2 text-sm text-[var(--vms-ink-muted)]">
                Working out the plan…
              </p>
            ) : plan.isError ? (
              <div
                role="alert"
                className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] p-3 text-sm text-[var(--vms-danger)]"
              >
                <p className="min-w-0 flex-1">
                  Could not load the charge plan:{" "}
                  {parseApiError(plan.error).message}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void plan.refetch()}
                  isLoading={plan.isFetching}
                >
                  Retry plan
                </Button>
              </div>
            ) : plan.data ? (
              <>
                <ul className="mt-3 space-y-2">
                  {plan.data.lines.map((line) => (
                    <li
                      key={line.name}
                      className="flex items-start justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--vms-ink)]">
                          {line.name}
                        </p>
                        <p className="text-xs text-[var(--vms-ink-muted)]">
                          {line.creates_definition
                            ? "Creates a new charge definition"
                            : "Reuses the Site definition"}{" "}
                          · {line.installment_count}{" "}
                          {line.installment_count === 1
                            ? "installment"
                            : "installments"}{" "}
                          · {formatDate(line.first_due_date, siteTimezone)} to{" "}
                          {formatDate(line.last_due_date, siteTimezone)}
                        </p>
                      </div>
                      <span className="whitespace-nowrap text-right tabular-nums">
                        <span className="block">
                          {formatMoney(line.installment_amount, line.currency)}
                        </span>
                        <span className="block text-xs text-[var(--vms-ink-muted)]">
                          {formatMoney(line.amount, line.currency)} for the term
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
                {!plan.data.creates_assignments ? (
                  <p className="mt-3 text-xs text-[var(--vms-warning)]">
                    There is nothing to bill, so this lease cannot be confirmed
                    until it has at least one charge that is not cancelled.
                  </p>
                ) : null}
              </>
            ) : null}

            {activate.isError ? (
              <p role="alert" className="mt-3 text-sm text-[var(--vms-danger)]">
                The lease could not be confirmed. Nothing was created.
              </p>
            ) : null}
          </section>
        ) : null}
      </div>
    </SlideOver>
  );
}
