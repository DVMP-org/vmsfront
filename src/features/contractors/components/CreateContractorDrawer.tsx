"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, UserRoundPlus } from "lucide-react";

import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormDrawer, FormHint } from "@/components/ui/form/FormDrawer";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { FormSection } from "@/components/ui/form/FormSection";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Switch } from "@/components/ui/Switch";
import { DocumentAssignmentPicker } from "@/features/documents/DocumentAssignmentPicker";
import {
  fromDateInputValue,
  fromZonedDateTimeInputValue,
} from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";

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
    permit_expires_at: "",
    notes: "",
    documentIds: [],
    folderIds: [],
  };
}

const FIELD_IDS = {
  contact_name: "contractor-name",
  email: "contractor-email",
  company_name: "contractor-company",
  phone: "contractor-phone",
  purpose: "contractor-purpose",
  access_from: "contractor-access-from",
  access_to: "contractor-access-to",
  permit_expires_at: "contractor-permit-expiry",
  notes: "contractor-notes",
} as const;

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
  canCreateDocuments,
  canAssignDocuments,
}: {
  isOpen: boolean;
  onClose: () => void;
  siteId?: string | null;
  siteTimezone?: string | null;
  canCreateDocuments: boolean;
  canAssignDocuments: boolean;
}) {
  const [draft, setDraft] = useState<Draft>(defaultDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingUploads, setPendingUploads] = useState(0);
  const mutation = useCreateContractor(siteId);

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
    if (draft.contact_name.trim().length < 2) {
      next[FIELD_IDS.contact_name] = "Enter the contractor's name.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      next[FIELD_IDS.email] = "Enter a valid email address.";
    }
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
      if (!fromDateInputValue(draft.permit_expires_at)) {
        next[FIELD_IDS.permit_expires_at] = "Record when the permit expires.";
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
        permit_expires_at:
          draft.requires_permit && draft.permit_expires_at
            ? (fromDateInputValue(draft.permit_expires_at)?.toISOString() ??
              null)
            : null,
        access_from: accessFrom.toISOString(),
        access_to: accessTo.toISOString(),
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

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Register contractor"
      description="The contractor receives an email with their access window, secure document link and, when required, a generated permit reference."
      onSubmit={submit}
      submitLabel="Register contractor"
      isSubmitting={mutation.isPending || pendingUploads > 0}
      canSubmit={Boolean(siteId && siteTimezone) && pendingUploads === 0}
      footerNote="Contractors never appear in the tenant or employee directories."
      size="lg"
    >
      <FormErrorSummary errors={fieldErrors} />
      {errors.form ? (
        <InlineAlert tone="danger" title="Could not register contractor">
          {errors.form}
        </InlineAlert>
      ) : null}

      <FormSection
        title="Contractor"
        description="The person or firm arriving on Site."
        icon={UserRoundPlus}
      >
        <Field
          id="contractor-name"
          label="Contact name"
          required
          error={errors[FIELD_IDS.contact_name]}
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
            error={errors[FIELD_IDS.email]}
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
          <Field
            id="contractor-phone"
            label="Phone"
            error={errors[FIELD_IDS.phone]}
          >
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
          <Field
            id="contractor-company"
            label="Company"
            error={errors[FIELD_IDS.company_name]}
          >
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
          <Field
            id="contractor-purpose"
            label="Purpose"
            error={errors[FIELD_IDS.purpose]}
          >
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
            error={errors[FIELD_IDS.access_from]}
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
            error={errors[FIELD_IDS.access_to]}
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
          description="A permit reference is generated automatically and included in the invitation."
        />
        {draft.requires_permit ? (
          <div className="grid gap-4">
            <Field
              id="contractor-permit-expiry"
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
                />
              )}
            </Field>
          </div>
        ) : null}
      </FormSection>

      <FormSection
        title="Documents"
        description="Choose existing Site documents or add new files to the library and link them to this contractor."
      >
        {siteId ? (
          <DocumentAssignmentPicker
            siteId={siteId}
            documentIds={draft.documentIds}
            folderIds={draft.folderIds}
            canSelect={canAssignDocuments}
            canUpload={canCreateDocuments}
            disabled={pendingUploads > 0}
            onUploadStateChange={(uploading) =>
              setPendingUploads(uploading ? 1 : 0)
            }
            onDocumentIdsChange={(ids) => update("documentIds", ids)}
            onFolderIdsChange={(ids) => update("folderIds", ids)}
          />
        ) : (
          <p className="text-sm text-[var(--vms-ink-muted)]">
            Choose a Site before adding documents.
          </p>
        )}
      </FormSection>

      <FormSection
        title="Notes"
        description="Internal context for the site team."
      >
        <Field
          id="contractor-notes"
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
              placeholder="Site induction completed, PPE provided…"
            />
          )}
        </Field>
      </FormSection>
    </FormDrawer>
  );
}
