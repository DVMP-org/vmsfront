"use client";

import { useMemo, useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Presentation,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { attachmentUrl } from "@/features/files/api";
import { formatFileSize, validateFile } from "@/features/files/lib";

import { DocumentDropTarget } from "./DocumentDropTarget";
import {
  useCreateDocument,
  useSiteDocuments,
  useSiteDocumentFolders,
  useUploadDocument,
} from "./queries";
import type { LibraryDocument } from "./types";

type DocumentSummary = Pick<
  LibraryDocument,
  | "id"
  | "title"
  | "category"
  | "original_name"
  | "mime_type"
  | "size_bytes"
  | "url"
  | "requires_acknowledgement"
>;
const EMPTY_DOCUMENTS: DocumentSummary[] = [];

/** Select, upload and link Site documents or folders to a domain record. */
export function DocumentAssignmentPicker({
  siteId,
  documentIds,
  folderIds,
  onDocumentIdsChange,
  onFolderIdsChange,
  selectedDocuments = EMPTY_DOCUMENTS,
  canUpload = false,
  canSelect = true,
  onUploadStateChange,
  disabled = false,
}: {
  siteId?: string | null;
  documentIds: string[];
  folderIds: string[];
  onDocumentIdsChange: (ids: string[]) => void;
  onFolderIdsChange: (ids: string[]) => void;
  selectedDocuments?: DocumentSummary[];
  canUpload?: boolean;
  canSelect?: boolean;
  onUploadStateChange?: (uploading: boolean) => void;
  disabled?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [targetFolderId, setTargetFolderId] = useState("");
  const [previewDocument, setPreviewDocument] =
    useState<DocumentSummary | null>(null);
  const [recentlyAdded, setRecentlyAdded] = useState<DocumentSummary[]>([]);
  const documents = useSiteDocuments(
    siteId,
    page,
    Boolean(siteId && isOpen && canSelect),
    true,
  );
  const folders = useSiteDocumentFolders(
    siteId,
    Boolean(siteId && isOpen && canSelect),
  );
  const upload = useUploadDocument(siteId ?? "");
  const create = useCreateDocument(siteId ?? "");
  const reusableDocuments = useMemo(
    () =>
      documents.data?.items.filter((document) => !document.is_template) ?? [],
    [documents.data?.items],
  );
  const selectedCount = documentIds.length + folderIds.length;
  const selectedDetails = useMemo(() => {
    const byId = new Map<string, DocumentSummary>();
    [...selectedDocuments, ...recentlyAdded, ...reusableDocuments].forEach(
      (item) => byId.set(item.id, item),
    );
    return documentIds
      .map((id) => byId.get(id))
      .filter((item): item is DocumentSummary => Boolean(item));
  }, [documentIds, recentlyAdded, reusableDocuments, selectedDocuments]);

  const toggle = (
    values: string[],
    id: string,
    update: (ids: string[]) => void,
  ) =>
    update(
      values.includes(id)
        ? values.filter((value) => value !== id)
        : [...values, id],
    );

  function selectDocument(document: LibraryDocument) {
    if (!documentIds.includes(document.id)) {
      setRecentlyAdded((current) =>
        current.some((item) => item.id === document.id)
          ? current
          : [...current, document],
      );
    }
    toggle(documentIds, document.id, onDocumentIdsChange);
  }

  async function uploadFiles(files: File[], folderId: string | null) {
    if (!siteId || !canUpload || disabled) return;
    const valid = files.filter((file) => {
      const result = validateFile(file, "document");
      if (!result.valid)
        toast.error(result.message ?? `Could not upload ${file.name}`);
      return result.valid;
    });
    const added: LibraryDocument[] = [];
    onUploadStateChange?.(true);
    try {
      for (const file of valid) {
        try {
          const attachment = await upload.mutateAsync({ file });
          const document = await create.mutateAsync({
            file_id: attachment.file_id,
            title: file.name.replace(/\.[^.]+$/, "").slice(0, 255),
            category: "other",
            place_id: null,
            folder_id: folderId,
            is_template: false,
            requires_acknowledgement: false,
          });
          added.push(document);
        } catch {
          toast.error(`Could not add ${file.name} to the document library.`);
        }
      }
      if (added.length) {
        setRecentlyAdded((current) => [...current, ...added]);
        onDocumentIdsChange([
          ...new Set([...documentIds, ...added.map((item) => item.id)]),
        ]);
        setPage(1);
      }
    } finally {
      onUploadStateChange?.(false);
    }
  }

  return (
    <>
      <section className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Linked documents</p>
            <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
              {selectedCount
                ? `${documentIds.length} documents · ${folderIds.length} folders selected`
                : "Choose library documents or upload new ones."}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={disabled || !siteId || (!canSelect && !canUpload)}
            onClick={() => setIsOpen(true)}
          >
            <FileText aria-hidden className="size-4" /> Open document picker
          </Button>
        </div>
        {selectedDetails.length || folderIds.length ? (
          <ul className="mt-3 space-y-2">
            {selectedDetails.map((document) => (
              <li
                key={document.id}
                className="flex min-w-0 items-center gap-2 rounded-lg border border-[var(--vms-line)] px-3 py-2 text-sm"
              >
                <FileText
                  className="size-4 shrink-0 text-[var(--vms-ink-muted)]"
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate font-medium">
                  {document.title}
                </span>
                <span className="hidden text-xs text-[var(--vms-ink-muted)] sm:block">
                  {document.category} · {formatFileSize(document.size_bytes)}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={disabled}
                  aria-label={`Remove ${document.title}`}
                  onClick={() =>
                    onDocumentIdsChange(
                      documentIds.filter((id) => id !== document.id),
                    )
                  }
                >
                  <X aria-hidden className="size-4" />
                </Button>
              </li>
            ))}
            {folderIds.map((folderId) => {
              const folder = folders.data?.find((item) => item.id === folderId);
              return (
                <li
                  key={folderId}
                  className="flex items-center gap-2 rounded-lg border border-[var(--vms-line)] px-3 py-2 text-sm"
                >
                  <FolderOpen
                    className="size-4 text-[var(--vms-ink-muted)]"
                    aria-hidden
                  />
                  <span className="flex-1">
                    {folder?.name ?? "Selected folder"}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={disabled}
                    aria-label={`Remove ${folder?.name ?? "selected folder"}`}
                    onClick={() =>
                      onFolderIdsChange(
                        folderIds.filter((id) => id !== folderId),
                      )
                    }
                  >
                    <X aria-hidden className="size-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </section>

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Document picker"
        description="Browse Site folders in a grid, preview documents, and select them or drop new files into the library."
        size="lg"
        footer={
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-[var(--vms-ink-muted)]">
              {selectedCount} selected
            </span>
            <Button type="button" onClick={() => setIsOpen(false)}>
              Done
            </Button>
          </div>
        }
      >
        <div className="space-y-5">
          {canUpload ? (
            <section className="space-y-3 rounded-xl border border-dashed border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold">
                    Add documents to the library
                  </h3>
                  <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                    Uploads become Documents and are linked here.
                  </p>
                </div>
                <label className="block text-xs font-medium">
                  Upload location
                  <select
                    className="mt-1 min-h-10 rounded-md border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 text-sm"
                    value={targetFolderId}
                    onChange={(event) => setTargetFolderId(event.target.value)}
                  >
                    <option value="">Site root</option>
                    {(folders.data ?? []).map((folder) => (
                      <option key={folder.id} value={folder.id}>
                        {folder.parent_folder_id
                          ? `${folders.data?.find((parent) => parent.id === folder.parent_folder_id)?.name} / `
                          : ""}
                        {folder.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <DocumentDropTarget
                folderId={targetFolderId || null}
                onFiles={uploadFiles}
                uploadLabel={
                  upload.isPending || create.isPending
                    ? "Uploading…"
                    : "Choose files"
                }
                disabled={disabled || upload.isPending || create.isPending}
              >
                <div className="rounded-lg px-3 py-4 text-center text-sm text-[var(--vms-ink-muted)]">
                  <Upload aria-hidden className="mx-auto mb-2 size-5" />
                  Drop documents into the selected location, or choose files
                </div>
              </DocumentDropTarget>
            </section>
          ) : null}

          {canSelect && folders.data?.length ? (
            <fieldset className="space-y-1">
              <legend className="mb-2 text-sm font-semibold">
                Folders · drop a file on a folder to upload there
              </legend>
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {folders.data.map((folder) => (
                  <li key={folder.id}>
                    <DocumentDropTarget
                      folderId={folder.id}
                      onFiles={uploadFiles}
                      disabled={
                        !canUpload ||
                        disabled ||
                        upload.isPending ||
                        create.isPending
                      }
                    >
                      <label className="flex min-h-32 cursor-pointer flex-col justify-between rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 text-sm transition hover:border-[var(--vms-focus)] hover:bg-[var(--vms-surface-subtle)]">
                        <span className="flex w-full items-start justify-between gap-3">
                          <FolderOpen
                            className="size-8 text-[var(--vms-active-accent)]"
                            aria-hidden
                          />
                          <input
                            type="checkbox"
                            disabled={disabled}
                            checked={folderIds.includes(folder.id)}
                            onChange={() =>
                              toggle(folderIds, folder.id, onFolderIdsChange)
                            }
                          />
                        </span>
                        <span className="mt-4 block min-w-0">
                          <span className="block truncate font-semibold">
                            {folder.name}
                          </span>
                          <span className="mt-1 block text-xs text-[var(--vms-ink-muted)]">
                            {folder.document_count} documents · drop files here
                          </span>
                        </span>
                      </label>
                    </DocumentDropTarget>
                  </li>
                ))}
              </ul>
            </fieldset>
          ) : null}

          {!canSelect ? null : documents.isPending ? (
            <p
              role="status"
              className="py-4 text-center text-sm text-[var(--vms-ink-muted)]"
            >
              Loading Site documents…
            </p>
          ) : documents.isError ? (
            <div className="flex items-center justify-center gap-2 py-4 text-sm text-[var(--vms-danger)]">
              Could not load the document library.
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void documents.refetch()}
              >
                Retry
              </Button>
            </div>
          ) : reusableDocuments.length ? (
            <fieldset className="space-y-1">
              <legend className="mb-2 text-sm font-semibold">
                Site documents
              </legend>
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {reusableDocuments.map((document) => {
                  const presentation = documentPresentation(document);
                  const Icon = presentation.Icon;
                  return (
                    <li key={document.id}>
                      <div className="flex min-h-44 flex-col rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 transition hover:border-[var(--vms-focus)] hover:shadow-sm">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-start gap-3">
                            <Icon
                              aria-hidden
                              className="size-8 shrink-0 text-[var(--vms-active-accent)]"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold">
                                {document.title}
                              </p>
                              <p className="mt-1 truncate text-xs text-[var(--vms-ink-muted)]">
                                {document.original_name}
                              </p>
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            aria-label={`Select ${document.title}`}
                            disabled={disabled}
                            checked={documentIds.includes(document.id)}
                            onChange={() => selectDocument(document)}
                          />
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2 text-xs text-[var(--vms-ink-muted)]">
                          <span className="rounded-full bg-[var(--vms-surface-subtle)] px-2.5 py-1 font-medium">
                            {presentation.format}
                          </span>
                          <span className="rounded-full bg-[var(--vms-surface-subtle)] px-2.5 py-1">
                            {formatFileSize(document.size_bytes)}
                          </span>
                          {document.requires_acknowledgement ? (
                            <span className="rounded-full bg-[var(--vms-surface-subtle)] px-2.5 py-1">
                              Acknowledgement required
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                          <span className="truncate text-xs capitalize text-[var(--vms-ink-muted)]">
                            {document.category}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setPreviewDocument(document)}
                          >
                            Preview
                          </Button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="flex items-center justify-between pt-2 text-xs text-[var(--vms-ink-muted)]">
                <span>
                  Page {documents.data.page} of {documents.data.total_pages}
                </span>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={page <= 1}
                    onClick={() => setPage((value) => value - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={page >= documents.data.total_pages}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </fieldset>
          ) : (
            <p className="rounded-lg border border-dashed border-[var(--vms-line)] px-3 py-6 text-center text-sm text-[var(--vms-ink-muted)]">
              No Site documents match this page yet.
            </p>
          )}
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(previewDocument)}
        onClose={() => setPreviewDocument(null)}
        title={previewDocument?.title ?? "Document preview"}
        description={
          previewDocument
            ? `${previewDocument.original_name} · ${formatFileSize(previewDocument.size_bytes)}`
            : undefined
        }
        size="xl"
        bodyClassName="flex min-h-0 flex-col"
      >
        {previewDocument ? (
          <DocumentPreview document={previewDocument} />
        ) : null}
      </Modal>
    </>
  );
}

function documentPresentation(
  document: Pick<LibraryDocument, "mime_type" | "original_name">,
) {
  const mime = document.mime_type.toLowerCase();
  const dot = document.original_name.lastIndexOf(".");
  const extension =
    dot > 0 ? document.original_name.slice(dot + 1).toUpperCase() : "FILE";
  if (
    mime.includes("spreadsheet") ||
    mime.includes("excel") ||
    extension === "CSV" ||
    extension === "XLS" ||
    extension === "XLSX"
  ) {
    return { Icon: FileSpreadsheet, format: extension };
  }
  if (
    mime.includes("presentation") ||
    extension === "PPT" ||
    extension === "PPTX"
  ) {
    return { Icon: Presentation, format: extension };
  }
  if (mime.startsWith("image/")) return { Icon: ImageIcon, format: extension };
  return { Icon: FileText, format: extension };
}

function DocumentPreview({ document }: { document: DocumentSummary }) {
  const url = attachmentUrl(document.url);
  const mime = document.mime_type.toLowerCase();
  const canEmbed =
    mime.startsWith("image/") ||
    mime === "application/pdf" ||
    mime.startsWith("text/");

  return (
    <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)]">
      {url && canEmbed ? (
        <iframe
          title={`Preview of ${document.title}`}
          src={url}
          className="h-[65vh] w-full bg-white"
        />
      ) : (
        <div className="grid min-h-[45vh] place-items-center p-8 text-center">
          <div className="max-w-md">
            <FileText
              aria-hidden
              className="mx-auto size-10 text-[var(--vms-ink-muted)]"
            />
            <h3 className="mt-3 font-semibold">
              Preview isn’t available for this format
            </h3>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              Open or download the original document to view it.
            </p>
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex min-h-10 items-center rounded-md bg-[var(--vms-active-accent)] px-4 text-sm font-medium text-white"
              >
                Open document
              </a>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
