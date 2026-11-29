"use client";

import { useEffect, useState } from "react";
import {
  Download,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { FileUploader } from "@/features/files/components/FileUploader";
import { formatFileSize } from "@/features/files/lib";
import { formatDate } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";

import {
  maintenanceApi,
  type MaintenanceAttachment,
  type MaintenanceAttachmentKind,
} from "./api";
import {
  ATTACHMENT_ACCEPT,
  ATTACHMENT_KINDS,
  isImage,
  kindLabel,
  validateAttachmentFile,
} from "./lib";
import {
  useDeleteMaintenanceAttachment,
  useMaintenanceAttachments,
  useUploadMaintenanceAttachment,
} from "./queries";

/**
 * Evidence attached to one maintenance request.
 *
 * Files are read through the permission-checked route, so the viewer fetches a
 * blob for the session instead of holding a public object URL.
 */
export function MaintenanceAttachments({
  requestId,
  canEdit,
  timeZone,
}: {
  requestId: string;
  canEdit: boolean;
  timeZone?: string | null;
}) {
  const attachments = useMaintenanceAttachments(requestId);
  const upload = useUploadMaintenanceAttachment(requestId);
  const remove = useDeleteMaintenanceAttachment(requestId);
  const [kind, setKind] = useState<MaintenanceAttachmentKind>("photo");
  const [viewing, setViewing] = useState<MaintenanceAttachment | null>(null);

  const items = attachments.data ?? [];

  return (
    <section className="space-y-3 border-t border-[var(--vms-line)] pt-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <Paperclip className="h-4 w-4" aria-hidden="true" />
          Evidence
          <span className="font-normal text-[var(--vms-ink-muted)]">
            ({items.length})
          </span>
        </h3>
        {canEdit ? (
          <label className="flex items-center gap-2 text-xs text-[var(--vms-ink-muted)]">
            Attach as
            <select
              value={kind}
              onChange={(event) =>
                setKind(event.target.value as MaintenanceAttachmentKind)
              }
              className="min-h-9 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-2 text-xs text-[var(--vms-ink)]"
            >
              {ATTACHMENT_KINDS.map((value) => (
                <option key={value} value={value}>
                  {kindLabel(value)}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </header>

      <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
        Photos, invoices and completion evidence for this request. Files stay
        private to people who can read the request.
      </p>

      {attachments.isPending ? (
        <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
          Loading evidence…
        </p>
      ) : attachments.isError ? (
        <p role="alert" className="text-sm text-[var(--vms-danger)]">
          {parseApiError(attachments.error).message}{" "}
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => attachments.refetch()}
          >
            Retry
          </button>
        </p>
      ) : items.length === 0 ? (
        <p className="rounded-[var(--vms-radius-control)] border border-dashed border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-4 py-5 text-center text-sm text-[var(--vms-ink-muted)]">
          No evidence attached yet.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--vms-line)] overflow-hidden rounded-[var(--vms-radius-control)] border border-[var(--vms-line)]">
          {items.map((attachment) => (
            <li
              key={attachment.id}
              className="flex flex-wrap items-center gap-3 px-3 py-2.5"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]">
                {isImage(attachment.content_type) ? (
                  <ImageIcon className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <FileText className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {attachment.file_name}
                </p>
                <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                  {formatFileSize(attachment.size_bytes)} ·{" "}
                  {formatDate(attachment.created_at, timeZone)}
                </p>
              </div>
              <Badge variant="neutral">{kindLabel(attachment.kind)}</Badge>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setViewing(attachment)}
                >
                  View
                </Button>
                {canEdit ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove ${attachment.file_name}`}
                    isLoading={
                      remove.isPending && remove.variables === attachment.id
                    }
                    onClick={() => {
                      if (viewing?.id === attachment.id) setViewing(null);
                      remove.mutate(attachment.id);
                    }}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      {canEdit ? (
        <FileUploader
          kind="any"
          multiple={items.length > 0}
          accept={ATTACHMENT_ACCEPT}
          label="Add evidence"
          helper="PNG, JPEG, WebP or PDF, up to 10 MB."
          buttonLabel="Add files"
          onUpload={async (file, onProgress) => {
            const problem = validateAttachmentFile(file);
            if (problem) throw new Error(problem);
            try {
              await upload.mutateAsync({ file, kind, onProgress });
            } catch (error) {
              // Show the server's reason, not a bare transport message.
              throw new Error(parseApiError(error).message);
            }
          }}
        />
      ) : null}

      {viewing ? (
        <AttachmentViewer
          requestId={requestId}
          attachment={viewing}
          onClose={() => setViewing(null)}
        />
      ) : null}
    </section>
  );
}

function AttachmentViewer({
  requestId,
  attachment,
  onClose,
}: {
  requestId: string;
  attachment: MaintenanceAttachment;
  onClose: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    setUrl(null);
    setError(null);
    maintenanceApi
      .attachmentBlob(requestId, attachment.id)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch((cause) => {
        if (cancelled) return;
        setError(parseApiError(cause).message);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attachment.id, requestId]);

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="lg"
      title={attachment.file_name}
      description={`${kindLabel(attachment.kind)} · ${formatFileSize(
        attachment.size_bytes,
      )}`}
      footer={
        url ? (
          <a
            href={url}
            download={attachment.file_name}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3 text-sm font-medium hover:bg-[var(--vms-surface-subtle)]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download
          </a>
        ) : null
      }
    >
      {error ? (
        <p role="alert" className="text-sm text-[var(--vms-danger)]">
          {error}
        </p>
      ) : !url ? (
        <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
          Loading file…
        </p>
      ) : isImage(attachment.content_type) ? (
        // eslint-disable-next-line @next/next/no-img-element -- private API content, not an optimizable asset
        <img
          src={url}
          alt={attachment.file_name}
          className="mx-auto max-h-[70vh] w-auto rounded-[var(--vms-radius-control)]"
        />
      ) : (
        <iframe
          src={url}
          title={attachment.file_name}
          className="h-[70vh] w-full rounded-[var(--vms-radius-control)] border border-[var(--vms-line)]"
        />
      )}
    </Modal>
  );
}
