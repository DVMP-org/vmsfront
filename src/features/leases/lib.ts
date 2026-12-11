import { differenceInCalendarDays } from "date-fns/differenceInCalendarDays";

import type { StatusTone } from "@/components/ui/StatusBadge";
import { formatMoney, sumAmounts } from "@/lib/currency";
import {
  formatCalendarDate,
  formatDate,
  toZonedDateTimeInputValue,
} from "@/lib/datetime";

import type {
  ChargeRecurrence,
  Lease,
  LeaseChargeLine,
  LeaseKind,
  LeaseStatus,
} from "./api";

const statusLabels: Record<LeaseStatus, string> = {
  draft: "Draft",
  pending_signature: "Awaiting signature",
  active: "Active",
  expiring: "Expiring",
  terminated: "Terminated",
  expired: "Expired",
  cancelled: "Cancelled",
};

export function leaseStatusLabel(status: LeaseStatus): string {
  return statusLabels[status] ?? status;
}

export function leaseStatusTone(status: LeaseStatus): StatusTone {
  if (status === "active") return "success";
  if (status === "expiring" || status === "pending_signature") return "warning";
  if (status === "terminated" || status === "expired") return "danger";
  return "neutral";
}

const kindLabels: Record<LeaseKind, string> = {
  lease: "Lease",
  tenancy: "Tenancy",
  licence: "Licence",
  stay: "Stay",
};

export function leaseKindLabel(kind: LeaseKind): string {
  return kindLabels[kind] ?? kind;
}

const cadenceLabels: Record<ChargeRecurrence, string> = {
  one_time: "One-off",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  biannual: "Every 6 months",
  yearly: "Yearly",
};

export function cadenceLabel(cadence: ChargeRecurrence): string {
  return cadenceLabels[cadence] ?? cadence;
}

/** Statuses that still hold the Place for the Party. */
export function leaseIsLive(status: LeaseStatus): boolean {
  return (
    status === "draft" ||
    status === "pending_signature" ||
    status === "active" ||
    status === "expiring"
  );
}

export function leaseTermLabel(
  lease: Pick<Lease, "starts_at" | "ends_at">,
  siteTimezone?: string | null,
): string {
  const displayDate = (value: string) =>
    siteTimezone
      ? formatCalendarDate(
          toZonedDateTimeInputValue(value, siteTimezone).slice(0, 10),
        )
      : formatDate(value);
  const from = displayDate(lease.starts_at);
  return lease.ends_at
    ? `${from} – ${displayDate(lease.ends_at)}`
    : `${from} – open ended`;
}

