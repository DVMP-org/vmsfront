"use client";

/**
 * Invitation helpers and formatters.
 *
 * Bucketing, filtering and draft helpers are pure functions so they can be
 * unit tested and reused by any view of invitations.
 */

import type { VisitAuthorization, VisitAuthorizationStatus } from "./api";
import {
  toDateTimeInputValue,
  toZonedDateTimeInputValue,
} from "@/lib/datetime";

export const PAGE_SIZE = 8;
export const MAX_INVITATION_GUESTS = 20;

export type InvitationTab = "all" | "upcoming" | "on_site" | "past";
export type InvitationStatusTab = Exclude<InvitationTab, "all">;
export type VisitDateFilter = "all" | "today" | "week" | "month";
export type StatusFilter = "all" | VisitAuthorizationStatus;

/**
 * Parse the maximum-entries field the way the operator typed it. Anything
 * unreadable falls back to a single entry, and the value is capped so a stray
 * keystroke cannot open an invitation for hundreds of passages.
 */
export function clampMaxUses(value: string | number) {
  const parsed =
    typeof value === "number" ? value : Number.parseInt(value.trim(), 10);
  if (!Number.isFinite(parsed)) return 1;
  return Math.min(100, Math.max(1, Math.trunc(parsed)));
}

const TERMINAL_INVITATION_STATUSES = new Set([
  "cancelled",
  "revoked",
  "expired",
]);

/**
 * A visitor is on site as soon as they pass any checkpoint, even while another
 * dependent checkpoint is still owed (``entry_in_progress``).
 */
export function isGuestOnSite(guest: { state: string }) {
  return guest.state === "checked_in" || guest.state === "entry_in_progress";
}

export function invitationBucket(
  invitation: VisitAuthorization,
  now: number,
): InvitationStatusTab {
  if (invitation.guests.some(isGuestOnSite)) return "on_site";
  if (TERMINAL_INVITATION_STATUSES.has(invitation.status)) return "past";
  if (new Date(invitation.valid_to).getTime() < now) return "past";
  return "upcoming";
}

export function bucketInvitations(items: VisitAuthorization[]) {
  const now = Date.now();
  const buckets: Record<InvitationTab, VisitAuthorization[]> = {
    all: [...items],
    upcoming: [],
    on_site: [],
    past: [],
  };
  for (const invitation of items) {
    buckets[invitationBucket(invitation, now)].push(invitation);
  }
  const byStart = (left: VisitAuthorization, right: VisitAuthorization) =>
    new Date(left.valid_from).getTime() - new Date(right.valid_from).getTime();
  buckets.upcoming.sort(byStart);
  buckets.on_site.sort(byStart);
  buckets.past.sort(
    (left, right) =>
      new Date(right.valid_from).getTime() -
      new Date(left.valid_from).getTime(),
  );
  buckets.all.sort(
    (left, right) =>
      new Date(right.valid_from).getTime() -
      new Date(left.valid_from).getTime(),
  );
  return buckets;
}

export function filterInvitations(
  items: VisitAuthorization[],
  {
    search,
    visitDate,
    status,
    siteTimezone,
  }: {
    search: string;
    visitDate: VisitDateFilter;
    status: StatusFilter;
    siteTimezone?: string | null;
  },
) {
  const needle = search.trim().toLowerCase();
  const now = new Date();
  const nowDay = siteTimezone
    ? toZonedDateTimeInputValue(now, siteTimezone).slice(0, 10)
    : toDateTimeInputValue(now).slice(0, 10);
  const [year, month, day] = nowDay.split("-").map(Number);
  const horizonDay =
    visitDate === "today"
      ? nowDay
      : new Date(
          Date.UTC(
            year,
            month - 1,
            day + (visitDate === "week" ? 7 : visitDate === "month" ? 30 : 0),
          ),
        )
          .toISOString()
          .slice(0, 10);
  return items.filter((invitation) => {
    if (status !== "all" && invitation.status !== status) return false;
    if (visitDate !== "all") {
      const startDay = siteTimezone
        ? toZonedDateTimeInputValue(invitation.valid_from, siteTimezone).slice(
            0,
            10,
          )
        : toDateTimeInputValue(invitation.valid_from).slice(0, 10);
      if (visitDate === "today" && startDay !== nowDay) return false;
      if (visitDate !== "today" && startDay > horizonDay) return false;
    }
    if (!needle) return true;
    return [
      invitation.code,
      invitation.purpose ?? "",
      invitation.host_party?.display_name ?? "",
      ...invitation.guests.map(
        (guest) =>
          `${guest.display_name_snapshot} ${guest.phone_snapshot ?? ""} ${guest.email_snapshot ?? ""} ${invitation.code}-${guest.suffix} ${guest.suffix}`,
      ),
    ]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });
}

export interface GuestDraft {
  id: string;
  display_name: string;
  email: string;
  phone: string;
}

export function createGuestDraft(): GuestDraft {
  return {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `guest-${Date.now()}-${Math.random()}`,
    display_name: "",
    email: "",
    phone: "",
  };
}

export function updateGuest(
  setGuests: React.Dispatch<React.SetStateAction<GuestDraft[]>>,
  guestId: string,
  field: "display_name" | "email" | "phone",
  value: string,
) {
  setGuests((current) =>
    current.map((guest) =>
      guest.id === guestId ? { ...guest, [field]: value } : guest,
    ),
  );
}
