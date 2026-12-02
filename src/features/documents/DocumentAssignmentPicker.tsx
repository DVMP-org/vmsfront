"use client";

import { useMemo, useState } from "react";
import { FileText, FolderOpen, Upload, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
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
            <FileText aria-hidden className="size-4" /> Choose document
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
        title="Choose documents"
        description="Select Site documents or folders, or add files directly to the library root or a folder."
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
              <ul className="divide-y divide-[var(--vms-line)] rounded-lg border border-[var(--vms-line)]">
                {folders.data.map((folder) => (
                  <li key={folder.id}>
                    <DocumentDropTarget
                      folderId={folder.id}
                      onFiles={uploadFiles}
                      uploadLabel={canUpload ? "Upload here" : undefined}
                      disabled={
                        !canUpload ||
                        disabled ||
                        upload.isPending ||
                        create.isPending
                      }
                    >
                      <label className="flex min-h-12 items-center gap-3 px-3 text-sm">
                        <input
                          type="checkbox"
                          disabled={disabled}
                          checked={folderIds.includes(folder.id)}
                          onChange={() =>
                            toggle(folderIds, folder.id, onFolderIdsChange)
                          }
                        />
                        <FolderOpen
                          className="size-4 text-[var(--vms-ink-muted)]"
                          aria-hidden
                        />
                        <span className="min-w-0 flex-1 truncate font-medium">
                          {folder.parent_folder_id
                            ? `${folders.data?.find((parent) => parent.id === folder.parent_folder_id)?.name} / `
                            : ""}
                          {folder.name}
                        </span>
                        <span className="text-xs text-[var(--vms-ink-muted)]">
                          {folder.document_count} documents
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
              <ul className="divide-y divide-[var(--vms-line)] rounded-lg border border-[var(--vms-line)]">
                {reusableDocuments.map((document) => (
                  <li key={document.id}>
                    <label className="flex min-h-12 items-center gap-3 px-3 text-sm">
                      <input
                        type="checkbox"
                        disabled={disabled}
                        checked={documentIds.includes(document.id)}
                        onChange={() => selectDocument(document)}
                      />
                      <FileText
                        className="size-4 text-[var(--vms-ink-muted)]"
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1 truncate font-medium">
                        {document.title}
                      </span>
                      <span className="max-w-48 truncate text-right text-xs text-[var(--vms-ink-muted)]">
                        {document.requires_acknowledgement
                          ? "Acknowledgement required"
                          : document.category}
                      </span>
                    </label>
                  </li>
                ))}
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
    </>
  );
}
