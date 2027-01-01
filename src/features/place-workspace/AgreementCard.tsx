"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, ChevronDown, FileSignature, FileText } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Field, SelectControl } from "@/components/ui/form/Field";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { attachmentUrl } from "@/features/files/api";
import { formatMoney } from "@/lib/currency";
import { formatDate, formatDateRange } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { titleCase } from "@/lib/strings";

import type { LeaseAgreement } from "./api";
import { allowedCadences, cadenceLabel } from "./cadence";
import {
  useAcceptLease,
  useAcknowledgeLeaseDocument,
  useActivateLease,
  useLeaseAgreements,
} from "./queries";
import { SectionCard, StatusPill } from "./ui";

function cadence(value: string | null): string {
  return value ? cadenceLabel(value) : "";
}

function LeaseTerms({ lease }: { lease: LeaseAgreement }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
      <div className="min-w-0">
        <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
          Term
        </dt>
        <dd className="mt-0.5 text-sm font-medium leading-5 text-[var(--vms-ink)]">
          {lease.ends_at
            ? formatDateRange(lease.starts_at, lease.ends_at)
            : `${formatDate(lease.starts_at)} · open ended`}
        </dd>
      </div>
      {lease.deposit_amount ? (
        <div className="min-w-0">
          <dt className="text-xs text-[var(--vms-ink-muted)]">Deposit</dt>
          <dd className="mt-0.5 text-sm font-medium leading-5 text-[var(--vms-ink)]">
            {formatMoney(lease.deposit_amount, lease.currency)}
          </dd>
        </div>
      ) : null}
      <div className="min-w-0">
        <dt className="text-xs text-[var(--vms-ink-muted)]">Notice</dt>
        <dd className="mt-0.5 text-sm font-medium leading-5 text-[var(--vms-ink)]">
          {lease.notice_days} days
        </dd>
      </div>
    </dl>
  );
}

