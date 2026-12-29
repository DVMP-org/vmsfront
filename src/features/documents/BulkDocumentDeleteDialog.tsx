"use client";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

import type { LibraryDocument } from "./types";

export function BulkDocumentDeleteDialog({
  documents,
  isDeleting,
  onClose,
  onDelete,
}: {
  documents: LibraryDocument[];
  isDeleting: boolean;
  onClose: () => void;
  onDelete: () => void;
}) {
  const protectedDocuments = documents.filter(
    (document) =>
      document.linked_record_count > 0 ||
      (document.acknowledgement_count ?? 0) > 0,
  );
  const preview = documents.slice(0, 5);

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Delete ${documents.length} documents?`}
      description="The stored files remain in the Site file library. This removes only the document records."
      size="md"
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            isLoading={isDeleting}
            disabled={isDeleting || protectedDocuments.length > 0}
            onClick={onDelete}
          >
            Delete selected
          </Button>
        </div>
      }
    >
      <ul className="divide-y divide-[var(--vms-line)] rounded-lg border border-[var(--vms-line)]">
        {preview.map((document) => (
          <li
            key={document.id}
            className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
          >
            <span className="min-w-0 truncate font-medium">
              {document.title}
            </span>
            {document.linked_record_count > 0 ||
            (document.acknowledgement_count ?? 0) > 0 ? (
              <span className="shrink-0 text-xs text-[var(--vms-warning)]">
                In use
              </span>
            ) : null}
          </li>
        ))}
        {documents.length > preview.length ? (
          <li className="px-3 py-2 text-xs text-[var(--vms-ink-muted)]">
            and {documents.length - preview.length} more
          </li>
        ) : null}
      </ul>
      {protectedDocuments.length ? (
        <p
          className="mt-3 text-sm leading-5 text-[var(--vms-warning)]"
          role="alert"
        >
          {protectedDocuments.length} selected document
          {protectedDocuments.length === 1 ? " is" : "s are"} linked to a record
          or have acknowledgement history. Remove them from the selection before
          deleting.
        </p>
      ) : null}
    </Modal>
  );
}
