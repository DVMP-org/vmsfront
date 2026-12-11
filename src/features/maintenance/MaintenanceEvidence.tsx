"use client";

import { useEffect, useState } from "react";
import { FileText, Image as ImageIcon } from "lucide-react";

import type { MaintenanceRequest } from "./api";
import { useMaintenanceAttachmentThumbnail } from "./queries";

/**
 * How much evidence a request carries, and a preview of its first photo.
 *
 * The preview is a small WebP read through the permission-checked route, so a
 * row never links to a stored object.
 */
export function MaintenanceEvidence({ request }: { request: MaintenanceRequest }) {
  const count = request.attachment_count;
  const thumbnail = request.attachment_thumbnail;
  const preview = useMaintenanceAttachmentThumbnail(request.id, thumbnail?.id);
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!preview.data) {
      setUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(preview.data);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [preview.data]);

  if (!count) {
    return (
      <span
        className="text-xs text-[var(--vms-ink-muted)]"
        aria-label="No evidence attached"
      >
        —
      </span>
    );
  }

  const label = `${count} evidence ${count === 1 ? "file" : "files"}`;

  return (
    <span className="flex items-center gap-2" title={label}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- private API preview, not an optimizable asset
        <img
          src={url}
          alt=""
          className="h-8 w-8 shrink-0 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] object-cover"
        />
      ) : (
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]"
          aria-hidden="true"
        >
          {thumbnail ? (
            <ImageIcon className="h-4 w-4" />
          ) : (
            <FileText className="h-4 w-4" />
          )}
        </span>
      )}
      {/* <span className="text-xs font-medium">{count}</span> */}
      <span className="sr-only">{label}</span>
    </span>
  );
}