function PlanLines({ lease }: { lease: LeaseAgreement }) {
  if (lease.charge_lines.length === 0) return null;
  return (
    <section className="border-t border-[var(--vms-line)] px-4 py-3.5 sm:px-5">
      <h3 className="text-xs font-semibold text-[var(--vms-ink-muted)]">
        Charge schedule
      </h3>
      <ul className="mt-1 divide-y divide-[var(--vms-line)]">
        {lease.charge_lines.map((line) => (
          <li
            key={line.id}
            className="flex items-center justify-between gap-3 py-2 text-sm"
          >
            <span className="min-w-0">
              <span className="block truncate text-[var(--vms-ink)]">
                {line.name}
              </span>
              <span className="text-xs text-[var(--vms-ink-muted)]">
                {cadence(line.accepted_recurrence ?? line.recurrence)}
                {line.accepted_recurrence &&
                line.accepted_recurrence !== line.recurrence
                  ? " · chosen"
                  : ""}
                {line.installment_count && line.installment_count > 1
                  ? ` · ${line.installment_count} payments`
                  : ""}
              </span>
            </span>
            <span className="whitespace-nowrap text-right tabular-nums text-[var(--vms-ink)]">
              <span className="block">
                {formatMoney(line.amount, line.currency)}
              </span>
              <span className="block text-[11px] text-[var(--vms-ink-muted)]">
                for the term
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CadenceSelection({
  lease,
  choices,
  errors,
  onChange,
}: {
  lease: LeaseAgreement;
  choices: Record<string, string>;
  errors?: Record<string, string>;
  onChange: (lineId: string, cadence: string) => void;
}) {
  const lines = lease.charge_lines.filter(
    (line) => line.recurrence !== "one_time",
  );
  if (lines.length === 0) return null;
  const selectable = lease.cadence_selection === "party_selectable";
  return (
    <section className="border-t border-[var(--vms-line)] px-4 py-3.5 sm:px-5">
      <h3 className="text-xs font-semibold text-[var(--vms-ink-muted)]">
        Payment cadence
      </h3>
      {selectable ? (
        <>
          <p className="mt-0.5 text-xs leading-5 text-[var(--vms-ink-muted)]">
            Your administrator set the baseline. You may pay on the same cycle
            or a longer one, never a shorter one.
          </p>
          <div className="mt-3 space-y-3">
            {lines.map((line) => {
              const value =
                choices[line.id] ?? line.accepted_recurrence ?? line.recurrence;
              const id = `lease-cadence-${lease.id}-${line.id}`;
              return (
                <Field
                  key={line.id}
                  id={id}
                  label={line.name}
                  description={`Baseline ${cadenceLabel(line.recurrence)}`}
                  error={errors?.[id]}
                >
                  {(control) => (
                    <SelectControl
                      {...control}
                      value={value}
                      onChange={(event) =>
                        onChange(line.id, event.target.value)
                      }
                    >
                      {allowedCadences(line.recurrence).map((option) => (
                        <option key={option} value={option}>
                          {cadenceLabel(option)}
                        </option>
                      ))}
                    </SelectControl>
                  )}
                </Field>
              );
            })}
          </div>
        </>
      ) : (
        <p className="mt-0.5 text-xs leading-5 text-[var(--vms-ink-muted)]">
          This Site bills lease charges at the office&apos;s cadence, so the
          schedule above is fixed.
        </p>
      )}
    </section>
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
  const acknowledgeError = acknowledge.isError
    ? parseApiError(acknowledge.error).message
    : null;
  if (!lease.documents?.length) return null;
  return (
    <section className="border-t border-[var(--vms-line)] px-4 py-3.5 sm:px-5">
      <h3 className="text-xs font-semibold text-[var(--vms-ink-muted)]">
        Agreement documents
      </h3>
      {acknowledgeError ? (
        <InlineAlert tone="danger" title="Document could not be acknowledged">
          {acknowledgeError}
        </InlineAlert>
      ) : null}
      <ul className="mt-1 divide-y divide-[var(--vms-line)]">
        {lease.documents.map((document) => (
          <li
            key={document.id}
            className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-2"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <FileText
                aria-hidden
                className="size-4 shrink-0 text-[var(--vms-ink-muted)]"
              />
              <a
                href={attachmentUrl(document.url) ?? undefined}
                target="_blank"
                rel="noreferrer"
                className="min-w-0 break-words text-sm font-medium text-[var(--vms-ink)] underline-offset-2 hover:text-[var(--vms-action-hover)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
              >
                {document.title}
              </a>
            </div>
            {document.requires_acknowledgement ? (
              document.acknowledged_at ? (
                <span className="shrink-0 text-xs font-medium text-[var(--vms-success)]">
                  Acknowledged
                </span>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={acknowledge.isPending}
                  onClick={() => {
                    if (acknowledge.isError) acknowledge.reset();
                    acknowledge.mutate(document.id);
                  }}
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
  compact = false,
  alwaysExpanded = false,
}: {
  placeId: string;
  partyId: string;
  compact?: boolean;
  /** On the lease workspace the full record stays open. */
  alwaysExpanded?: boolean;
}) {
  const agreements = useLeaseAgreements(placeId, partyId);
  const accept = useAcceptLease(placeId, partyId);
  const activate = useActivateLease(placeId, partyId);
  const leases = agreements.data?.items ?? [];
  const hasAgreements = Boolean(agreements.data && leases.length > 0);
  const hasOpenTask = leases.some(
    (lease) =>
      !lease.accepted_at ||
      (lease.documents ?? []).some(
        (document) =>
          document.requires_acknowledgement && !document.acknowledged_at,
      ),
  );
  const [isExpanded, setIsExpanded] = useState(true);
  const [cadenceChoices, setCadenceChoices] = useState<
    Record<string, Record<string, string>>
  >({});
  const acceptRequestError = accept.isError
    ? parseApiError(accept.error)
    : null;
  const acceptControlIds: Record<string, string> = {};
  if (accept.variables?.leaseId) {
    const target = leases.find(
      (lease) => lease.id === accept.variables?.leaseId,
    );
    if (target) {
      const recurring = target.charge_lines.filter(
        (line) => line.recurrence !== "one_time",
      );
      target.charge_lines.forEach((line, index) => {
        if (line.recurrence === "one_time") return;
        const controlId = `lease-cadence-${target.id}-${line.id}`;
        acceptControlIds[`charge_lines.${index}.cadence`] = controlId;
        acceptControlIds[`charge_lines[${index}].cadence`] = controlId;
      });
      if (recurring.length === 1) {
        acceptControlIds.cadence = `lease-cadence-${target.id}-${recurring[0].id}`;
      }
    }
  }
  const mappedAcceptErrors = acceptRequestError
    ? mapApiFieldErrors(acceptRequestError.fieldErrors, acceptControlIds)
    : { errors: {}, hasUnmappedErrors: false };
  const acceptErrorAlert =
    acceptRequestError &&
    (mappedAcceptErrors.hasUnmappedErrors ||
      !Object.keys(mappedAcceptErrors.errors).length)
      ? acceptRequestError.message
      : null;
  const activateErrorAlert = activate.isError
    ? parseApiError(activate.error).message
    : null;
  const actionErrorAlert = acceptErrorAlert ?? activateErrorAlert;

  const acceptLease = (lease: LeaseAgreement) => {
    if (accept.isError) accept.reset();
    const choices = cadenceChoices[lease.id] ?? {};
    const chargeLines = lease.charge_lines
      .filter((line) => line.recurrence !== "one_time")
      .map((line) => ({
        line_id: line.id,
        cadence:
          choices[line.id] ?? line.accepted_recurrence ?? line.recurrence,
      }));
    accept.mutate(
      lease.cadence_selection === "party_selectable"
        ? { leaseId: lease.id, chargeLines }
        : { leaseId: lease.id },
    );
  };

  useEffect(() => {
    if (alwaysExpanded) {
      setIsExpanded(true);
      return;
    }
    if (!hasAgreements) return;
    const firstViewKey = `vms:place-agreement-seen:${placeId}:${partyId}`;
    let isFirstView = true;
    try {
      isFirstView = window.localStorage.getItem(firstViewKey) !== "seen";
      if (isFirstView) window.localStorage.setItem(firstViewKey, "seen");
    } catch {
      // Storage can be unavailable in private browsing; keep the first-view
      // expanded state for this render and let the user control it manually.
    }
    setIsExpanded(compact ? false : isFirstView || hasOpenTask);
  }, [alwaysExpanded, compact, hasAgreements, hasOpenTask, partyId, placeId]);

  if (agreements.isError || leases.length === 0) {
    if (!compact || agreements.isPending) return null;
    return (
      <section className="rounded-2xl border border-[var(--vms-line)] bg-white px-5 py-4 shadow-sm sm:px-6">
        <h2 className="text-xl font-semibold tracking-[-0.025em]">Agreement</h2>
        <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
          {agreements.isError
            ? "Agreement details are unavailable."
            : "No agreement is available for this Place."}
        </p>
      </section>
    );
  }

  return (
    <SectionCard
      title={compact ? "Agreement" : "Your agreement"}
      description={
        compact
          ? "Your lease agreement and next steps."
          : "Lease terms, documents and next steps for this Place."
      }
      className={compact ? "rounded-2xl shadow-sm" : undefined}
      action={
        <div className="flex shrink-0 items-center gap-2">
          {leases.length === 1 ? (
            <StatusPill status={leases[0].status} />
          ) : null}
          {alwaysExpanded ? null : (
            <button
              type="button"
              aria-expanded={isExpanded}
              aria-controls="place-agreement-details"
              onClick={() => setIsExpanded((expanded) => !expanded)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-[var(--vms-ink)] transition-colors hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
            >
              {isExpanded
                ? "Hide details"
                : compact
                  ? "Review agreement"
                  : "View agreement"}
              <ChevronDown
                aria-hidden
                className={`size-4 transition-transform duration-150 motion-reduce:transition-none ${isExpanded ? "rotate-180" : ""}`}
              />
            </button>
          )}
        </div>
      }
      bodyClassName={isExpanded ? undefined : "hidden"}
    >
      {actionErrorAlert ? (
        <InlineAlert tone="danger" title="Agreement action failed">
          {actionErrorAlert}
        </InlineAlert>
      ) : null}
      <ul id="place-agreement-details" className="space-y-3">
        {leases.map((lease) => {
          const acknowledged = Boolean(lease.accepted_at);
          const requiredDocumentsAcknowledged = (lease.documents ?? []).every(
            (document) =>
              !document.requires_acknowledgement ||
              Boolean(document.acknowledged_at),
          );
          const paymentGuidance =
            lease.activation_payment_requirement ===
            "first_installment_required"
              ? "Pay the first installment for each lease charge in My charges before activating."
              : lease.activation_payment_requirement === "due_charges_required"
                ? "Settle charges already due before activating. Future installments follow their due dates."
                : "You can activate now without prepayment. Lease charges remain payable by their due dates in My charges.";
          return (
            <li
              key={lease.id}
              className="overflow-hidden rounded-lg border border-[var(--vms-line)]"
            >
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--vms-line)] bg-[color-mix(in_srgb,var(--vms-surface-subtle)_60%,white)] px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-md border border-[var(--vms-line)] bg-[var(--vms-surface)] text-[var(--vms-ink-muted)]">
                    <FileSignature aria-hidden className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold leading-5 text-[var(--vms-ink)]">
                      {titleCase(lease.kind)} agreement
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-[var(--vms-ink-muted)]">
                      {lease.reference ?? "Agreement details"}
                    </p>
                  </div>
                </div>
                <StatusPill status={lease.status} />
              </header>

              <div className="grid gap-4 px-4 py-4 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.5fr)] sm:items-center sm:px-5">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--vms-ink-muted)]">
                    Rent
                  </p>
                  <p className="mt-0.5 text-2xl font-semibold leading-8 tracking-tight tabular-nums text-[var(--vms-ink)]">
                    {lease.rent_amount != null
                      ? formatMoney(lease.rent_amount, lease.currency)
                      : "Not set"}
                  </p>
                  {lease.rent_cadence ? (
                    <p className="text-xs text-[var(--vms-ink-muted)]">
                      for the term · billed{" "}
                      {cadence(lease.rent_cadence).toLowerCase()}
                    </p>
                  ) : null}
                </div>
                <div className="border-t border-[var(--vms-line)] pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
                  <LeaseTerms lease={lease} />
                </div>
              </div>

              <PlanLines lease={lease} />
              <LeaseDocuments
                lease={lease}
                placeId={placeId}
                partyId={partyId}
              />
              {!acknowledged && lease.status === "pending_signature" ? (
                <CadenceSelection
                  lease={lease}
                  choices={cadenceChoices[lease.id] ?? {}}
                  errors={mappedAcceptErrors.errors}
                  onChange={(lineId, value) => {
                    if (accept.isError) accept.reset();
                    setCadenceChoices((current) => ({
                      ...current,
                      [lease.id]: {
                        ...(current[lease.id] ?? {}),
                        [lineId]: value,
                      },
                    }));
                  }}
                />
              ) : null}

              <div className="flex flex-col gap-3 border-t border-[var(--vms-line)] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                {acknowledged ? (
                  <div className="flex flex-col gap-1.5">
                    <p className="flex items-center gap-1.5 text-sm font-medium text-[var(--vms-ink)]">
                      <BadgeCheck
                        aria-hidden
                        className="size-4 shrink-0 text-[var(--vms-success)]"
                      />
                      You accepted these terms on{" "}
                      {formatDate(lease.accepted_at!)}
                    </p>
                    {lease.status === "pending_signature" ? (
                      <p className="max-w-xl text-xs leading-5 text-[var(--vms-ink-muted)]">
                        {requiredDocumentsAcknowledged
                          ? paymentGuidance
                          : "A required document changed. Review and acknowledge it before activating."}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <p className="max-w-xl text-xs leading-5 text-[var(--vms-ink-muted)]">
                    {lease.status === "pending_signature"
                      ? requiredDocumentsAcknowledged
                        ? "Accept this offer to prepare your charges. You can activate it here under the Site’s payment policy."
                        : "Acknowledge each required document before accepting the lease."
                      : "Let the office know you have seen these terms."}
                  </p>
                )}
                {acknowledged && lease.status === "pending_signature" ? (
                  <Button
                    size="sm"
                    className="w-full sm:w-auto"
                    onClick={() => activate.mutate(lease.id)}
                    disabled={
                      activate.isPending || !requiredDocumentsAcknowledged
                    }
                  >
                    {activate.isPending ? "Activating…" : "Activate lease"}
                  </Button>
                ) : null}
                {!acknowledged &&
                (lease.status === "pending_signature" ||
                  lease.status === "active" ||
                  lease.status === "expiring") ? (
                  <Button
                    size="sm"
                    className="w-full sm:w-auto"
                    onClick={() => acceptLease(lease)}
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
