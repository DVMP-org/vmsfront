"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import {
  Field,
  fieldControlClassName as controlClass,
} from "@/components/ui/form/Field";
import { formatFileSize } from "@/features/files/lib";
import { titleCase } from "@/lib/strings";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";

import { useDocumentTemplates } from "./queries";
import {
  DOCUMENT_CATEGORIES,
  type DocumentCategory,
  type DocumentUpdateInput,
  type LibraryDocument,
  type LibraryDocumentFolder,
} from "./types";

type PlaceOption = { id: string; name: string };

export function DocumentEditDialog({
  siteId,
  document,
  places,
  folders,
  isSaving,
  onClose,
  onSave,
}: {
  siteId: string;
  document: LibraryDocument;
  places: PlaceOption[];
  folders: LibraryDocumentFolder[];
  isSaving: boolean;
  onClose: () => void;
  onSave: (id: string, changes: DocumentUpdateInput) => Promise<unknown>;
}) {
  const [title, setTitle] = useState(document.title);
  const [description, setDescription] = useState(document.description ?? "");
  const [category, setCategory] = useState<DocumentCategory>(document.category);
  const [placeId, setPlaceId] = useState(document.place_id ?? "");
  const [folderId, setFolderId] = useState(document.folder_id ?? "");
  const [expiresOn, setExpiresOn] = useState(document.expires_on ?? "");
  const [requiresAcknowledgement, setRequiresAcknowledgement] = useState(
    document.requires_acknowledgement,
  );
  const [templateId, setTemplateId] = useState(
    document.template_document_id ?? "",
  );
  const templates = useDocumentTemplates(siteId, !document.is_template);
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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      setFieldErrors({ title: "Enter a document title." });
      setFormError("");
      return;
    }
    setFieldErrors({});
    setFormError("");
    try {
      await onSave(document.id, {
        title: title.trim(),
        description: description.trim() || null,
        category,
        place_id: document.is_template ? null : placeId || null,
        folder_id: document.is_template ? null : folderId || null,
        template_document_id: document.is_template ? null : templateId || null,
        expires_on: document.is_template ? null : expiresOn || null,
        requires_acknowledgement: document.is_template
          ? false
          : requiresAcknowledgement,
      });
      onClose();
    } catch (cause) {
      const parsed = parseApiError(cause);
      const mapped = mapApiFieldErrors(parsed.fieldErrors, {
        title: "title",
        description: "description",
        category: "category",
        place_id: "place_id",
        folder_id: "folder_id",
        template_document_id: "template_document_id",
        expires_on: "expires_on",
        requires_acknowledgement: "requires_acknowledgement",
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
      title="Edit document"
      description="Update the document details and where it appears in this Site’s library."
      size="lg"
      bodyClassName="min-h-0 p-4 sm:p-5"
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="site-document-edit-form"
            isLoading={isSaving}
            disabled={!title.trim()}
          >
            Save changes
          </Button>
        </div>
      }
    >
      <form
        id="site-document-edit-form"
        onSubmit={submit}
        className="grid gap-3 lg:grid-cols-2"
      >
        <div className="flex min-w-0 items-center gap-3 rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-3 lg:col-span-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">
              {document.original_name}
            </p>
            <p className="text-xs text-[var(--vms-ink-muted)]">
              {formatFileSize(document.size_bytes)} · File replacement is
              managed through the Site file library.
            </p>
          </div>
        </div>
        <div className="border-b border-[var(--vms-line)] pb-1 pt-1 lg:col-span-2">
          <h3 className="text-sm font-semibold">Document details</h3>
          <p className="text-xs text-[var(--vms-ink-muted)]">
            Set a recognizable title and classification.
          </p>
        </div>
        <Field id="title" label="Title" required error={fieldErrors.title}>
          {(control) => (
            <input
              {...control}
              autoFocus
              className={controlClass}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                clearFieldError("title");
              }}
              maxLength={255}
              required
            />
          )}
        </Field>
        <Field id="category" label="Category" error={fieldErrors.category}>
          {(control) => (
            <select
              {...control}
              className={controlClass}
              value={category}
              onChange={(event) => {
                setCategory(event.target.value as DocumentCategory);
                clearFieldError("category");
              }}
            >
              {DOCUMENT_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {titleCase(item)}
                </option>
              ))}
            </select>
          )}
        </Field>
        {!document.is_template ? (
          <Field
            id="template_document_id"
            label="Based on template"
            error={fieldErrors.template_document_id}
          >
            {(control) => (
              <select
                {...control}
                className={controlClass}
                value={templateId}
                disabled={templates.isPending || templates.isError}
                onChange={(event) => {
                  setTemplateId(event.target.value);
                  clearFieldError("template_document_id");
                }}
              >
                <option value="">No template</option>
                {templates.data?.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.title}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ) : null}
        <div className="border-b border-[var(--vms-line)] pb-1 pt-1 lg:col-span-2">
          <h3 className="text-sm font-semibold">Library location</h3>
          <p className="text-xs text-[var(--vms-ink-muted)]">
            Keep the document Site-wide or associate it with a Place.
          </p>
        </div>
        <Field id="place_id" label="Place" error={fieldErrors.place_id}>
          {(control) => (
            <select
              {...control}
              className={controlClass}
              value={document.is_template ? "" : placeId}
              disabled={document.is_template}
              onChange={(event) => {
                setPlaceId(event.target.value);
                clearFieldError("place_id");
              }}
            >
              <option value="">Site-wide document</option>
              {places.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field id="folder_id" label="Folder" error={fieldErrors.folder_id}>
          {(control) => (
            <select
              {...control}
              className={controlClass}
              value={document.is_template ? "" : folderId}
              disabled={document.is_template}
              onChange={(event) => {
                setFolderId(event.target.value);
                clearFieldError("folder_id");
              }}
            >
              <option value="">Root (no folder)</option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.parent_folder_id
                    ? `${folders.find((parent) => parent.id === folder.parent_folder_id)?.name ?? ""} / `
                    : ""}
                  {folder.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="border-b border-[var(--vms-line)] pb-1 pt-1 lg:col-span-2">
          <h3 className="text-sm font-semibold">Tracking and notes</h3>
          <p className="text-xs text-[var(--vms-ink-muted)]">
            Set an expiry, add a description, and define the acknowledgement
            default.
          </p>
        </div>
        <Field id="expires_on" label="Expiry date" error={fieldErrors.expires_on}>
          {(control) => (
            <input
              {...control}
              type="date"
              className={controlClass}
              value={document.is_template ? "" : expiresOn}
              disabled={document.is_template}
              onChange={(event) => {
                setExpiresOn(event.target.value);
                clearFieldError("expires_on");
              }}
            />
          )}
        </Field>
        <Field id="description" label="Description" error={fieldErrors.description}>
          {(control) => (
            <textarea
              {...control}
              className={`${controlClass} min-h-20 resize-y`}
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                clearFieldError("description");
              }}
              maxLength={10000}
            />
          )}
        </Field>
        <div className="lg:col-span-2">
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={document.is_template ? false : requiresAcknowledgement}
              disabled={document.is_template}
              onChange={(event) =>
                setRequiresAcknowledgement(event.target.checked)
              }
            />
            Require Place members to acknowledge
          </label>
          <p className="ml-6 text-xs leading-5 text-[var(--vms-ink-muted)]">
            This sets the library default for future assignments. Existing lease
            and contractor acknowledgement requirements remain on their records.
          </p>
        </div>
        {formError ? (
          <InlineAlert
            tone="danger"
            title="Document could not be updated"
            className="lg:col-span-2"
          >
            {formError}
          </InlineAlert>
        ) : null}
      </form>
    </Modal>
  );
}
