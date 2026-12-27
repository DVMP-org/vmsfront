import type { MaintenanceAttachmentKind } from "./api";
import { humanize } from "@/lib/strings";

/**
 * The same rules the server enforces: evidence is a PNG, JPEG, WebP or PDF of
 * at most 10 MB. Checking here saves a round trip; the server stays the check.
 */
export const ATTACHMENT_ACCEPT =
  "image/png,image/jpeg,image/webp,application/pdf";
export const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;

export const ATTACHMENT_KINDS: MaintenanceAttachmentKind[] = [
  "photo",
  "document",
  "completion_evidence",
  "invoice",
];

export const ATTACHMENT_KIND_LABELS: Record<MaintenanceAttachmentKind, string> =
  {
    photo: "Photo",
    document: "Document",
    completion_evidence: "Completion evidence",
    invoice: "Invoice",
  };

export function kindLabel(kind: string): string {
  return (
    ATTACHMENT_KIND_LABELS[kind as MaintenanceAttachmentKind] ??
    humanize(kind)
  );
}

export function isImage(contentType: string): boolean {
  return contentType.startsWith("image/");
}

/** Returns a message to show the operator, or null when the file may upload. */
export function validateAttachmentFile(file: File): string | null {
  if (!ATTACHMENT_ACCEPT.split(",").includes(file.type)) {
    return "Attach a PNG, JPEG, WebP image or a PDF document.";
  }
  if (file.size > ATTACHMENT_MAX_BYTES) {
    return "Attachments are limited to 10 MB.";
  }
  if (file.size === 0) {
    return "That file is empty.";
  }
  return null;
}
