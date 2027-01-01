"use client";

import { useEffect, useMemo, useState } from "react";
import { FileText, Plus, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormDrawer, FormHint } from "@/components/ui/form/FormDrawer";
import { FormSection } from "@/components/ui/form/FormSection";
import { LabelledSwitch } from "@/components/ui/LabelledSwitch";
import { FileUploader } from "@/features/files/components/FileUploader";
import { attachmentUrl } from "@/features/files/api";
import { DocumentAssignmentPicker } from "@/features/documents/DocumentAssignmentPicker";
import {
  useCreateDocument,
  useUploadDocument,
} from "@/features/documents/queries";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import {
  fromZonedDateInputValue,
  toZonedDateTimeInputValue,
} from "@/lib/datetime";

import type {
  ChargeRecurrence,
  Lease,
  LeaseChargeLineInput,
  LeaseInput,
  LeaseDocument,
  LeaseKind,
} from "../api";
import {
  useCreateLease,
  useUpdateLease,
  usePlacePartyOptions,
  type PlaceOption,
} from "../queries";

export type PartyOption = { id: string; display_name: string };

type ExtraLine = {
  key: string;
  name: string;
  amount: string;
  recurrence: ChargeRecurrence;
  create_definition: boolean;
};

type Draft = {
  place_id: string;
  party_id: string;
  kind: LeaseKind;
  reference: string;
  starts_at: string;
  ends_at: string;
  /** Tenure the operator drafts with; the end date is derived from it. */
  tenure_value: string;
  tenure_unit: "months" | "years";
  rent_amount: string;
  currency: string;
  rent_cadence: ChargeRecurrence;
  rent_creates_definition: boolean;
  deposit_amount: string;
  notice_days: string;
  notes: string;
  extras: ExtraLine[];
  documents: LeaseDocument[];
  documentIds: string[];
  folderIds: string[];
};

const cadenceOptions: { value: ChargeRecurrence; label: string }[] = [
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "biannual", label: "Every 6 months" },
  { value: "yearly", label: "Yearly" },
  { value: "one_time", label: "One-off" },
];

const kindOptions: { value: LeaseKind; label: string }[] = [
  { value: "lease", label: "Lease" },
  { value: "tenancy", label: "Tenancy" },
  { value: "licence", label: "Licence" },
  { value: "stay", label: "Stay" },
];

function today(siteTimezone?: string | null): string {
  return siteTimezone
    ? toZonedDateTimeInputValue(new Date(), siteTimezone).slice(0, 10)
    : "";
}

function addYears(value: string, years: number): string {
  if (!value) return "";
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year + years, month - 1, day));
  return date.toISOString().slice(0, 10);
}

function addMonths(value: string, months: number): string {
  if (!value) return "";
  const [year, month, day] = value.split("-").map(Number);
  const targetMonth = month - 1 + months;
  const lastDay = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, targetMonth, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
}

/** The end date a tenure produces from a start date. */
function endOfTenure(
  start: string,
  value: string,
  unit: "months" | "years",
): string {
  const months = Number(value);
  if (!start || !Number.isFinite(months) || months < 1) return "";
  return addMonths(start, unit === "years" ? months * 12 : months);
}

/** Longest whole tenure a drafted lease already describes, in months or years. */
function tenureBetween(
  start: string,
  end: string,
): {
  value: number;
  unit: "months" | "years";
} {
  if (!start || !end) return { value: 12, unit: "months" };
  const from = new Date(`${start}T00:00:00Z`);
  const to = new Date(`${end}T00:00:00Z`);
  let months =
    (to.getUTCFullYear() - from.getUTCFullYear()) * 12 +
    (to.getUTCMonth() - from.getUTCMonth());
  if (to.getUTCDate() < from.getUTCDate()) months -= 1;
  if (months <= 0) return { value: 1, unit: "months" };
  if (months % 12 === 0) return { value: months / 12, unit: "years" };
  return { value: months, unit: "months" };
}

function newLine(): ExtraLine {
  return {
    key: crypto.randomUUID(),
    name: "",
    amount: "",
    recurrence: "monthly",
    create_definition: false,
  };
}

