"use client";

import { useState } from "react";
import { FileText, FolderOpen } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useSiteDocuments, useSiteDocumentFolders } from "./queries";

/** Select reusable library items and folders for a domain record. */
export function DocumentAssignmentPicker({
  siteId,
  documentIds,
  folderIds,
  onDocumentIdsChange,
  onFolderIdsChange,
  disabled = false,
}: {
  siteId?: string | null;
  documentIds: string[];
  folderIds: string[];
  onDocumentIdsChange: (ids: string[]) => void;
  onFolderIdsChange: (ids: string[]) => void;
  disabled?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [page, setPage] = useState(1);
  const documents = useSiteDocuments(siteId, page, Boolean(siteId && isOpen), true);
  const folders = useSiteDocumentFolders(siteId, Boolean(siteId && isOpen));
  const reusableDocuments = documents.data?.items.filter((document) => !document.is_template) ?? [];
  const selectedCount = documentIds.length + folderIds.length;
  const toggle = (values: string[], id: string, update: (ids: string[]) => void) =>
    update(values.includes(id) ? values.filter((value) => value !== id) : [...values, id]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3">
        <div>
          <p className="text-sm font-medium">Reusable library items</p>
          <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
            {selectedCount ? `${selectedCount} selected` : "Choose documents or whole folders to attach."}
          </p>
        </div>
        <Button type="button" variant="outline" disabled={disabled || !siteId} onClick={() => setIsOpen(true)}>
          Choose documents
        </Button>
      </div>

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Choose library items"
        description="Select individual documents, folders, or both for this record."
        size="lg"
        footer={
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-[var(--vms-ink-muted)]">{selectedCount} selected</span>
            <Button type="button" onClick={() => setIsOpen(false)}>Done</Button>
          </div>
        }
      >
        <div className="space-y-5">
          {folders.data?.length ? (
            <fieldset className="space-y-1">
              <legend className="mb-2 text-sm font-semibold">Folders</legend>
              <ul className="divide-y divide-[var(--vms-line)] rounded-lg border border-[var(--vms-line)]">
                {folders.data.map((folder) => (
                  <li key={folder.id}>
                    <label className="flex min-h-12 items-center gap-3 px-3 text-sm">
                      <input
                        type="checkbox"
                        disabled={disabled}
                        checked={folderIds.includes(folder.id)}
                        onChange={() => toggle(folderIds, folder.id, onFolderIdsChange)}
                      />
                      <FolderOpen className="size-4 text-[var(--vms-ink-muted)]" aria-hidden />
                      <span className="min-w-0 flex-1 truncate font-medium">{folder.name}</span>
                      <span className="text-xs text-[var(--vms-ink-muted)]">{folder.document_count} documents</span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          ) : null}

          {documents.isPending ? (
            <p role="status" className="py-4 text-center text-sm text-[var(--vms-ink-muted)]">Loading Site documents…</p>
          ) : documents.isError ? (
            <div className="flex items-center justify-center gap-2 py-4 text-sm text-[var(--vms-danger)]">
              Could not load the document library.
              <Button type="button" size="sm" variant="outline" onClick={() => void documents.refetch()}>Retry</Button>
            </div>
          ) : reusableDocuments.length ? (
            <fieldset className="space-y-1">
              <legend className="mb-2 text-sm font-semibold">Individual documents</legend>
              <ul className="divide-y divide-[var(--vms-line)] rounded-lg border border-[var(--vms-line)]">
                {reusableDocuments.map((document) => (
                  <li key={document.id}>
                    <label className="flex min-h-12 items-center gap-3 px-3 text-sm">
                      <input
                        type="checkbox"
                        disabled={disabled}
                        checked={documentIds.includes(document.id)}
                        onChange={() => toggle(documentIds, document.id, onDocumentIdsChange)}
                      />
                      <FileText className="size-4 text-[var(--vms-ink-muted)]" aria-hidden />
                      <span className="min-w-0 flex-1 truncate font-medium">{document.title}</span>
                      <span className="max-w-48 truncate text-right text-xs text-[var(--vms-ink-muted)]">
                        {document.requires_acknowledgement ? "Acknowledgement required" : document.category}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between pt-2 text-xs text-[var(--vms-ink-muted)]">
                <span>Page {documents.data.page} of {documents.data.total_pages}</span>
                <div className="flex gap-1">
                  <Button type="button" size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
                  <Button type="button" size="sm" variant="ghost" disabled={page >= documents.data.total_pages} onClick={() => setPage((value) => value + 1)}>Next</Button>
                </div>
              </div>
            </fieldset>
          ) : (
            <p className="rounded-lg border border-dashed border-[var(--vms-line)] px-3 py-6 text-center text-sm text-[var(--vms-ink-muted)]">
              No reusable documents are in the Site library yet.
            </p>
          )}
        </div>
      </Modal>
    </>
  );
}
