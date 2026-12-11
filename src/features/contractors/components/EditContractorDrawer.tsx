"use client";

import { useEffect, useRef, useState } from "react";
import { Mail, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormDrawer, FormHint } from "@/components/ui/form/FormDrawer";
import { AttachmentManager } from "@/features/files/components/AttachmentManager";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { FormSection } from "@/components/ui/form/FormSection";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Switch } from "@/components/ui/Switch";
import {
  fromDateInputValue,
  fromZonedDateTimeInputValue,
  toDateInputValue,
  toZonedDateTimeInputValue,
} from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { DocumentAssignmentPicker } from "@/features/documents/DocumentAssignmentPicker";

import type { Contractor, ContractorStatus } from "../api";
import { contractorExtendedAccessEnd, contractorStatusLabel } from "../lib";
import {
  useResendContractorDocumentLink,
  useUpdateContractor,
} from "../queries";

const MANAGEABLE_STATUSES: ContractorStatus[] = [
  "invited",
  "active",
  "suspended",
  "expired",
  "revoked",
];

const FIELD_IDS = {
  status: "contractor-edit-status",
  access_from: "contractor-edit-from",
  access_to: "contractor-edit-to",
  permit_expires_at: "contractor-edit-permit-expiry",
  purpose: "contractor-edit-purpose",
  notes: "contractor-edit-notes",
} as const;

interface Draft {
  access_from: string;
  access_to: string;
  status: ContractorStatus;
  requires_permit: boolean;
  permit_expires_at: string;
  purpose: string;
  notes: string;
  documentIds: string[];
  folderIds: string[];
}

function draftFrom(contractor: Contractor, timeZone?: string | null): Draft {
  return {
    access_from: timeZone
      ? toZonedDateTimeInputValue(contractor.access_from, timeZone)
      : "",
    access_to: timeZone
      ? toZonedDateTimeInputValue(contractor.access_to, timeZone)
      : "",
    status: contractor.status,
    requires_permit: contractor.requires_permit,
    permit_expires_at: contractor.permit_expires_at
      ? toDateInputValue(contractor.permit_expires_at.slice(0, 10))
      : "",
    purpose: contractor.purpose ?? "",
    notes: contractor.notes ?? "",
    documentIds: (contractor.documents ?? [])
      .filter((document) => document.is_directly_assigned)
      .map((document) => document.id),
    folderIds: (contractor.document_folders ?? []).map((folder) => folder.id),
  };
}

/**
 * Lifecycle panel for a Site contractor: extend or shorten the window, change
 * permit state, and move between invited, active, suspended and revoked.
 */
