"use client";

import { useMemo, useState } from "react";
import { FileText, FolderOpen, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { formatFileSize, validateFile } from "@/features/files/lib";
import { SiteMediaPicker } from "@/features/media/SiteMediaPicker";
import type { SiteMedia } from "@/features/media/types";

import {
  useCreateDocument,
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
  const [recentlyAdded, setRecentlyAdded] = useState<DocumentSummary[]>([]);
  const folders = useSiteDocumentFolders(
    siteId,
    Boolean(siteId && isOpen && canSelect),
  );
  const upload = useUploadDocument(siteId ?? "");
  const create = useCreateDocument(siteId ?? "");
  const selectedCount = documentIds.length + folderIds.length;
  const selectedDetails = useMemo(() => {
    const byId = new Map<string, DocumentSummary>();
    [...selectedDocuments, ...recentlyAdded].forEach((item) =>
      byId.set(item.id, item),
    );
    return documentIds
      .map((id) => byId.get(id))
      .filter((item): item is DocumentSummary => Boolean(item));
  }, [documentIds, recentlyAdded, selectedDocuments]);

  function selectDocument(item: SiteMedia, selected: boolean) {
    const summary: DocumentSummary = {
      id: item.id,
      title: item.title,
      category:
        item.category === "agreement" ||
        item.category === "policy" ||
        item.category === "receipt" ||
        item.category === "identity" ||
        item.category === "permit"
          ? item.category
          : "other",
      original_name: item.original_name,
      mime_type: item.mime_type,
      size_bytes: item.size_bytes,
      url: item.url,
      requires_acknowledgement: false,
    };
    setRecentlyAdded((current) =>
      selected
        ? [...current.filter((row) => row.id !== item.id), summary]
        : current.filter((row) => row.id !== item.id),
    );
    onDocumentIdsChange(
      selected
        ? [...new Set([...documentIds, item.id])]
        : documentIds.filter((id) => id !== item.id),
    );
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

      <SiteMediaPicker
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        siteId={siteId}
        kind="documents"
        selectedIds={documentIds}
        onToggleItem={selectDocument}
        selectedFolderIds={folderIds}
        onFolderSelectionChange={onFolderIdsChange}
        onUploadFiles={uploadFiles}
        canUpload={canUpload}
        disabled={disabled || upload.isPending || create.isPending}
      />
    </>
  );
}
