"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, UserRoundPlus } from "lucide-react";

import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormDrawer, FormHint } from "@/components/ui/form/FormDrawer";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { FormSection } from "@/components/ui/form/FormSection";
import { Switch } from "@/components/ui/Switch";
import { FileUploader } from "@/features/files/components/FileUploader";
import {
  fromDateInputValue,
  fromZonedDateTimeInputValue,
} from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { DocumentAssignmentPicker } from "@/features/documents/DocumentAssignmentPicker";
import { useCreateDocument, useUploadDocument } from "@/features/documents/queries";

import { useCreateContractor } from "../queries";
import { contractorDefaultAccessWindow } from "../lib";

interface Draft {
  contact_name: string;
  email: string;
  company_name: string;
  phone: string;
  purpose: string;
  access_from: string;
  access_to: string;
  requires_permit: boolean;
  permit_reference: string;
  permit_expires_at: string;
  notes: string;
  documentIds: string[];
  folderIds: string[];
}

function defaultDraft(timeZone?: string | null): Draft {
  return {
    contact_name: "",
    email: "",
    company_name: "",
    phone: "",
    purpose: "",
    ...contractorDefaultAccessWindow(timeZone),
    requires_permit: false,
    permit_reference: "",
    permit_expires_at: "",
    notes: "",
    documentIds: [],
    folderIds: [],
  };
}

/**
 * Contractors are Site records, not Party records: registering one invites an
 * external person or firm for a bounded window and, when required, records the
 * permit that lets them on Site.
 */
