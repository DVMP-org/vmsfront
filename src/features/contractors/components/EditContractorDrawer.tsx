"use client";

import { useEffect, useState } from "react";
import { Mail, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormDrawer, FormHint } from "@/components/ui/form/FormDrawer";
import { AttachmentManager } from "@/features/files/components/AttachmentManager";
import { attachmentUrl } from "@/features/files/api";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { FormSection } from "@/components/ui/form/FormSection";
import { Switch } from "@/components/ui/Switch";
import {
  fromDateInputValue,
  fromZonedDateTimeInputValue,
  toDateInputValue,
  toZonedDateTimeInputValue,
} from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { DocumentAssignmentPicker } from "@/features/documents/DocumentAssignmentPicker";
import { FileUploader } from "@/features/files/components/FileUploader";
import { useCreateDocument, useUploadDocument } from "@/features/documents/queries";

import type { Contractor, ContractorStatus } from "../api";
import {
  contractorExtendedAccessEnd,
  contractorStatusLabel,
} from "../lib";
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

interface Draft {
  access_from: string;
  access_to: string;
  status: ContractorStatus;
  requires_permit: boolean;
  permit_reference: string;
  permit_expires_at: string;
  purpose: string;
  notes: string;
  documentIds: string[];
  folderIds: string[];
}

