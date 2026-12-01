import Link from "next/link";
import { FileCheck2, KeyRound } from "lucide-react";

import { StatusBadge } from "@/components/ui/StatusBadge";
import type { Passage } from "@/features/checkpoints/api";
import type { PartyDocumentAcknowledgement } from "@/features/documents/types";
import type { GuestServiceRequest } from "@/features/hospitality/contracts";
import type { VisitAuthorization } from "@/features/access-journey/api";
import type { MaintenanceRequest } from "@/features/maintenance/api";
import { formatDate, formatDateTime } from "@/lib/datetime";
import { humanize } from "@/lib/strings";

export function EmptyActivity({ message }: { message: string }) {
  return (
    <p className="rounded-lg border border-dashed border-[var(--vms-line)] px-4 py-8 text-center text-sm text-[var(--vms-ink-muted)]">
      {message}
    </p>
  );
}

export function InvitationRows({
  items,
  siteTimezone,
}: {
  items: VisitAuthorization[];
  siteTimezone?: string | null;
}) {
  if (!items.length)
    return (
      <EmptyActivity message="No invitations hosted by this party are recorded at the selected Site." />
    );
  return (
    <ul className="divide-y divide-[var(--vms-line)]">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--vms-surface-subtle)]">
            <KeyRound
              className="size-4 text-[var(--vms-ink-muted)]"
              aria-hidden
            />
          </span>
          <span className="min-w-0 flex-1">
            <Link
              href={`/admin/invitations/${item.id}`}
              className="block truncate text-sm font-semibold hover:underline"
            >
              {item.guests
                .map((guest) => guest.display_name_snapshot)
                .join(", ") || item.code}
            </Link>
            <span className="mt-0.5 block text-xs text-[var(--vms-ink-muted)]">
              {item.destination_place.name} ·{" "}
              {item.purpose || "No purpose recorded"}
            </span>
            <span className="mt-0.5 block text-xs text-[var(--vms-ink-muted)]">
              Valid through {formatDate(item.valid_to, siteTimezone)}
            </span>
          </span>
          <StatusBadge
            tone={item.display_status === "active" ? "success" : "neutral"}
          >
            {humanize(item.display_status || item.status)}
          </StatusBadge>
        </li>
      ))}
    </ul>
  );
}

export function MovementRows({
  items,
  siteTimezone,
}: {
  items: Passage[];
  siteTimezone?: string | null;
}) {
  if (!items.length)
    return (
      <EmptyActivity message="No checkpoint movements are recorded for this party." />
    );
  return (
    <ul className="divide-y divide-[var(--vms-line)]">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex flex-wrap items-start gap-3 py-3 first:pt-0 last:pb-0"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">
              {humanize(item.direction)} · {item.gate_name || "Checkpoint"}
            </span>
            <span className="mt-0.5 block text-xs text-[var(--vms-ink-muted)]">
              {item.place_name || "Site"} · {humanize(item.outcome)}
            </span>
          </span>
          <time className="shrink-0 text-xs text-[var(--vms-ink-muted)]">
            {formatDateTime(item.occurred_at, siteTimezone)}
          </time>
        </li>
      ))}
    </ul>
  );
}

export function ServiceRequestRows({
  items,
  domain,
  siteTimezone,
}: {
  items: Array<GuestServiceRequest | MaintenanceRequest>;
  domain: "residential" | "hospitality";
  siteTimezone?: string | null;
}) {
  if (!items.length)
    return (
      <EmptyActivity
        message={
          domain === "hospitality"
            ? "No service requests are recorded for this guest."
            : "No service requests reported by this resident. Place maintenance history is available in the Maintenance tab."
        }
      />
    );
  return (
    <ul className="divide-y divide-[var(--vms-line)]">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex flex-wrap items-start gap-3 py-3 first:pt-0 last:pb-0"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">
              {"request_text" in item ? item.request_text : item.title}
            </span>
            <span className="mt-0.5 block text-xs text-[var(--vms-ink-muted)]">
              {"request_text" in item
                ? item.place_name || "Guest stay"
                : item.place.name}{" "}
              · {humanize(item.status)}
            </span>
          </span>
          <time className="shrink-0 text-xs text-[var(--vms-ink-muted)]">
            {formatDateTime(item.created_at, siteTimezone)}
          </time>
        </li>
      ))}
    </ul>
  );
}

export function MaintenanceRows({
  items,
  siteTimezone,
}: {
  items: MaintenanceRequest[];
  siteTimezone?: string | null;
}) {
  if (!items.length)
    return (
      <EmptyActivity message="No maintenance history is linked to this party’s place or reports." />
    );
  return (
    <ul className="divide-y divide-[var(--vms-line)]">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex flex-wrap items-start gap-3 py-3 first:pt-0 last:pb-0"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{item.title}</span>
            <span className="mt-0.5 block text-xs text-[var(--vms-ink-muted)]">
              {item.place.name} · {humanize(item.priority)} priority
            </span>
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1">
            <StatusBadge
              tone={
                item.status === "resolved" || item.status === "closed"
                  ? "success"
                  : "warning"
              }
            >
              {humanize(item.status)}
            </StatusBadge>
            <time className="text-[11px] text-[var(--vms-ink-muted)]">
              {formatDate(item.created_at, siteTimezone)}
            </time>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function DocumentRows({
  items,
  siteTimezone,
}: {
  items: PartyDocumentAcknowledgement[];
  siteTimezone?: string | null;
}) {
  if (!items.length)
    return (
      <EmptyActivity message="No document acknowledgements are recorded for this party." />
    );
  return (
    <ul className="divide-y divide-[var(--vms-line)]">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--vms-success-subtle)] text-[var(--vms-success)]">
            <FileCheck2 className="size-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">
              {item.document_title}
            </span>
            <span className="mt-0.5 block text-xs text-[var(--vms-ink-muted)]">
              {humanize(item.category)} · Acknowledged
            </span>
          </span>
          <time className="shrink-0 text-xs text-[var(--vms-ink-muted)]">
            {formatDateTime(item.acknowledged_at, siteTimezone)}
          </time>
        </li>
      ))}
    </ul>
  );
}
