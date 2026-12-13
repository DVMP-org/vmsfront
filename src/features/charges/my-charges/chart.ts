import type { PlaceCharge } from "@/features/place-workspace/api";

export type ChargeSeriesKey = "billed" | "paid" | "outstanding";

export interface ChargeSeriesDefinition {
  key: ChargeSeriesKey;
  label: string;
  shortLabel: string;
  color: string;
}

/** One line per money state, all on the same amount axis. */
export const CHARGE_SERIES: ChargeSeriesDefinition[] = [
  {
    key: "billed",
    label: "Billed",
    shortLabel: "Billed",
    color: "#1f2933",
  },
  {
    key: "paid",
    label: "Paid",
    shortLabel: "Paid",
    color: "#16a34a",
  },
  {
    key: "outstanding",
    label: "Outstanding",
    shortLabel: "Outstanding",
    color: "#ff6b4a",
  },
];

export const ALL_CHARGE_SERIES_KEYS: ChargeSeriesKey[] = CHARGE_SERIES.map(
  (series) => series.key,
);

export interface ChargeActivityPoint {
  /** Calendar month in `YYYY-MM` form. */
  month: string;
  /** Amount billed for schedules due in this month. */
  billed: number;
  /** Amount settled for schedules due in this month. */
  paid: number;
  /** Balance still owed for schedules due in this month. */
  outstanding: number;
  /** Number of schedules due in this month. */
  count: number;
}

export interface ChargeActivityTotals {
  billed: number;
  paid: number;
  outstanding: number;
  count: number;
}

/** Fill quiet calendar months between observed schedule activity. */
export function fillChargeActivityMonths(
  points: ChargeActivityPoint[],
): ChargeActivityPoint[] {
  if (!points.length) return [];
  const buckets = new Map(points.map((point) => [point.month, point]));
  const ordered = [...points].sort((left, right) =>
    left.month.localeCompare(right.month),
  );
  const [startYear, startMonth] = ordered[0].month.split("-").map(Number);
  const [endYear, endMonth] = ordered.at(-1)!.month.split("-").map(Number);
  const filled: ChargeActivityPoint[] = [];
  let year = startYear;
  let month = startMonth;

  while (year < endYear || (year === endYear && month <= endMonth)) {
    const key = `${year}-${String(month).padStart(2, "0")}`;
    filled.push(
      buckets.get(key) ?? {
        month: key,
        billed: 0,
        paid: 0,
        outstanding: 0,
        count: 0,
      },
    );
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  return filled;
}

export function chargeMonthKey(value: string): string | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function amount(value: string | number | null | undefined) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Aggregate charge schedules into monthly billed, paid and outstanding totals.
 *
 * Void schedules are excluded. Months with no schedules between the first and
 * last activity are filled with zeroes so the line does not imply activity that
 * never happened.
 */
export function buildChargeActivity(items: PlaceCharge[]): {
  points: ChargeActivityPoint[];
  totals: ChargeActivityTotals;
} {
  const buckets = new Map<string, ChargeActivityPoint>();
  const totals: ChargeActivityTotals = {
    billed: 0,
    paid: 0,
    outstanding: 0,
    count: 0,
  };

  for (const item of items) {
    if (item.status === "void") continue;
    const month = chargeMonthKey(item.due_date);
    if (!month) continue;
    const billed = amount(item.amount);
    const balance = Math.max(0, amount(item.balance));
    const paid = Math.max(0, billed - balance);
    const point = buckets.get(month) ?? {
      month,
      billed: 0,
      paid: 0,
      outstanding: 0,
      count: 0,
    };
    point.billed += billed;
    point.paid += paid;
    point.outstanding += balance;
    point.count += 1;
    buckets.set(month, point);
    totals.billed += billed;
    totals.paid += paid;
    totals.outstanding += balance;
    totals.count += 1;
  }

  if (!buckets.size) return { points: [], totals };

  const ordered = [...buckets.values()].sort((left, right) =>
    left.month.localeCompare(right.month),
  );
  const [startYear, startMonth] = ordered[0].month.split("-").map(Number);
  const [endYear, endMonth] = ordered.at(-1)!.month.split("-").map(Number);
  const points: ChargeActivityPoint[] = [];
  let year = startYear;
  let month = startMonth;

  while (year < endYear || (year === endYear && month <= endMonth)) {
    const key = `${year}-${String(month).padStart(2, "0")}`;
    points.push(
      buckets.get(key) ?? {
        month: key,
        billed: 0,
        paid: 0,
        outstanding: 0,
        count: 0,
      },
    );
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  return { points, totals };
}
