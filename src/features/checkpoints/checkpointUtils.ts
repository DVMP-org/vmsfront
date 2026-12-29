import { parseApiError } from "@/lib/error-utils";
import { formatDateTime } from "@/lib/datetime";
import { AccessCommand } from "@/services/access-control-service";
import { Passage, PassageInput, type CredentialPreview } from "./api";

export function commandStatusLabel(command?: AccessCommand | null) {
  if (!command) return "No command";
  const labels: Record<AccessCommand["status"], string> = {
    pending: "Waiting for device acknowledgement",
    acknowledged: "Acknowledged; physical result unconfirmed",
    completed: "Requested physical state observed",
    timed_out: "Command timed out",
    rejected: "Command rejected",
    offline: "Lane offline; command not delivered",
  };
  return labels[command.status];
}

export function movementLabel(event: Passage) {
  return event.direction === "entry" ? "Check in" : "Check out";
}

export function outcomeVariant(event: Passage) {
  return event.outcome === "allowed" ? "success" : "danger";
}

export function consoleInitials(value?: string | null) {
  return (
    (value || "Credential")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?"
  );
}

export function hasUnresolvedCheckpoint(error: unknown) {
  // The mobile and web consoles are both bound to the current SiteAdmin's
  // assigned checkpoint. Keep assignment and permission errors on this screen.
  return /no checkpoint is assigned|checkpoint_events\.record|several checkpoints|none is selected/i.test(
    parseApiError(error).message,
  );
}

/** Compact visit-window date, e.g. "10 Nov, 09:00". */
export function shortDate(value?: string | null, siteTimezone?: string | null) {
  return formatDateTime(value, siteTimezone);
}

/** Visitor state in gate language rather than server vocabulary. */
export function guestStateLabel(state?: string | null) {
  switch (state) {
    case "checked_in":
      return "checked in";
    case "entry_in_progress":
      return "in progress";
    case "exit_in_progress":
      return "leaving";
    case "checked_out":
      return "checked out";
    default:
      return "expected";
  }
}

/** Semantic badge tone for a visitor's current state. */
export function guestStateVariant(
  state?: string | null,
): "success" | "warning" | "neutral" | "info" {
  switch (state) {
    case "checked_in":
      return "success";
    case "entry_in_progress":
      return "info";
    case "exit_in_progress":
      return "warning";
    case "checked_out":
      return "neutral";
    default:
      return "neutral";
  }
}

export function createIdempotencyKey(): string {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  if (typeof crypto.getRandomValues === "function") {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const value = Array.from(bytes, (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    return [
      value.slice(0, 8),
      value.slice(8, 12),
      value.slice(12, 16),
      value.slice(16, 20),
      value.slice(20),
    ].join("-");
  }
  throw new Error("Secure random values are unavailable");
}

export interface QueuedPassage {
  input: PassageInput;
  queued_at: string;
}

export function queueStorageKey(context: string, gateId: string) {
  return `vms:access-queue:${context}:${gateId}`;
}

export function isSignedCredential(value: string) {
  return value.trim().split(".").length === 3;
}

export function credentialFieldValue(
  presented: string,
  preview?: CredentialPreview,
) {
  if (preview?.invitation) return preview.invitation.code;
  if (
    preview?.subject_type === "party" ||
    preview?.subject_type === "site_employee"
  ) {
    return presented;
  }
  if (preview?.subject_type === "visitor" && isSignedCredential(presented)) {
    return "Invitation not recognized";
  }
  if (
    preview?.credential_reference === "redacted" &&
    isSignedCredential(presented)
  ) {
    return "Credential not recognized";
  }
  return presented;
}

export function loadQueuedPassages(key: string): QueuedPassage[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = window.localStorage.getItem(key);
    const parsed = stored ? JSON.parse(stored) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is QueuedPassage =>
        !!(item?.input?.credential || item?.input?.authorization_code) &&
        !!item?.input?.idempotency_key,
    );
  } catch {
    return [];
  }
}