function emptyDraft(siteTimezone?: string | null): Draft {
  const starts = today(siteTimezone);
  return {
    place_id: "",
    party_id: "",
    kind: "lease",
    reference: "",
    starts_at: starts,
    ends_at: addYears(starts, 1),
    tenure_value: "12",
    tenure_unit: "months",
    rent_amount: "",
    currency: "NGN",
    rent_cadence: "monthly",
    rent_creates_definition: false,
    deposit_amount: "",
    notice_days: "30",
    notes: "",
    extras: [],
    documents: [],
    documentIds: [],
    folderIds: [],
  };
}

function draftFrom(lease: Lease, siteTimezone?: string | null): Draft {
  const rent = lease.charge_lines.find(
    (line) => line.status !== "cancelled" && line.name === "Rent",
  );
  const startInput = siteTimezone
    ? toZonedDateTimeInputValue(lease.starts_at, siteTimezone).slice(0, 10)
    : lease.starts_at.slice(0, 10);
  const endInput = lease.ends_at
    ? siteTimezone
      ? toZonedDateTimeInputValue(lease.ends_at, siteTimezone).slice(0, 10)
      : lease.ends_at.slice(0, 10)
    : "";
  const tenure = tenureBetween(startInput, endInput);
  return {
    place_id: lease.place_id,
    party_id: lease.party_id,
    kind: lease.kind,
    reference: lease.reference ?? "",
    starts_at: startInput,
    ends_at: endInput,
    tenure_value: String(tenure.value),
    tenure_unit: tenure.unit,
    rent_amount: lease.rent_amount ?? rent?.amount ?? "",
    currency: lease.currency || "NGN",
    rent_cadence: (lease.rent_cadence ??
      rent?.recurrence ??
      "monthly") as ChargeRecurrence,
    rent_creates_definition: rent?.create_definition ?? false,
    deposit_amount: lease.deposit_amount ?? "",
    notice_days: String(lease.notice_days),
    notes: lease.notes ?? "",
    extras: lease.charge_lines
      .filter((line) => line.status !== "cancelled" && line.name !== "Rent")
      .map((line) => ({
        key: line.id,
        name: line.name,
        amount: line.amount,
        recurrence: line.recurrence,
        create_definition: line.create_definition,
      })),
    documents: lease.documents ?? [],
    documentIds: (lease.documents ?? [])
      .filter((document) => document.is_directly_assigned)
      .map((document) => document.id),
    folderIds: (lease.document_folders ?? []).map((folder) => folder.id),
  };
}

/**
 * Draft a lease: the agreement, its term and the charges it will bill.
 *
 * The rent field mirrors into the "Rent" charge line, so the headline rent and
 * what the tenant is actually billed can never drift apart. Additional charges
 * are listed explicitly because each one needs its own answer to "reuse the Site
 * definition or create a new one?".
 */