function draftFrom(
  contractor: Contractor,
  timeZone?: string | null,
): Draft {
  return {
    access_from: timeZone
      ? toZonedDateTimeInputValue(contractor.access_from, timeZone)
      : "",
    access_to: timeZone
      ? toZonedDateTimeInputValue(contractor.access_to, timeZone)
      : "",
    status: contractor.status,
    requires_permit: contractor.requires_permit,
    permit_reference: contractor.permit_reference ?? "",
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
  contractor: Contractor | null;
  siteId?: string | null;
  siteTimezone?: string | null;
  canAssignDocuments: boolean;
  canCreateDocuments: boolean;
  canResendDocumentLink: boolean;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingUploads, setPendingUploads] = useState(0);
  const mutation = useUpdateContractor(siteId);
  const resendLink = useResendContractorDocumentLink(siteId);
  const uploadDocument = useUploadDocument(siteId ?? "");
  const createDocument = useCreateDocument(siteId ?? "");

  useEffect(() => {
    if (!contractor) {
      setDraft(null);
      return;
    }
    setDraft(draftFrom(contractor, siteTimezone));
    setErrors({});
    setPendingUploads(0);
    mutation.reset();
    // Reset when the record or Site zone changes; typing must not reset it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contractor?.id, siteTimezone]);

  if (!contractor || !draft) return null;

  function update<Key extends keyof Draft>(key: Key, value: Draft[Key]) {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!contractor || !draft) return;
    const next: Record<string, string> = {};
    let accessFrom: Date | null = null;
    let accessTo: Date | null = null;
    if (!siteTimezone) {
      next.access_from = "Wait for the Site time zone before setting access.";
    } else if (!draft.access_from) {
      next.access_from = "Set when the contractor may start on Site.";
    } else {
      try {
        accessFrom = fromZonedDateTimeInputValue(
          draft.access_from,
          siteTimezone,
        );
      } catch (error) {
        next.access_from =
          error instanceof Error ? error.message : "Enter a valid Site time.";
      }
    }
    if (!siteTimezone) {
      next.access_to = "Wait for the Site time zone before setting access.";
    } else if (!draft.access_to) {
      next.access_to = "Set when the contractor must leave the Site.";
    } else {
      try {
        accessTo = fromZonedDateTimeInputValue(draft.access_to, siteTimezone);
      } catch (error) {
        next.access_to =
          error instanceof Error ? error.message : "Enter a valid Site time.";
      }
      if (accessFrom && accessTo && accessTo <= accessFrom) {
        next.access_to = "Access must end after it starts.";
      }
    }
    if (draft.requires_permit) {
      if (!draft.permit_reference.trim()) {
        next.permit_reference = "Record the permit reference.";
      }
      if (!fromDateInputValue(draft.permit_expires_at)) {
        next.permit_expires_at = "Record when the permit expires.";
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
        permit_reference: draft.requires_permit
          ? draft.permit_reference.trim()
          : null,
        permit_expires_at:
          draft.requires_permit && draft.permit_expires_at
            ? fromDateInputValue(draft.permit_expires_at)?.toISOString() ?? null
            : null,
        purpose: draft.purpose.trim() || null,
        notes: draft.notes.trim() || null,
        document_ids: draft.documentIds,
        folder_ids: draft.folderIds,
      },
      { onSuccess: onClose },
    );
  }

  const serverError = mutation.error
    ? parseApiError(mutation.error).message
    : null;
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
      error={serverError}
      size="lg"
      footerNote={
        !siteTimezone
          ? "Loading the Site time zone before access can be changed."
          : terminal
          ? "Revoked contractors are read-only records kept for audit."
          : "Changes apply to the next gate scan; the contractor is not re-invited."
      }
    >
      <FormErrorSummary errors={errors} />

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
            error={errors.access_from}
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
            error={errors.access_to}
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
        <Field id="contractor-edit-status" label="Contractor status">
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
        description="Permit details appear on the contractor's invitation."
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
            <Field
              id="contractor-edit-permit-reference"
              label="Permit reference"
              required
              error={errors.permit_reference}
            >
              {(control) => (
                <input
                  {...control}
                  className={fieldControlClassName}
                  value={draft.permit_reference}
                  onChange={(event) =>
                    update("permit_reference", event.target.value)
                  }
                  disabled={terminal}
                />
              )}
            </Field>
            <Field
              id="contractor-edit-permit-expiry"
              label="Permit expires"
              required
              error={errors.permit_expires_at}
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
        title="Shared documents"
        description="Assign Site library documents or folders. Acknowledgements are tracked on this contractor’s document links."
      >
        <div className="space-y-4">
          {canAssignDocuments && siteId ? (
            <>
            <DocumentAssignmentPicker
              siteId={siteId}
              documentIds={draft.documentIds}
              folderIds={draft.folderIds}
              disabled={terminal}
              onDocumentIdsChange={(ids) => update("documentIds", ids)}
              onFolderIdsChange={(ids) => update("folderIds", ids)}
            />
            {contractor.documents?.length ? (
              <ul className="mt-3 divide-y divide-[var(--vms-line)] rounded-lg border border-[var(--vms-line)]">
                {contractor.documents.map((document) => (
                  <li key={document.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <a href={attachmentUrl(document.url) ?? undefined} target="_blank" rel="noreferrer" className="text-sm font-medium underline-offset-2 hover:underline">{document.title}</a>
                    {document.requires_acknowledgement ? (
                      <span className={`text-xs ${document.acknowledged_at ? "text-[var(--vms-success)]" : "text-[var(--vms-warning)]"}`}>
                        {document.acknowledged_at ? "Acknowledged" : "Awaiting acknowledgement"}
                      </span>
                    ) : <span className="text-xs text-[var(--vms-ink-muted)]">No acknowledgement required</span>}
                  </li>
                ))}
              </ul>
            ) : null}
            </>
          ) : null}
          {canCreateDocuments && siteId ? (
            <FileUploader
              kind="document"
              multiple
              disabled={terminal || pendingUploads > 0}
              label="Upload new shared documents"
              helper="New files are saved to the Site document library and linked to this contractor when you save."
              onUpload={async (file, onProgress) => {
                setPendingUploads((count) => count + 1);
                try {
                  const uploaded = await uploadDocument.mutateAsync({ file, onProgress });
                  const document = await createDocument.mutateAsync({
                    file_id: uploaded.file_id,
                    title: file.name.replace(/\.[^.]+$/, ""),
                    category: "other",
                    place_id: null,
                    is_template: false,
                    requires_acknowledgement: false,
                  });
                  setDraft((current) =>
                    current
                      ? {
                          ...current,
                          documentIds: [...new Set([...current.documentIds, document.id])],
                        }
                      : current,
                  );
                } finally {
                  setPendingUploads((count) => Math.max(0, count - 1));
                }
              }}
            />
          ) : null}
          {!canAssignDocuments && !canCreateDocuments ? (
            <p className="text-sm text-[var(--vms-ink-muted)]">Your Site role cannot view the document library.</p>
          ) : null}
        </div>
      </FormSection>

      <FormSection
        title="Private contractor files"
        description="Internal record attachments. Use Shared documents to create library entries and share them through the contractor review link."
      >
        <AttachmentManager
          entityType="contractor"
          entityId={contractor.id}
          category="document"
          variant="documents"
          title="Contractor documents"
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
        <Field id="contractor-edit-purpose" label="Purpose">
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
        <Field id="contractor-edit-notes" label="Notes">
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
