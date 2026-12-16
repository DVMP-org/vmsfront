import { differenceInCalendarDays } from "date-fns/differenceInCalendarDays";
import {
  formatTime,
  relativeTime as formatRelativeTime,
  toDateInputValue,
  toZonedDateTimeInputValue,
} from "@/lib/datetime";

export function formatOverviewRelativeTime(
  value: string,
  timeZone?: string | null,
) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const dateKey = timeZone
    ? toZonedDateTimeInputValue(date, timeZone).slice(0, 10)
    : toDateInputValue(date);
  const todayKey = timeZone
    ? toZonedDateTimeInputValue(new Date(), timeZone).slice(0, 10)
    : toDateInputValue(new Date());
  const days = differenceInCalendarDays(
    new Date(`${todayKey}T00:00:00`),
    new Date(`${dateKey}T00:00:00`),
  );
  if (days === 0) return `Today, ${formatTime(date, timeZone)}`;
  if (days === 1) return `Yesterday, ${formatTime(date, timeZone)}`;
  return formatRelativeTime(value);
}
