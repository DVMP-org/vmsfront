"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { formatFileSize } from "@/features/files/lib";
import { titleCase } from "@/lib/strings";

import { useDocumentTemplates } from "./queries";
import {
  DOCUMENT_CATEGORIES,
  type DocumentCategory,
  type DocumentUpdateInput,
  type LibraryDocument,
  type LibraryDocumentFolder,
} from "./types";
import { DocumentFormField, documentControlClass } from "./DocumentFormField";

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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;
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
    } catch {
      // The mutation displays the API error and leaves the form available.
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
        <DocumentFormField label="Title">
          <input
            autoFocus
            className={documentControlClass}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={255}
            required
          />
        </DocumentFormField>
        <DocumentFormField label="Category">
          <select
            className={documentControlClass}
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as DocumentCategory)
            }
          >
            {DOCUMENT_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {titleCase(item)}
              </option>
            ))}
          </select>
        </DocumentFormField>
        {!document.is_template ? (
          <DocumentFormField label="Based on template">
            <select
              className={documentControlClass}
              value={templateId}
              disabled={templates.isPending || templates.isError}
              onChange={(event) => setTemplateId(event.target.value)}
            >
              <option value="">No template</option>
              {templates.data?.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.title}
                </option>
              ))}
            </select>
          </DocumentFormField>
        ) : null}
        <div className="border-b border-[var(--vms-line)] pb-1 pt-1 lg:col-span-2">
          <h3 className="text-sm font-semibold">Library location</h3>
          <p className="text-xs text-[var(--vms-ink-muted)]">
            Keep the document Site-wide or associate it with a Place.
          </p>
        </div>
        <DocumentFormField label="Place">
          <select
            className={documentControlClass}
            value={document.is_template ? "" : placeId}
            disabled={document.is_template}
            onChange={(event) => setPlaceId(event.target.value)}
          >
            <option value="">Site-wide document</option>
            {places.map((place) => (
              <option key={place.id} value={place.id}>
                {place.name}
              </option>
            ))}
          </select>
        </DocumentFormField>
        <DocumentFormField label="Folder">
          <select
            className={documentControlClass}
            value={document.is_template ? "" : folderId}
            disabled={document.is_template}
            onChange={(event) => setFolderId(event.target.value)}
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
        </DocumentFormField>
        <div className="border-b border-[var(--vms-line)] pb-1 pt-1 lg:col-span-2">
          <h3 className="text-sm font-semibold">Tracking and notes</h3>
          <p className="text-xs text-[var(--vms-ink-muted)]">
            Set an expiry, add a description, and define the acknowledgement
            default.
          </p>
        </div>
        <DocumentFormField label="Expiry date">
          <input
            type="date"
            className={documentControlClass}
            value={document.is_template ? "" : expiresOn}
            disabled={document.is_template}
            onChange={(event) => setExpiresOn(event.target.value)}
          />
        </DocumentFormField>
        <DocumentFormField label="Description">
          <textarea
            className={`${documentControlClass} min-h-20 resize-y`}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={10000}
          />
        </DocumentFormField>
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
      </form>
    </Modal>
  );
}