export function EditContractorDrawer({
  contractor,
  siteId,
  siteTimezone,
  canAssignDocuments,
  canCreateDocuments,
  canResendDocumentLink,
  onClose,
}: {
  contractor: Contractor;
  siteId?: string | null;
  siteTimezone?: string | null;
  canAssignDocuments: boolean;
  canCreateDocuments: boolean;
  canResendDocumentLink: boolean;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() =>
    draftFrom(contractor, siteTimezone),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingUploads, setPendingUploads] = useState(0);
  const previousTimezone = useRef(siteTimezone);
  const mutation = useUpdateContractor(siteId);
  const resendLink = useResendContractorDocumentLink(siteId);

  useEffect(() => {
    if (previousTimezone.current === siteTimezone) {
      return;
    }
    const priorTimezone = previousTimezone.current;
    previousTimezone.current = siteTimezone;
    if (!siteTimezone) return;
    const persistedFrom = toZonedDateTimeInputValue(
      contractor.access_from,
      siteTimezone,
    );
    const persistedTo = toZonedDateTimeInputValue(
      contractor.access_to,
      siteTimezone,
    );
    const priorFrom = priorTimezone
      ? toZonedDateTimeInputValue(contractor.access_from, priorTimezone)
      : "";
    const priorTo = priorTimezone
      ? toZonedDateTimeInputValue(contractor.access_to, priorTimezone)
      : "";
    setDraft((current) => ({
      ...current,
      access_from:
        current.access_from === priorFrom ? persistedFrom : current.access_from,
      access_to: current.access_to === priorTo ? persistedTo : current.access_to,
    }));
    // The zone may resolve just after the drawer opens. Reformat only the
    // persisted access window; resetting the whole draft makes the open panel
    // visibly jump and can erase edits or attachment progress.
  }, [contractor.access_from, contractor.access_to, siteTimezone]);

  function update<Key extends keyof Draft>(key: Key, value: Draft[Key]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      const fieldId = FIELD_IDS[key as keyof typeof FIELD_IDS];
      if (
        !current[key] &&
        (!fieldId || !current[fieldId]) &&
        !current.form
      ) {
        return current;
      }
      const next = { ...current };
      delete next[key];
      if (fieldId) delete next[fieldId];
      delete next.form;
      return next;
    });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Record<string, string> = {};
    let accessFrom: Date | null = null;
    let accessTo: Date | null = null;
    if (!siteTimezone) {
      next[FIELD_IDS.access_from] =
        "Wait for the Site time zone before setting access.";
    } else if (!draft.access_from) {
      next[FIELD_IDS.access_from] =
        "Set when the contractor may start on Site.";
    } else {
      try {
        accessFrom = fromZonedDateTimeInputValue(
          draft.access_from,
          siteTimezone,
        );
      } catch (error) {
        next[FIELD_IDS.access_from] =
          error instanceof Error ? error.message : "Enter a valid Site time.";
      }
    }
    if (!siteTimezone) {
      next[FIELD_IDS.access_to] =
        "Wait for the Site time zone before setting access.";
    } else if (!draft.access_to) {
      next[FIELD_IDS.access_to] =
        "Set when the contractor must leave the Site.";
    } else {
      try {
        accessTo = fromZonedDateTimeInputValue(draft.access_to, siteTimezone);
      } catch (error) {
        next[FIELD_IDS.access_to] =
          error instanceof Error ? error.message : "Enter a valid Site time.";
      }
      if (accessFrom && accessTo && accessTo <= accessFrom) {
        next[FIELD_IDS.access_to] = "Access must end after it starts.";
      }
    }
    if (draft.requires_permit) {
      if (!draft.permit_expires_at) {
        next[FIELD_IDS.permit_expires_at] = "Record when the permit expires.";
      }
    }
    if (Object.keys(next).length || !accessFrom || !accessTo) {
      setErrors(next);
      return;
    }

    mutation.mutate(
      {
        id: contractor.id,
        status: draft.status,
        access_from: accessFrom.toISOString(),
        access_to: accessTo.toISOString(),
        requires_permit: draft.requires_permit,
        permit_expires_at:
          draft.requires_permit && draft.permit_expires_at
            ? (fromDateInputValue(draft.permit_expires_at)?.toISOString() ??
              null)
            : null,
        purpose: draft.purpose.trim() || null,
        notes: draft.notes.trim() || null,
        document_ids: draft.documentIds,
        folder_ids: draft.folderIds,
      },
      {
        onSuccess: onClose,
        onError: (cause) => {
          const parsed = parseApiError(cause);
          const mapped = mapApiFieldErrors(parsed.fieldErrors, FIELD_IDS);
          setErrors({
            ...mapped.errors,
            ...(mapped.hasUnmappedErrors || !Object.keys(mapped.errors).length
              ? { form: parsed.message }
              : {}),
          });
        },
      },
    );
  }

  const fieldErrors = Object.fromEntries(
    Object.entries(errors).filter(([field]) => field !== "form"),
  );
  const terminal = contractor.status === "revoked";

  return (
    <FormDrawer
      isOpen
      onClose={onClose}
      title={`Manage ${contractor.contact_name}`}
      description={`${contractor.company_name || contractor.email} · registered for this Site`}
      onSubmit={submit}
      submitLabel="Save contractor"
      isSubmitting={mutation.isPending || pendingUploads > 0}
      canSubmit={!terminal && Boolean(siteTimezone) && pendingUploads === 0}
      size="lg"
      footerNote={
        !siteTimezone
          ? "Loading the Site time zone before access can be changed."
          : terminal
            ? "Revoked contractors are read-only records kept for audit."
            : "Changes apply to the next gate scan; the contractor is not re-invited."
      }
    >
      <FormErrorSummary errors={fieldErrors} />
      {errors.form ? (
        <InlineAlert tone="danger" title="Could not update contractor">
          {errors.form}
        </InlineAlert>
      ) : null}

      <FormSection
        title="Contractor review link"
        description="Send a fresh secure link for reviewing assigned documents. Previously sent links are invalidated."
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">{contractor.email}</p>
            <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
              The link expires with the access window or after 30 days.
            </p>
          </div>
          {canResendDocumentLink ? (
            <Button
              type="button"
              variant="outline"
              disabled={
                resendLink.isPending ||
                contractor.status === "revoked" ||
                contractor.status === "expired" ||
                new Date(contractor.access_to).getTime() <= Date.now()
              }
              isLoading={resendLink.isPending}
              onClick={() => resendLink.mutate(contractor.id)}
            >
              <Mail aria-hidden className="size-4" />
              Resend magic link
            </Button>
          ) : (
            <span className="text-xs text-[var(--vms-ink-muted)]">
              Your Site role cannot send contractor links.
            </span>
          )}
        </div>
      </FormSection>

      <FormSection
        title="Access window"
        description="The gate honours this window only; extend it before the current one ends."
      >
        <FormHint>
          {siteTimezone
            ? `Times are shown in the Site time zone (${siteTimezone}).`
            : "Loading the Site time zone before access can be changed."}
        </FormHint>
        <div className="grid gap-4">
          <Field
            id="contractor-edit-from"
            label="Allowed from"
            required
            error={errors[FIELD_IDS.access_from]}
          >
            {(control) => (
              <input
                {...control}
                type="datetime-local"
                className={`${fieldControlClassName} min-w-0`}
                value={draft.access_from}
                onChange={(event) => update("access_from", event.target.value)}
                disabled={terminal || !siteTimezone}
              />
            )}
          </Field>
          <Field
            id="contractor-edit-to"
            label="Allowed until"
            required
            error={errors[FIELD_IDS.access_to]}
          >
            {(control) => (
              <input
                {...control}
                type="datetime-local"
                className={`${fieldControlClassName} min-w-0`}
                value={draft.access_to}
                onChange={(event) => update("access_to", event.target.value)}
                disabled={terminal || !siteTimezone}
              />
            )}
          </Field>
        </div>
        <div className="flex flex-wrap gap-2">
          {[7, 14, 30].map((days) => (
            <Button
              key={days}
              type="button"
              variant="outline"
              size="sm"
              disabled={terminal || !siteTimezone}
              onClick={() => {
                update(
                  "access_to",
                  contractorExtendedAccessEnd(
                    draft.access_to,
                    days,
                    siteTimezone,
                  ),
                );
              }}
            >
              +{days} days
            </Button>
          ))}
        </div>
      </FormSection>

      <FormSection
        title="Status"
        description="Suspending stops new scans without deleting the record."
      >
        <Field
          id="contractor-edit-status"
          label="Contractor status"
          error={errors[FIELD_IDS.status]}
        >
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={draft.status}
              onChange={(event) =>
                update("status", event.target.value as ContractorStatus)
              }
              disabled={terminal}
            >
              {MANAGEABLE_STATUSES.filter(
                (status) =>
                  status !== "revoked" || contractor.status === "revoked",
              ).map((status) => (
                <option key={status} value={status}>
                  {contractorStatusLabel(status)}
                </option>
              ))}
            </select>
          )}
        </Field>
      </FormSection>

      <FormSection
        title="Permit"
        description="The Site generates the permit reference and includes it in the contractor's invitation."
        icon={ShieldCheck}
      >
        <Switch
          checked={draft.requires_permit}
          onChange={(next) => update("requires_permit", next)}
          label="Permit required"
          description="Turn off only when the Site no longer requires a permit."
          disabled={terminal}
        />
        {draft.requires_permit ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-3">
              <p className="text-xs font-medium text-[var(--vms-ink-muted)]">
                Generated permit reference
              </p>
              <p className="mt-1 font-mono text-sm font-semibold">
                {contractor.permit_reference || "Generated when saved"}
              </p>
            </div>
            <Field
              id="contractor-edit-permit-expiry"
              label="Permit expires"
              required
              error={errors[FIELD_IDS.permit_expires_at]}
            >
              {(control) => (
                <input
                  {...control}
                  type="date"
                  className={fieldControlClassName}
                  value={draft.permit_expires_at}
                  onChange={(event) =>
                    update("permit_expires_at", event.target.value)
                  }
                  disabled={terminal}
                />
              )}
            </Field>
          </div>
        ) : null}
      </FormSection>

      <FormSection
        title="Documents"
        description="Manage documents linked to this contractor or add files to the Site library."
      >
        <DocumentAssignmentPicker
          siteId={siteId}
          documentIds={draft.documentIds}
          folderIds={draft.folderIds}
          selectedDocuments={(contractor.documents ?? []).map((document) => ({
            id: document.id,
            title: document.title,
            category: document.category as
              | "agreement"
              | "policy"
              | "receipt"
              | "identity"
              | "permit"
              | "other",
            original_name: document.original_name,
            mime_type: document.mime_type,
            size_bytes: document.size_bytes,
            url: document.url,
            requires_acknowledgement: document.requires_acknowledgement,
          }))}
          canSelect={canAssignDocuments}
          canUpload={canCreateDocuments}
          disabled={terminal || pendingUploads > 0}
          onUploadStateChange={(uploading) =>
            setPendingUploads(uploading ? 1 : 0)
          }
          onDocumentIdsChange={(ids) => update("documentIds", ids)}
          onFolderIdsChange={(ids) => update("folderIds", ids)}
        />
      </FormSection>

      <FormSection
        title="Photos"
        description="Identity or site photos kept with the contractor record."
      >
        <AttachmentManager
          entityType="contractor"
          entityId={contractor.id}
          category="gallery"
          variant="gallery"
          title="Contractor photos"
        />
      </FormSection>

      <FormSection
        title="Context"
        description="Internal notes for the site team."
      >
        <Field
          id="contractor-edit-purpose"
          label="Purpose"
          error={errors[FIELD_IDS.purpose]}
        >
          {(control) => (
            <input
              {...control}
              className={fieldControlClassName}
              value={draft.purpose}
              onChange={(event) => update("purpose", event.target.value)}
              disabled={terminal}
            />
          )}
        </Field>
        <Field
          id="contractor-edit-notes"
          label="Notes"
          error={errors[FIELD_IDS.notes]}
        >
          {(control) => (
            <textarea
              {...control}
              className={`${fieldControlClassName} resize-none`}
              rows={3}
              value={draft.notes}
              onChange={(event) => update("notes", event.target.value)}
              disabled={terminal}
            />
          )}
        </Field>
      </FormSection>
    </FormDrawer>
  );
}