function calendarDayNumber(value: string): number {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

export function leaseDaysRemaining(
  lease: Pick<Lease, "ends_at">,
  now: Date = new Date(),
  siteTimezone?: string | null,
): number | null {
  if (!lease.ends_at) return null;
  if (siteTimezone) {
    const endDay = toZonedDateTimeInputValue(
      lease.ends_at,
      siteTimezone,
    ).slice(0, 10);
    const today = toZonedDateTimeInputValue(now, siteTimezone).slice(0, 10);
    return calendarDayNumber(endDay) - calendarDayNumber(today);
  }
  return differenceInCalendarDays(new Date(lease.ends_at), now);
}

/**
 * The one sentence an operator needs about the term. Drafts and closed terms
 * do not get an expiry countdown because nothing is counting down yet.
 */
export function leaseExpiryCopy(
  lease: Pick<Lease, "status" | "ends_at">,
  now: Date = new Date(),
  siteTimezone?: string | null,
): { label: string; tone: StatusTone } {
  if (lease.status === "cancelled") {
    return { label: "Cancelled before it started", tone: "neutral" };
  }
  if (lease.status === "terminated") {
    return { label: "Ended early", tone: "danger" };
  }
  if (!leaseIsLive(lease.status)) {
    return {
      label: leaseStatusLabel(lease.status),
      tone: leaseStatusTone(lease.status),
    };
  }
  const days = leaseDaysRemaining(lease, now, siteTimezone);
  if (days === null) {
    return { label: "Open ended", tone: "neutral" };
  }
  if (days < 0) {
    return { label: `Ended ${Math.abs(days)} days ago`, tone: "danger" };
  }
  if (days === 0) {
    return { label: "Ends today", tone: "warning" };
  }
  if (days <= 60) {
    return { label: `${days} days left`, tone: "warning" };
  }
  return { label: `${days} days left`, tone: "success" };
}

function liveLines(lines: LeaseChargeLine[]): LeaseChargeLine[] {
  return lines.filter((line) => line.status !== "cancelled");
}

/**
 * Whole months the term covers, used to read a term total on a monthly scale.
 * Open-ended terms have no denominator, so they report nothing.
 */
export function leaseTermMonths(
  lease: Pick<Lease, "starts_at" | "ends_at">,
): number | null {
  if (!lease.ends_at) return null;
  const start = new Date(lease.starts_at);
  const end = new Date(lease.ends_at);
  const monthSpan =
    (end.getUTCFullYear() - start.getUTCFullYear()) * 12 +
    (end.getUTCMonth() - start.getUTCMonth());
  const months = monthSpan + (end.getUTCDate() - start.getUTCDate()) / 30;
  return months > 0 ? months : null;
}

/** What the plan bills for the whole term, every recurring line added up. */
export function recurringTotal(lines: LeaseChargeLine[]): number {
  return sumAmounts(
    liveLines(lines)
      .filter((line) => line.recurrence !== "one_time")
      .map((line) => line.amount),
  );
}

/**
 * The plan read on a monthly scale so mixed terms and cadences compare.
 *
 * A line amount is the total for its tenure, not a per-cycle price, so the
 * monthly figure is that total spread across the months the term covers.
 */
export function monthlyEquivalent(
  lines: LeaseChargeLine[],
  termMonths: number | null,
): number {
  if (!termMonths || termMonths <= 0) return 0;
  return recurringTotal(lines) / termMonths;
}

/** One-off charges sit outside the recurring total; they are shown separately. */
export function oneOffTotal(lines: LeaseChargeLine[]): number {
  return sumAmounts(
    liveLines(lines)
      .filter((line) => line.recurrence === "one_time")
      .map((line) => line.amount),
  );
}

export type PlanGroup = {
  cadence: ChargeRecurrence;
  /** The tenure total of the lines billed at this cadence. */
  total: number;
  /** One payment at this cadence, when the term bounds the payments. */
  perCycle: number | null;
  /** How many payments that total becomes, when the term bounds them. */
  count: number | null;
  names: string[];
};

/**
 * The charge plan grouped by cadence. Reading it this way is what makes a plan
 * reviewable before confirmation: three monthly lines and one yearly line, each
 * with the payment it produces and the term total behind it.
 */
export function groupPlanByCadence(lines: LeaseChargeLine[]): PlanGroup[] {
  const groups = new Map<ChargeRecurrence, PlanGroup>();
  for (const line of liveLines(lines)) {
    const group = groups.get(line.recurrence) ?? {
      cadence: line.recurrence,
      total: 0,
      perCycle: 0,
      count: 0,
      names: [],
    };
    group.total += sumAmounts([line.amount]);
    if (
      group.perCycle === null ||
      line.installment_amount == null ||
      line.installment_count == null
    ) {
      group.perCycle = null;
      group.count = null;
    } else {
      group.perCycle += sumAmounts([line.installment_amount]);
      group.count = (group.count ?? 0) + line.installment_count;
    }
    group.names.push(line.name);
    groups.set(line.recurrence, group);
  }
  const order: ChargeRecurrence[] = [
    "monthly",
    "quarterly",
    "biannual",
    "yearly",
    "weekly",
    "daily",
    "one_time",
  ];
  return order
    .filter((cadence) => groups.has(cadence))
    .map((cadence) => groups.get(cadence)!);
}

/**
 * The one-line reading of a plan line: the term total first, then the payments
 * the cadence splits it into, so a figure is never read as a per-cycle price.
 */
export function lineBillingCopy(line: LeaseChargeLine): string {
  const total = formatMoney(line.amount, line.currency);
  if (line.installment_count == null || line.installment_amount == null) {
    return `${total} for the term`;
  }
  if (line.installment_count === 1) {
    return `${total} for the term, paid in full`;
  }
  return `${total} for the term · ${line.installment_count} × ${formatMoney(
    line.installment_amount,
    line.currency,
  )}`;
}

export type LeaseAttentionReason = {
  id: "expiring" | "unsigned" | "no_plan" | "open_ended";
  label: string;
  tone: StatusTone;
};

/** Why a lease deserves attention now: expiry, an unsigned draft, a bare plan. */
export function leaseAttentionReasons(
  lease: Pick<Lease, "status" | "ends_at" | "signed_at"> & {
    charge_lines: LeaseChargeLine[];
  },
  now: Date = new Date(),
  siteTimezone?: string | null,
): LeaseAttentionReason[] {
  const reasons: LeaseAttentionReason[] = [];
  if (
    (lease.status === "active" || lease.status === "expiring") &&
    lease.ends_at
  ) {
    const days = leaseDaysRemaining(lease, now, siteTimezone);
    if (days !== null && days <= 60) {
      reasons.push({
        id: "expiring",
        label: days < 0 ? "Term has run out" : `Ends in ${days} days`,
        tone: days < 0 ? "danger" : "warning",
      });
    }
  }
  if (
    (lease.status === "draft" || lease.status === "pending_signature") &&
    !lease.signed_at
  ) {
    reasons.push({
      id: "unsigned",
      label: "Not signed yet",
      tone: "warning",
    });
  }
  if (
    (lease.status === "draft" || lease.status === "pending_signature") &&
    liveLines(lease.charge_lines).length === 0
  ) {
    reasons.push({
      id: "no_plan",
      label: "No charges planned",
      tone: "neutral",
    });
  }
  if (lease.status === "active" && !lease.ends_at) {
    reasons.push({
      id: "open_ended",
      label: "No end date, so it never expires",
      tone: "neutral",
    });
  }
  return reasons;
}