export function CreateContractorDrawer({
  isOpen,
  onClose,
  siteId,
  siteTimezone,
  canAssignDocuments,
  canCreateDocuments,
}: {
  isOpen: boolean;
  onClose: () => void;
  siteId?: string | null;
  siteTimezone?: string | null;
  canAssignDocuments: boolean;
  canCreateDocuments: boolean;
}) {
  const [draft, setDraft] = useState<Draft>(defaultDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingUploads, setPendingUploads] = useState(0);
  const mutation = useCreateContractor(siteId);
  const uploadDocument = useUploadDocument(siteId ?? "");
  const createDocument = useCreateDocument(siteId ?? "");

  useEffect(() => {
    if (!isOpen) return;
    setDraft(defaultDraft(siteTimezone));
    setErrors({});
    setPendingUploads(0);
    mutation.reset();
    // Reset on open or Site-zone change, never while the draft is being edited.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, siteTimezone]);

  function update<Key extends keyof Draft>(key: Key, value: Draft[Key]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (draft.contact_name.trim().length < 2) {
      next.contact_name = "Enter the contractor's name.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      next.email = "Enter a valid email address.";
    }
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
        contact_name: draft.contact_name.trim(),
        email: draft.email.trim(),
        company_name: draft.company_name.trim() || null,
        phone: draft.phone.trim() || null,
        purpose: draft.purpose.trim() || null,
        requires_permit: draft.requires_permit,
        permit_reference: draft.requires_permit
          ? draft.permit_reference.trim()
          : null,
        permit_expires_at:
          draft.requires_permit && draft.permit_expires_at
            ? fromDateInputValue(draft.permit_expires_at)?.toISOString() ?? null
            : null,
        access_from: accessFrom.toISOString(),
        access_to: accessTo.toISOString(),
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

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Register contractor"
      description="The contractor is registered for this Site and emailed their access window."
      onSubmit={submit}
      submitLabel="Register contractor"
      isSubmitting={mutation.isPending || pendingUploads > 0}
      canSubmit={Boolean(siteId && siteTimezone) && pendingUploads === 0}
      error={serverError}
      footerNote="Contractors never appear in the tenant or employee directories."
      size="lg"
    >
      <FormErrorSummary errors={errors} />

      <FormSection
        title="Contractor"
        description="The person or firm arriving on Site."
        icon={UserRoundPlus}
      >
        <Field
          id="contractor-name"
          label="Contact name"
          required
          error={errors.contact_name}
        >
          {(control) => (
            <input
              {...control}
              className={fieldControlClassName}
              value={draft.contact_name}
              onChange={(event) => update("contact_name", event.target.value)}
              placeholder="e.g. Ada Field"
              autoComplete="name"
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="contractor-email"
            label="Email"
            required
            error={errors.email}
          >
            {(control) => (
              <input
                {...control}
                type="email"
                inputMode="email"
                autoComplete="email"
                className={fieldControlClassName}
                value={draft.email}
                onChange={(event) => update("email", event.target.value)}
                placeholder="ada@vendor.example"
              />
            )}
          </Field>
          <Field id="contractor-phone" label="Phone">
            {(control) => (
              <input
                {...control}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                className={fieldControlClassName}
                value={draft.phone}
                onChange={(event) => update("phone", event.target.value)}
              />
            )}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="contractor-company" label="Company">
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                value={draft.company_name}
                onChange={(event) => update("company_name", event.target.value)}
                placeholder="e.g. Field Facilities"
                autoComplete="organization"
              />
            )}
          </Field>
          <Field id="contractor-purpose" label="Purpose">
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                value={draft.purpose}
                onChange={(event) => update("purpose", event.target.value)}
                placeholder="e.g. HVAC service"
              />
            )}
          </Field>
        </div>
      </FormSection>

      <FormSection
        title="Access window"
        description="Contractors are time-bounded by definition; the window is enforced at the gate."
      >
        <FormHint>
          {siteTimezone
            ? `Enter times in the Site time zone (${siteTimezone}).`
            : "Loading the Site time zone before access can be set."}
        </FormHint>
        <div className="grid gap-4">
          <Field
            id="contractor-access-from"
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
                disabled={!siteTimezone}
              />
            )}
          </Field>
          <Field
            id="contractor-access-to"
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
                disabled={!siteTimezone}
              />
            )}
          </Field>
        </div>
      </FormSection>

      <FormSection
        title="Permit"
        description="Switch this on when the Site requires a permit before entry."
        icon={ShieldCheck}
      >
        <Switch
          checked={draft.requires_permit}
          onChange={(next) => update("requires_permit", next)}
          label="Permit required"
          description="The invitation states the permit reference and expiry."
        />
        {draft.requires_permit ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="contractor-permit-reference"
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
                  placeholder="e.g. PRM-2043"
                />
              )}
            </Field>
            <Field
              id="contractor-permit-expiry"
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
                />
              )}
            </Field>
          </div>
        ) : null}
      </FormSection>

      <FormSection
        title="Documents"
        description="Assign shared Site documents or folders. Required acknowledgements are sent to the contractor by secure email link."
      >
        <div className="space-y-4">
          {canAssignDocuments && siteId ? (
            <DocumentAssignmentPicker
              siteId={siteId}
              documentIds={draft.documentIds}
              folderIds={draft.folderIds}
              onDocumentIdsChange={(ids) => update("documentIds", ids)}
              onFolderIdsChange={(ids) => update("folderIds", ids)}
            />
          ) : null}
          {canCreateDocuments && siteId ? (
              <FileUploader
                kind="document"
                multiple
                disabled={pendingUploads > 0}
                label="Add new documents"
                helper="New files are saved to the Site document library and assigned to this contractor when you register them."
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
                    setDraft((current) => ({
                      ...current,
                      documentIds: [...new Set([...current.documentIds, document.id])],
                    }));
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
        title="Notes"
        description="Internal context for the site team."
      >
        <Field id="contractor-notes" label="Notes">
          {(control) => (
            <textarea
              {...control}
              className={`${fieldControlClassName} resize-none`}
              rows={3}
              value={draft.notes}
              onChange={(event) => update("notes", event.target.value)}
              placeholder="Site induction completed, PPE provided…"
            />
          )}
        </Field>
      </FormSection>

    </FormDrawer>
  );
}
