"use client";

import { useState, type FormEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { fieldControlClassName as documentControlClass } from "@/components/ui/form/Field";
import { ErrorMessage } from "@/components/ui/form/ErrorMessage";
import { titleCase } from "@/lib/strings";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";

import {
  DOCUMENT_CATEGORIES,
  type DocumentBulkUpdateInput,
  type DocumentCategory,
  type LibraryDocument,
  type LibraryDocumentFolder,
} from "./types";

type PlaceOption = { id: string; name: string };
type BulkChanges = DocumentBulkUpdateInput["changes"];

export function BulkDocumentEditDialog({
  documents,
  places,
  folders,
  isSaving,
  onClose,
  onSave,
}: {
  documents: LibraryDocument[];
  places: PlaceOption[];
  folders: LibraryDocumentFolder[];
  isSaving: boolean;
  onClose: () => void;
  onSave: (changes: BulkChanges) => Promise<unknown>;
}) {
  const [applyCategory, setApplyCategory] = useState(false);
  const [category, setCategory] = useState<DocumentCategory>("agreement");
  const [applyPlace, setApplyPlace] = useState(false);
  const [placeId, setPlaceId] = useState("");
  const [applyFolder, setApplyFolder] = useState(false);
  const [folderId, setFolderId] = useState("");
  const [applyExpiry, setApplyExpiry] = useState(false);
  const [expiresOn, setExpiresOn] = useState("");
  const [applyDescription, setApplyDescription] = useState(false);
  const [description, setDescription] = useState("");
  const [applyAcknowledgement, setApplyAcknowledgement] = useState(false);
  const [requiresAcknowledgement, setRequiresAcknowledgement] =
    useState("false");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");

  function clearFieldError(field: string) {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }
  const containsTemplate = documents.some((document) => document.is_template);
  const hasChanges =
    applyCategory ||
    applyPlace ||
    applyFolder ||
    applyExpiry ||
    applyDescription ||
    applyAcknowledgement;
  const invalidTemplateChange =
    containsTemplate &&
    ((applyPlace && Boolean(placeId)) ||
      (applyFolder && Boolean(folderId)) ||
      (applyExpiry && Boolean(expiresOn)) ||
      (applyAcknowledgement && requiresAcknowledgement === "true"));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const changes: BulkChanges = {};
    if (applyCategory) changes.category = category;
    if (applyPlace) changes.place_id = placeId || null;
    if (applyFolder) changes.folder_id = folderId || null;
    if (applyExpiry) changes.expires_on = expiresOn || null;
    if (applyDescription) changes.description = description.trim() || null;
    if (applyAcknowledgement)
      changes.requires_acknowledgement = requiresAcknowledgement === "true";
    setFieldErrors({});
    setFormError("");
    try {
      await onSave(changes);
      onClose();
    } catch (cause) {
      const parsed = parseApiError(cause);
      const mapped = mapApiFieldErrors(parsed.fieldErrors, {
        category: "bulk-category",
        place_id: "bulk-place",
        folder_id: "bulk-folder",
        expires_on: "bulk-expiry",
        description: "bulk-description",
        requires_acknowledgement: "bulk-acknowledgement",
      });
      setFieldErrors(mapped.errors);
      setFormError(
        mapped.hasUnmappedErrors || !Object.keys(mapped.errors).length
          ? parsed.message
          : "",
      );
    }
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Edit ${documents.length} documents`}
      description="Choose only the fields to apply. Unchecked fields stay unchanged on every selected document."
      size="lg"
      bodyClassName="min-h-0 p-4 sm:p-5"
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="site-documents-bulk-edit-form"
            isLoading={isSaving}
            disabled={!hasChanges || invalidTemplateChange}
          >
            Apply changes
          </Button>
        </div>
      }
    >
      <form
        id="site-documents-bulk-edit-form"
        onSubmit={submit}
        className="space-y-4"
      >
        <p className="text-xs text-[var(--vms-ink-muted)]">
          Titles are edited one at a time. To clear a Place, folder, expiry or
          description, apply that field and choose its empty option.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <BulkField
            label="Category"
            checked={applyCategory}
            onCheckedChange={setApplyCategory}
            id="bulk-category"
            error={fieldErrors["bulk-category"]}
          >
            <select
              id="bulk-category"
              aria-invalid={fieldErrors["bulk-category"] ? true : undefined}
              className={documentControlClass}
              value={category}
              disabled={!applyCategory}
              onChange={(event) => {
                setCategory(event.target.value as DocumentCategory);
                clearFieldError("bulk-category");
              }}
            >
              {DOCUMENT_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {titleCase(item)}
                </option>
              ))}
            </select>
          </BulkField>
          <BulkField
            label="Place"
            checked={applyPlace}
            onCheckedChange={setApplyPlace}
            id="bulk-place"
            error={fieldErrors["bulk-place"]}
          >
            <select
              id="bulk-place"
              aria-invalid={fieldErrors["bulk-place"] ? true : undefined}
              className={documentControlClass}
              value={placeId}
              disabled={!applyPlace}
              onChange={(event) => {
                setPlaceId(event.target.value);
                clearFieldError("bulk-place");
              }}
            >
              <option value="">Site-wide document</option>
              {places.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name}
                </option>
              ))}
            </select>
          </BulkField>
          <BulkField
            label="Folder"
            checked={applyFolder}
            onCheckedChange={setApplyFolder}
            id="bulk-folder"
            error={fieldErrors["bulk-folder"]}
          >
            <select
              id="bulk-folder"
              aria-invalid={fieldErrors["bulk-folder"] ? true : undefined}
              className={documentControlClass}
              value={folderId}
              disabled={!applyFolder}
              onChange={(event) => {
                setFolderId(event.target.value);
                clearFieldError("bulk-folder");
              }}
            >
              <option value="">Root (no folder)</option>
              {folders.map((folder) => (
                <option
                  key={folder.id}
                  value={folder.id}
                  disabled={containsTemplate}
                >
                  {folder.parent_folder_id
                    ? `${folders.find((parent) => parent.id === folder.parent_folder_id)?.name ?? ""} / `
                    : ""}
                  {folder.name}
                </option>
              ))}
            </select>
          </BulkField>
          <BulkField
            label="Expiry date"
            checked={applyExpiry}
            onCheckedChange={setApplyExpiry}
            id="bulk-expiry"
            error={fieldErrors["bulk-expiry"]}
          >
            <input
              id="bulk-expiry"
              aria-invalid={fieldErrors["bulk-expiry"] ? true : undefined}
              type="date"
              className={documentControlClass}
              value={expiresOn}
              disabled={!applyExpiry}
              onChange={(event) => {
                setExpiresOn(event.target.value);
                clearFieldError("bulk-expiry");
              }}
            />
          </BulkField>
          <BulkField
            label="Acknowledgement"
            checked={applyAcknowledgement}
            onCheckedChange={setApplyAcknowledgement}
            id="bulk-acknowledgement"
            error={fieldErrors["bulk-acknowledgement"]}
          >
            <select
              id="bulk-acknowledgement"
              aria-invalid={
                fieldErrors["bulk-acknowledgement"] ? true : undefined
              }
              className={documentControlClass}
              value={requiresAcknowledgement}
              disabled={!applyAcknowledgement}
              onChange={(event) => {
                setRequiresAcknowledgement(event.target.value);
                clearFieldError("bulk-acknowledgement");
              }}
            >
              <option value="false">Not required</option>
              <option value="true" disabled={containsTemplate}>
                Required
              </option>
            </select>
          </BulkField>
          <BulkField
            label="Description"
            checked={applyDescription}
            onCheckedChange={setApplyDescription}
            id="bulk-description"
            error={fieldErrors["bulk-description"]}
          >
            <textarea
              id="bulk-description"
              aria-invalid={
                fieldErrors["bulk-description"] ? true : undefined
              }
              className={`${documentControlClass} min-h-20 resize-y`}
              value={description}
              disabled={!applyDescription}
              maxLength={10000}
              onChange={(event) => {
                setDescription(event.target.value);
                clearFieldError("bulk-description");
              }}
            />
          </BulkField>
        </div>
        <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
          Acknowledgement is the default for future assignments. Existing lease
          and contractor requirements remain on their individual records.
        </p>
        {invalidTemplateChange ? (
          <p className="text-sm text-[var(--vms-danger)]" role="alert">
            Templates must remain at the Site root, without expiry or required
            acknowledgement. Remove templates from the selection to apply those
            settings.
          </p>
        ) : null}
        {formError ? (
          <InlineAlert tone="danger" title="Documents could not be updated">
            {formError}
          </InlineAlert>
        ) : null}
      </form>
    </Modal>
  );
}

function BulkField({
  label,
  checked,
  onCheckedChange,
  id,
  error,
  children,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  id: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-lg border border-[var(--vms-line)] p-3">
      <label className="mb-2 flex min-h-8 items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onCheckedChange(event.target.checked)}
        />
        Apply {label}
      </label>
      {children}
      <ErrorMessage
        id={`${id}-error`}
        error={error}
        className="mt-1.5"
      />
    </section>
  );
}