export function LeaseFormDrawer({
  isOpen,
  onClose,
  siteId,
  lease,
  places,
  canAttachDocuments,
  canViewDocuments,
  siteTimezone,
  timezoneLoading,
  timezoneError,
  onRetryTimezone,
}: {
  isOpen: boolean;
  onClose: () => void;
  siteId?: string | null;
  lease?: Lease | null;
  places: PlaceOption[];
  canAttachDocuments: boolean;
  canViewDocuments: boolean;
  siteTimezone?: string | null;
  timezoneLoading: boolean;
  timezoneError: string | null;
  onRetryTimezone: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(siteTimezone));
  const [showErrors, setShowErrors] = useState(false);
  const [pendingUploads, setPendingUploads] = useState(0);
  const create = useCreateLease(siteId);
  const update = useUpdateLease(siteId);
  const mutation = lease ? update : create;
  const editing = Boolean(lease);
  // The party must be an occupant of the space, so the list follows the place.
  const placeParties = usePlacePartyOptions(siteId, draft.place_id);
  const uploadDocument = useUploadDocument(siteId ?? "");
  const createDocument = useCreateDocument(siteId ?? "");
  const uploadingDocuments = pendingUploads > 0;

  useEffect(() => {
    if (!isOpen) return;
    setDraft(lease ? draftFrom(lease, siteTimezone) : emptyDraft(siteTimezone));
    setShowErrors(false);
    create.reset();
    update.reset();
    // Reset only when the drawer opens or the target lease changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, lease?.id, siteTimezone]);

  function update$<Key extends keyof Draft>(key: Key, value: Draft[Key]) {
    if (mutation.isError) mutation.reset();
    setDraft((current) => {
      const next = { ...current, [key]: value };
      // The tenure is the operator's input; the end date follows from it.
      if (
        key === "starts_at" ||
        key === "tenure_value" ||
        key === "tenure_unit"
      ) {
        next.ends_at = endOfTenure(
          next.starts_at,
          next.tenure_value,
          next.tenure_unit,
        );
      }
      return next;
    });
  }

  const errors = useMemo(() => {
    const found: Record<string, string> = {};
    if (!draft.place_id) found.place_id = "Choose the space this lease covers";
    if (draft.place_id && !draft.party_id) {
      found.party_id = "Choose the party taking the space";
    }
    if (!draft.starts_at) found.starts_at = "Choose a start date";
    if (!Number(draft.tenure_value) || Number(draft.tenure_value) < 1) {
      found.ends_at = "Choose how long the lease runs";
    }
    if (draft.ends_at && draft.ends_at <= draft.starts_at) {
      found.ends_at = "The end date must be after the start date";
    }
    if (!draft.ends_at && draft.kind === "stay") {
      found.ends_at = "A stay must have an end date";
    }
    if (!siteTimezone) {
      found.starts_at = "Load the Site time zone to set lease dates.";
    } else {
      if (draft.starts_at) {
        try {
          fromZonedDateInputValue(draft.starts_at, siteTimezone);
        } catch (error) {
          found.starts_at =
            error instanceof Error
              ? error.message
              : "Choose a valid start date.";
        }
      }
      if (draft.ends_at) {
        try {
          fromZonedDateInputValue(draft.ends_at, siteTimezone);
        } catch (error) {
          found.ends_at =
            error instanceof Error ? error.message : "Choose a valid end date.";
        }
      }
    }
    draft.extras.forEach((line) => {
      if (!line.name.trim()) {
        found[`extra-${line.key}-name`] = "Name this charge";
      } else if (!(Number(line.amount) > 0)) {
        found[`extra-${line.key}-amount`] = "Enter an amount greater than zero";
      }
    });
    return found;
  }, [draft, siteTimezone]);

  const chargeLines = useMemo<LeaseChargeLineInput[]>(() => {
    const lines: LeaseChargeLineInput[] = [];
    if (Number(draft.rent_amount) > 0) {
      lines.push({
        name: "Rent",
        amount: draft.rent_amount,
        currency: draft.currency,
        recurrence: draft.rent_cadence,
        create_definition: draft.rent_creates_definition,
      });
    }
    for (const line of draft.extras) {
      if (!line.name.trim() || !(Number(line.amount) > 0)) continue;
      lines.push({
        name: line.name.trim(),
        amount: line.amount,
        currency: draft.currency,
        recurrence: line.recurrence,
        create_definition: line.create_definition,
      });
    }
    return lines;
  }, [draft]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isError) mutation.reset();
    setShowErrors(true);
    if (Object.keys(errors).length > 0) return;
    if (!siteTimezone) return;

    let startsAt: Date;
    let endsAt: Date | null = null;
    try {
      startsAt = fromZonedDateInputValue(draft.starts_at, siteTimezone);
      endsAt = draft.ends_at
        ? fromZonedDateInputValue(draft.ends_at, siteTimezone)
        : null;
    } catch {
      return;
    }

    const input: LeaseInput = {
      place_id: draft.place_id,
      party_id: draft.party_id,
      kind: draft.kind,
      reference: draft.reference || null,
      starts_at: startsAt.toISOString(),
      ends_at: endsAt?.toISOString() ?? null,
      rent_amount: Number(draft.rent_amount) > 0 ? draft.rent_amount : null,
      currency: draft.currency,
      rent_cadence: Number(draft.rent_amount) > 0 ? draft.rent_cadence : null,
      deposit_amount:
        Number(draft.deposit_amount) > 0 ? draft.deposit_amount : null,
      notice_days: Number(draft.notice_days) || 0,
      notes: draft.notes || null,
      charge_lines: chargeLines,
      document_ids: draft.documentIds,
      folder_ids: draft.folderIds,
    };

    if (lease) {
      update.mutate({ id: lease.id, ...input }, { onSuccess: () => onClose() });
    } else {
      create.mutate(input, { onSuccess: () => onClose() });
    }
  }

  const requestError = mutation.isError ? parseApiError(mutation.error) : null;
  const errorFieldIds: Record<string, string> = {
    place_id: "place_id",
    party_id: "party_id",
    kind: "kind",
    reference: "reference",
    starts_at: "starts_at",
    ends_at: "ends_at",
    rent_amount: "rent_amount",
    currency: "currency",
    rent_cadence: "rent_cadence",
    deposit_amount: "deposit_amount",
    notice_days: "notice_days",
    notes: "notes",
  };
  let chargeLineOffset = 0;
  if (Number(draft.rent_amount) > 0) {
    errorFieldIds["charge_lines.0.amount"] = "rent_amount";
    errorFieldIds["charge_lines[0].amount"] = "rent_amount";
    errorFieldIds["charge_lines.0.currency"] = "currency";
    errorFieldIds["charge_lines[0].currency"] = "currency";
    errorFieldIds["charge_lines.0.recurrence"] = "rent_cadence";
    errorFieldIds["charge_lines[0].recurrence"] = "rent_cadence";
    chargeLineOffset = 1;
  }
  draft.extras.forEach((line, index) => {
    const lineIndex = chargeLineOffset + index;
    const nameKey = `extra-${line.key}-name`;
    const amountKey = `extra-${line.key}-amount`;
    const cadenceKey = `extra-${line.key}-recurrence`;
    errorFieldIds[`charge_lines.${lineIndex}.name`] = nameKey;
    errorFieldIds[`charge_lines[${lineIndex}].name`] = nameKey;
    errorFieldIds[`charge_lines.${lineIndex}.amount`] = amountKey;
    errorFieldIds[`charge_lines[${lineIndex}].amount`] = amountKey;
    errorFieldIds[`charge_lines.${lineIndex}.recurrence`] = cadenceKey;
    errorFieldIds[`charge_lines[${lineIndex}].recurrence`] = cadenceKey;
  });
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, errorFieldIds)
    : { errors: {}, hasUnmappedErrors: false };
  const fieldErrors = {
    ...mappedRequestErrors.errors,
    ...(showErrors ? errors : {}),
  };
  const failure =
    requestError &&
    (mappedRequestErrors.hasUnmappedErrors ||
      !Object.keys(mappedRequestErrors.errors).length)
      ? requestError.message
      : null;
  const visible = (key: string) => fieldErrors[key];

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={editing ? "Edit draft lease" : "Draft a lease"}
      description="A draft holds a charge plan. Send it for Party acceptance before confirming it and creating charges."
      submitLabel="Save draft"
      isSubmitting={mutation.isPending}
      onSubmit={submit}
      error={failure}
      size="lg"
      canSubmit={Boolean(
        siteId && siteTimezone && !timezoneLoading && !uploadingDocuments,
      )}
      footerNote={
        chargeLines.length === 0
          ? "This draft has no charges planned, so confirming it would bill nothing."
          : `${chargeLines.length} charge${chargeLines.length === 1 ? "" : "s"} planned`
      }
    >
      <FormSection
        title="Agreement"
        description="Who takes which space, and under what kind of agreement."
      >
        <Field
          id="lease-place"
          label="Space"
          required
          error={visible("place_id")}
        >
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={draft.place_id}
              disabled={uploadingDocuments}
              onChange={(event) => {
                const selectedPlace = places.find(
                  (place) => place.id === event.target.value,
                );
                // The party list belongs to the place, so a change of space
                // must clear the occupant that was picked for the old one.
                setDraft((current) => ({
                  ...current,
                  place_id: event.target.value,
                  party_id: "",
                  ...(selectedPlace?.leaseable
                    ? {
                        rent_amount: selectedPlace.lease_rent_amount ?? "",
                        currency: selectedPlace.lease_currency || "NGN",
                        rent_cadence: (selectedPlace.lease_rent_cadence ??
                          "monthly") as ChargeRecurrence,
                        deposit_amount:
                          selectedPlace.lease_deposit_amount ?? "",
                        notice_days: String(
                          selectedPlace.lease_notice_days ?? 30,
                        ),
                        ends_at: selectedPlace.lease_term_months
                          ? addMonths(
                              current.starts_at,
                              selectedPlace.lease_term_months,
                            )
                          : current.ends_at,
                      }
                    : {}),
                  documents:
                    current.place_id === event.target.value
                      ? current.documents
                      : [],
                  documentIds:
                    current.place_id === event.target.value
                      ? current.documentIds
                      : [],
                  folderIds:
                    current.place_id === event.target.value
                      ? current.folderIds
                      : [],
                }));
              }}
            >
              <option value="">Select a space</option>
              {places.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name} — {place.kind}
                </option>
              ))}
            </select>
          )}
        </Field>

        {draft.place_id ? (
          <Field
            id="lease-party"
            label="Party"
            required
            error={visible("party_id")}
            description={
              placeParties.isLoading
                ? "Looking up who occupies this space…"
                : placeParties.data?.length
                  ? "Only parties attached to this space can hold its lease."
                  : "Nobody occupies this space yet. Add the party to the space first."
            }
          >
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={draft.party_id}
                disabled={!placeParties.data?.length}
                onChange={(event) => update$("party_id", event.target.value)}
              >
                <option value="">
                  {placeParties.data?.length
                    ? "Select a party"
                    : "No party on this space"}
                </option>
                {(placeParties.data ?? []).map((party) => (
                  <option key={party.id} value={party.id}>
                    {party.display_name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ) : (
          <p className="rounded-[var(--vms-radius-surface)] border border-dashed border-[var(--vms-line)] p-3 text-sm text-[var(--vms-ink-muted)]">
            Choose a space first. The party for this lease is whoever occupies
            that space, so the list only appears once the space is known.
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="lease-kind" label="Agreement type" error={visible("kind")}>
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={draft.kind}
                onChange={(event) =>
                  update$("kind", event.target.value as LeaseKind)
                }
              >
                {kindOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field
            id="lease-reference"
            label="Reference"
            description="Optional, for the signed document."
            error={visible("reference")}
          >
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                value={draft.reference}
                onChange={(event) => update$("reference", event.target.value)}
                placeholder="e.g. LSE-2026-014"
              />
            )}
          </Field>
        </div>
      </FormSection>

      <FormSection
        title="Term"
        description="Leave the end date empty for a periodic tenancy that runs on."
      >
        <FormHint>
          {siteTimezone
            ? `Dates follow the Site calendar (${siteTimezone}).`
            : timezoneLoading
              ? "Loading the Site time zone before setting lease dates."
              : "The Site time zone is unavailable; retry before setting lease dates."}
        </FormHint>
        {timezoneError ? (
          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--vms-danger)]">
            <span>{timezoneError}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onRetryTimezone}
            >
              Retry time zone
            </Button>
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="lease-starts"
            label="Starts"
            required
            error={visible("starts_at")}
          >
            {(control) => (
              <input
                {...control}
                type="date"
                className={fieldControlClassName}
                value={draft.starts_at}
                onChange={(event) => update$("starts_at", event.target.value)}
                disabled={!siteTimezone || timezoneLoading}
              />
            )}
          </Field>
          <Field
            id="lease-tenure"
            label="Tenure"
            required
            error={visible("ends_at")}
            description={
              draft.ends_at
                ? `Ends ${draft.ends_at}. The term decides how many installments the charge total is split into.`
                : "How long the agreement runs. This sets the end date and the number of installments."
            }
          >
            {(control) => (
              <div className="flex gap-2">
                <input
                  {...control}
                  type="number"
                  min={1}
                  max={draft.tenure_unit === "years" ? 50 : 600}
                  className={fieldControlClassName}
                  value={draft.tenure_value}
                  onChange={(event) =>
                    update$("tenure_value", event.target.value)
                  }
                  disabled={!siteTimezone || timezoneLoading}
                />
                <select
                  className={`${fieldControlClassName} w-32`}
                  value={draft.tenure_unit}
                  aria-label="Tenure unit"
                  onChange={(event) =>
                    update$(
                      "tenure_unit",
                      event.target.value as Draft["tenure_unit"],
                    )
                  }
                  disabled={!siteTimezone || timezoneLoading}
                >
                  <option value="months">Months</option>
                  <option value="years">Years</option>
                </select>
              </div>
            )}
          </Field>
        </div>
        <Field
          id="lease-notice"
          label="Notice period (days)"
          description="Used when the term is renewed or ended early."
          error={visible("notice_days")}
        >
          {(control) => (
            <input
              {...control}
              type="number"
              min={0}
              max={365}
              className={fieldControlClassName}
              value={draft.notice_days}
              onChange={(event) => update$("notice_days", event.target.value)}
            />
          )}
        </Field>
      </FormSection>

      <FormSection
        title="Rent"
        description="The amount is the total rent for the whole term; the cadence only decides how many payments it is split into. It becomes the first charge line, so the two cannot disagree."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="lease-rent" label="Rent for the term" error={visible("rent_amount")}>
            {(control) => (
              <input
                {...control}
                type="number"
                min={0}
                step="0.01"
                className={fieldControlClassName}
                value={draft.rent_amount}
                onChange={(event) => update$("rent_amount", event.target.value)}
                placeholder="500000"
              />
            )}
          </Field>
          <Field id="lease-currency" label="Currency" required error={visible("currency")}>
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                maxLength={3}
                value={draft.currency}
                onChange={(event) =>
                  update$("currency", event.target.value.toUpperCase())
                }
                required
              />
            )}
          </Field>
          <Field id="lease-rent-cadence" label="Billed" error={visible("rent_cadence")}>
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={draft.rent_cadence}
                onChange={(event) =>
                  update$(
                    "rent_cadence",
                    event.target.value as ChargeRecurrence,
                  )
                }
              >
                {cadenceOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <LabelledSwitch
          id="lease-rent-creates-definition"
          checked={draft.rent_creates_definition}
          onChange={(next) => update$("rent_creates_definition", next)}
          label="Create a new Rent charge definition"
          description="Off reuses the Site's existing Rent definition, which must match this amount and cadence exactly. On creates a separate one, useful when this tenant's rent differs from everyone else's."
        />
        <Field
          id="lease-deposit"
          label="Deposit"
          description="Recorded on the agreement; bill it as a one-off charge in additional charges."
          error={visible("deposit_amount")}
        >
          {(control) => (
            <input
              {...control}
              type="number"
              min={0}
              step="0.01"
              className={fieldControlClassName}
              value={draft.deposit_amount}
              onChange={(event) =>
                update$("deposit_amount", event.target.value)
              }
              placeholder="0"
            />
          )}
        </Field>
      </FormSection>

      <FormSection
        title="Additional charges"
        description="Service charge, parking, utilities. Each line is billed for this lease term only."
      >
        <div className="space-y-3">
          {draft.extras.length === 0 ? (
            <p className="text-sm text-[var(--vms-ink-muted)]">
              No additional charges.
            </p>
          ) : null}
          {draft.extras.map((line, index) => (
            <div
              key={line.key}
              className="space-y-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] p-3"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <Field
                  id={`lease-extra-name-${line.key}`}
                  label="Charge"
                  error={visible(`extra-${line.key}-name`)}
                >
                  {(control) => (
                    <input
                      {...control}
                      className={fieldControlClassName}
                      value={line.name}
                      onChange={(event) => {
                        const next = [...draft.extras];
                        next[index] = { ...line, name: event.target.value };
                        update$("extras", next);
                      }}
                      placeholder="Service charge"
                    />
                  )}
                </Field>
                <Field
                  id={`lease-extra-amount-${line.key}`}
                  label="Total for the term"
                  required
                  error={visible(`extra-${line.key}-amount`)}
                >
                  {(control) => (
                    <input
                      {...control}
                      type="number"
                      min={0}
                      step="0.01"
                      className={fieldControlClassName}
                      value={line.amount}
                      onChange={(event) => {
                        const next = [...draft.extras];
                        next[index] = { ...line, amount: event.target.value };
                        update$("extras", next);
                      }}
                    />
                  )}
                </Field>
                <Field
                  id={`lease-extra-cadence-${line.key}`}
                  label="Billed"
                  error={visible(`extra-${line.key}-recurrence`)}
                >
                  {(control) => (
                    <select
                      {...control}
                      className={fieldControlClassName}
                      value={line.recurrence}
                      onChange={(event) => {
                        const next = [...draft.extras];
                        next[index] = {
                          ...line,
                          recurrence: event.target.value as ChargeRecurrence,
                        };
                        update$("extras", next);
                      }}
                    >
                      {cadenceOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
              </div>
              <div className="flex items-start justify-between gap-3">
                <LabelledSwitch
                  id={`lease-extra-new-definition-${line.key}`}
                  className="flex-1"
                  checked={line.create_definition}
                  onChange={(next) => {
                    const updated = [...draft.extras];
                    updated[index] = { ...line, create_definition: next };
                    update$("extras", updated);
                  }}
                  label={
                    line.name
                      ? `Create a new definition for ${line.name}`
                      : "Create a new charge definition"
                  }
                  description={
                    line.name
                      ? `Off reuses the Site's existing ${line.name} definition, which must match this amount and cadence.`
                      : "Off reuses the Site definition with the same name once you name this charge."
                  }
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    update$(
                      "extras",
                      draft.extras.filter((entry) => entry.key !== line.key),
                    )
                  }
                  aria-label={`Remove ${line.name || "charge"}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => update$("extras", [...draft.extras, newLine()])}
          >
            <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Add a charge
          </Button>
        </div>
      </FormSection>

      <FormSection
        title="Agreement documents"
        description="Reuse library documents or folders across leases, or upload a new agreement. Acknowledgement requirements are set on this lease’s document link."
      >
        {siteId && canViewDocuments ? (
          <DocumentAssignmentPicker
            siteId={siteId}
            documentIds={draft.documentIds}
            folderIds={draft.folderIds}
            onDocumentIdsChange={(ids) => update$("documentIds", ids)}
            onFolderIdsChange={(ids) => update$("folderIds", ids)}
          />
        ) : null}
        {!canAttachDocuments ? (
          <p className="text-sm text-[var(--vms-ink-muted)]">
            Your Site role cannot add documents to the library.
          </p>
        ) : null}
        {canAttachDocuments ? (
          <div className="space-y-4">
            <FileUploader
              kind="document"
              multiple
              disabled={!siteId || !draft.place_id || uploadingDocuments}
              label={
                draft.place_id
                  ? undefined
                  : "Choose a space before adding files"
              }
              helper="PDF, Word, Excel, PowerPoint, CSV or text. Files stay private to authorized users."
              onUpload={async (file, onProgress) => {
                setPendingUploads((count) => count + 1);
                try {
                  if (!siteId || !draft.place_id)
                    throw new Error("Choose a space first.");
                  const uploaded = await uploadDocument.mutateAsync({
                    file,
                    onProgress,
                  });
                  const document = await createDocument.mutateAsync({
                    file_id: uploaded.file_id,
                    title: file.name,
                    category: "agreement",
                    place_id: draft.place_id,
                    is_template: false,
                    requires_acknowledgement: false,
                  });
                  setDraft((current) => ({
                    ...current,
                    documents: [
                      ...current.documents,
                      {
                        id: document.id,
                        title: document.title,
                        category: document.category,
                        original_name: document.original_name,
                        mime_type: document.mime_type,
                        size_bytes: document.size_bytes,
                        url: document.url,
                        created_at: document.created_at,
                        requires_acknowledgement: false,
                        acknowledged_at: null,
                        is_directly_assigned: true,
                      },
                    ],
                    documentIds: [
                      ...new Set([...current.documentIds, document.id]),
                    ],
                  }));
                } finally {
                  setPendingUploads((count) => Math.max(0, count - 1));
                }
              }}
            />
          </div>
        ) : null}
        {draft.documents.length ? (
          <ul className="divide-y divide-[var(--vms-line)] rounded-[var(--vms-radius-control)] border border-[var(--vms-line)]">
            {draft.documents.map((document) => (
              <li
                key={document.id}
                className="flex items-center gap-3 px-3 py-2.5"
              >
                <FileText
                  className="size-4 shrink-0 text-[var(--vms-ink-muted)]"
                  aria-hidden
                />
                <a
                  href={attachmentUrl(document.url) ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--vms-ink)] underline-offset-2 hover:underline"
                >
                  {document.title}
                </a>
                <span className="hidden max-w-40 truncate text-xs text-[var(--vms-ink-muted)] sm:block">
                  {document.original_name}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove ${document.title} from this lease`}
                  disabled={uploadingDocuments}
                  onClick={() =>
                    setDraft((current) => ({
                      ...current,
                      documents: current.documents.filter(
                        (item) => item.id !== document.id,
                      ),
                      documentIds: current.documentIds.filter(
                        (id) => id !== document.id,
                      ),
                    }))
                  }
                >
                  <X className="size-4" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[var(--vms-ink-muted)]">
            No documents attached.
          </p>
        )}
      </FormSection>

      <FormSection title="Notes">
        <Field
          id="lease-notes"
          label="Internal notes"
          error={visible("notes")}
        >
          {(control) => (
            <textarea
              {...control}
              className={fieldControlClassName}
              rows={3}
              value={draft.notes}
              onChange={(event) => update$("notes", event.target.value)}
            />
          )}
        </Field>
      </FormSection>
    </FormDrawer>
  );
}
