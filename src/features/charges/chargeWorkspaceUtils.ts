import type { Schedule } from "./api";
import { toDateInputValue } from "@/lib/datetime";
import { humanize } from "@/lib/strings";

export type ChargeAction = "new" | "definition" | "assignment";

export const recurrenceLabels: Record<string, string> = {
  one_time: "One time",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  biannual: "Twice yearly",
  yearly: "Yearly",
};

export function recurrenceLabel(value: string) {
  return recurrenceLabels[value] || humanize(value);
}

export function scheduleStatusLabel(schedule: Schedule) {
  return schedule.status === "scheduled" &&
    Number(schedule.balance) === 0 &&
    Number(schedule.waived_amount) > 0
    ? "Waived"
    : humanize(schedule.status);
}

/** Today as a `YYYY-MM-DD` value for `<input type="date">` in the local zone. */
export function todayInputValue() {
  return toDateInputValue(new Date());
}

/**
 * Convert a date-only input to an offset-aware timestamp.
 *
 * The API stores timestamps and rejects nothing now, but an anchor at local noon
 * keeps the calendar day stable for every client offset.
 */
export function isoFromDateInput(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(`${value}T12:00:00`);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}
