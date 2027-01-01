"use client";

import { useState, type FormEvent } from "react";
import { FileText, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import {
  Field,
  fieldControlClassName as controlClass,
} from "@/components/ui/form/Field";
import { FileUploader } from "@/features/files/components/FileUploader";
import type { Attachment } from "@/features/files/types";
import { titleCase } from "@/lib/strings";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { formatFileSize } from "@/features/files/lib";
import {
  useCreateDocument,
  useDocumentPlaceOptions,
  useDocumentTemplates,
  useUploadDocument,
} from "./queries";
import {
  DOCUMENT_CATEGORIES,
  type DocumentCategory,
  type LibraryDocumentFolder,
} from "./types";

export function AddDocumentDialog({
  siteId,
  activeFolderId,
  folders,
  foldersLoading,
  upload,
  create,
  onClose,
  onCreated,
}: {
  siteId: string;
  activeFolderId: string | null;
  folders: LibraryDocumentFolder[];
  foldersLoading?: boolean;
  upload: ReturnType<typeof useUploadDocument>;
  create: ReturnType<typeof useCreateDocument>;
  onClose: () => void;
  onCreated: () => void;
}) {
  const templates = useDocumentTemplates(siteId, true);
  const places = useDocumentPlaceOptions(siteId);
  const [uploaded, setUploaded] = useState<Attachment | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<DocumentCategory>("other");
  const [placeId, setPlaceId] = useState("");
  const [folderId, setFolderId] = useState("");
  const [expiresOn, setExpiresOn] = useState("");
  const [requiresAcknowledgement, setRequiresAcknowledgement] = useState(false);
  const [isTemplate, setIsTemplate] = useState(false);
  const [templateId, setTemplateId] = useState("");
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

  async function uploadFile(file: File, onProgress: (percent: number) => void) {
    if (!siteId) return;
    const attachment = await upload.mutateAsync({ file, onProgress });
    setUploaded(attachment);
    setTitle(file.name.replace(/\.[^.]+$/, ""));
  }

  function resetDocumentDraft() {
    setUploaded(null);
    setTitle("");
    setDescription("");
    setCategory("other");
    setPlaceId("");
    setFolderId("");
    setExpiresOn("");
    setRequiresAcknowledgement(false);
    setIsTemplate(false);
    setTemplateId("");
    setFieldErrors({});
    setFormError("");
    onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!siteId || !uploaded) return;
    if (!title.trim()) {
      setFieldErrors({ title: "Enter a document title." });
      setFormError("");
      return;
    }
    setFieldErrors({});
    setFormError("");
    try {
      await create.mutateAsync({
        file_id: uploaded.file_id,
        title: title.trim(),
        description: description.trim() || null,
        category,
        place_id: isTemplate ? null : placeId || null,
        folder_id: isTemplate
          ? null
          : folderId === "root"
            ? null
            : folderId || activeFolderId || null,
        template_document_id: isTemplate ? null : templateId || null,
        is_template: isTemplate,
        requires_acknowledgement: isTemplate ? false : requiresAcknowledgement,
        expires_on: isTemplate ? null : expiresOn || null,
      });
      onCreated();
      resetDocumentDraft();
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
        is_template: "is_template",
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
      onClose={resetDocumentDraft}
      title={uploaded ? "Document details" : "Add a document"}
      description={
        uploaded
          ? "Choose how this file is named, filed and tracked."
          : "Add a private file to this Site’s document library."
      }
      size="lg"
      bodyClassName="min-h-0 p-4 sm:p-5"
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="hidden text-xs text-[var(--vms-ink-muted)] sm:block">
            {uploaded
              ? "Changes are saved to the document library."
              : "Files remain private to this Site."}
          </p>
          <div className="ml-auto flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={create.isPending}
              onClick={resetDocumentDraft}
            >
              Cancel
            </Button>
            {uploaded ? (
              <Button
                type="submit"
                form="site-document-create-form"
                isLoading={create.isPending}
                disabled={!title.trim()}
              >
                Add to library
              </Button>
            ) : null}
          </div>
        </div>
      }
    >
      {!uploaded ? (
        <div className="space-y-3">
          <div className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-3 sm:p-4">
            <FileUploader
              kind="document"
              multiple={false}
              label="Drop a document here or browse"
              helper="PDF, Word, Excel, PowerPoint, CSV or text. Files are stored privately."
              buttonLabel="Browse documents"
              onUpload={uploadFile}
            />
          </div>
          <p className="text-center text-xs text-[var(--vms-ink-muted)]">
            After upload, set the document title, category and library location.
          </p>
        </div>
      ) : (
        <form
          id="site-document-create-form"
          onSubmit={submit}
          className="grid gap-3 lg:grid-cols-2"
        >
          <div className="lg:col-span-2 flex items-center justify-between gap-3 rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-2.5">
            <div className="flex min-w-0 items-center gap-3">
              <FileText
                aria-hidden
                className="size-5 shrink-0 text-[var(--vms-ink-muted)]"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {uploaded.original_name}
                </p>
                <p className="text-xs text-[var(--vms-ink-muted)]">
                  {formatFileSize(uploaded.size_bytes)}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Remove selected file"
              onClick={() => setUploaded(null)}
            >
              <X aria-hidden className="size-4" />
            </Button>
          </div>
          <div className="lg:col-span-2 border-b border-[var(--vms-line)] pb-1 pt-1">
            <h3 className="text-sm font-semibold">Document details</h3>
            <p className="text-xs text-[var(--vms-ink-muted)]">
              Set a recognizable title and classification.
            </p>
          </div>
          <Field
            id="title"
            label="Title"
            required
            error={fieldErrors.title}
          >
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
          {!isTemplate ? (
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
                  disabled={
                    templates.isPending ||
                    templates.isError ||
                    !templates.data?.length
                  }
                  onChange={(event) => {
                    setTemplateId(event.target.value);
                    clearFieldError("template_document_id");
                  }}
                >
                  <option value="">
                    {templates.isPending
                      ? "Loading templates…"
                      : templates.isError
                        ? "Templates unavailable"
                        : "No template"}
                  </option>
                  {templates.data?.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.title}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          ) : null}
          {!isTemplate && templates.isError ? (
            <div className="flex items-center gap-2">
              <span role="alert" className="text-sm text-[var(--vms-danger)]">
                Could not load templates.
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void templates.refetch()}
              >
                Retry templates
              </Button>
            </div>
          ) : null}
          <div className="lg:col-span-2 border-b border-[var(--vms-line)] pb-1 pt-1">
            <h3 className="text-sm font-semibold">Library location</h3>
            <p className="text-xs text-[var(--vms-ink-muted)]">
              Place this file at the Site root or inside a folder.
            </p>
          </div>
          <Field id="place_id" label="Place" error={fieldErrors.place_id}>
            {(control) => (
              <select
                {...control}
                className={controlClass}
                value={isTemplate ? "" : placeId}
                disabled={isTemplate || uploaded.entity_type === "place"}
                onChange={(event) => {
                  setPlaceId(event.target.value);
                  clearFieldError("place_id");
                }}
              >
                <option value="">Site-wide document</option>
                {(places.data ?? []).map((place) => (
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
                value={
                  isTemplate ? "root" : folderId || activeFolderId || "root"
                }
                disabled={isTemplate || foldersLoading}
                onChange={(event) => {
                  setFolderId(event.target.value);
                  clearFieldError("folder_id");
                }}
              >
                <option value="root">Root (no folder)</option>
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
          <div className="lg:col-span-2 border-b border-[var(--vms-line)] pb-1 pt-1">
            <h3 className="text-sm font-semibold">Tracking and notes</h3>
            <p className="text-xs text-[var(--vms-ink-muted)]">
              Add optional expiry, description and acknowledgement settings.
            </p>
          </div>
          <Field
            id="expires_on"
            label="Expiry date"
            error={fieldErrors.expires_on}
          >
            {(control) => (
              <input
                {...control}
                type="date"
                className={controlClass}
                value={expiresOn}
                disabled={isTemplate}
                onChange={(event) => {
                  setExpiresOn(event.target.value);
                  clearFieldError("expires_on");
                }}
              />
            )}
          </Field>
          <Field
            id="description"
            label="Description"
            error={fieldErrors.description}
          >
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
          <div className="flex flex-col gap-3 self-end pb-2">
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isTemplate}
                onChange={(event) => {
                  setIsTemplate(event.target.checked);
                  if (event.target.checked) setRequiresAcknowledgement(false);
                }}
              />
              Save as a reusable template
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={requiresAcknowledgement}
                disabled={isTemplate}
                onChange={(event) =>
                  setRequiresAcknowledgement(event.target.checked)
                }
              />
              Require Place members to acknowledge
            </label>
          </div>
          {formError ? (
            <InlineAlert tone="danger" title="Document was not added">
              {formError}
            </InlineAlert>
          ) : null}
        </form>
      )}
    </Modal>
  );
}
