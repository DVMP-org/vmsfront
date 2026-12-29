"use client";

import { CalendarClock } from "lucide-react";
import { formatDate, formatTime, formatWeekday } from "@/lib/datetime";
import { Avatar } from "@/components/ui/Avatar";
import { StatusBadge, type StatusTone } from "@/components/ui/StatusBadge";
import { type VisitAuthorization, type VisitAuthorizationStatus } from "./api";

export const statusMeta: Record<
  VisitAuthorizationStatus,
  { label: string; tone: StatusTone }
> = {
  ready: {
    label: "Ready to use",
    tone: "success",
  },
  expired: {
    label: "Expired",
    tone: "neutral",
  },
  cancelled: {
    label: "Cancelled",
    tone: "neutral",
  },
  revoked: {
    label: "Revoked",
    tone: "danger",
  },
};

const activeStatusMeta: { label: string; tone: StatusTone } = {
  label: "Active",
  tone: "info",
};

/**
 * The status to show a person. The server derives ``display_status`` so an
 * invitation somebody has already used reads "Active", and an elapsed window
 * reads "Expired", instead of the raw stored status.
 */

/**
 * The status to show a person. The server derives ``display_status`` so an
 * invitation somebody has already used reads "Active", and an elapsed window
 * reads "Expired", instead of the raw stored status.
 */
export function statusPresentation(
  status: VisitAuthorizationStatus,
  displayStatus?: string | null,
) {
  const effective = displayStatus ?? status;
  if (effective === "active") return activeStatusMeta;
  return (
    statusMeta[effective as VisitAuthorizationStatus] ?? statusMeta[status]
  );
}

const dayLabel = (value: Date, timeZone?: string | null) =>
  `${formatWeekday(value, timeZone)}, ${formatDate(value, timeZone)}`;

const timeLabel = (value: Date, timeZone?: string | null) =>
  formatTime(value, timeZone);

export function InvitationStatus({
  status,
  displayStatus,
}: {
  status: VisitAuthorizationStatus;
  displayStatus?: string | null;
}) {
  const meta = statusPresentation(status, displayStatus);
  return (
    <StatusBadge
      tone={meta.tone}
      icon={
        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
      }
    >
      {meta.label}
    </StatusBadge>
  );
}

export function VisitWindow({
  from,
  to,
  siteTimezone,
}: {
  from: string;
  to: string;
  siteTimezone: string | null;
}) {
  const start = new Date(from);
  const end = new Date(to);
  const hours = Math.max(
    1,
    Math.round((end.getTime() - start.getTime()) / 3_600_000),
  );
  return (
    <div className="text-xs leading-5 text-[var(--vms-ink-muted)]">
      <p className="flex items-center gap-1.5 font-medium text-[var(--vms-ink)]">
        <CalendarClock aria-hidden className="h-3.5 w-3.5" />
        {dayLabel(start, siteTimezone)}
      </p>
      <p className="mt-0.5">
        {timeLabel(start, siteTimezone)} – {timeLabel(end, siteTimezone)} (
        {hours}h)
      </p>
    </div>
  );
}

export function VisitorCell({
  invitation,
  guestName,
  guestPhone,
  state,
}: {
  invitation?: VisitAuthorization;
  guestName?: string;
  guestPhone?: string | null;
  state?: string;
}) {
  const guests = invitation?.guests ?? [];
  const grouped = guests.length > 1;
  const name = grouped
    ? `${guests.length} visitors`
    : guestName || guests[0]?.display_name_snapshot || "Visitor";
  const detail = grouped
    ? guests.map((guest) => guest.display_name_snapshot).join(", ")
    : guestPhone || guests[0]?.phone_snapshot || "";
  return (
    <div className="flex items-center gap-2.5">
      <span aria-hidden className="flex shrink-0 -space-x-2">
        {(grouped ? guests.slice(0, 2) : [undefined]).map((guest, index) => (
          <Avatar
            key={guest?.id ?? index}
            name={guest?.display_name_snapshot ?? guestName ?? "Visitor"}
            size="sm"
            tone={index === 0 ? "coral" : "ink"}
            decorative
            className="ring-2 ring-[var(--vms-surface)]"
          />
        ))}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-[var(--vms-ink)]">
          {name}
        </p>
        {detail ? (
          <p className="truncate text-xs text-[var(--vms-ink-muted)]">
            {detail}
          </p>
        ) : null}
        {state === "checked_in" ? (
          <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-[color-mix(in_srgb,var(--vms-success)_35%,white)] bg-[var(--vms-success-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--vms-success)]">
            Checked in
          </span>
        ) : null}
      </div>
    </div>
  );
}
