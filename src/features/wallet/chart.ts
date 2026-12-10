import type { WalletActivityTrendDay, WalletJournalEntry } from "./api";

export type WalletSeriesKey = "balance" | WalletJournalEntry["kind"];

export interface WalletSeriesDefinition {
  key: WalletSeriesKey;
  label: string;
  shortLabel: string;
  color: string;
  axis: "balance" | "flow";
}

/** One definition per line. Add a category here to render it everywhere. */
export const WALLET_SERIES: WalletSeriesDefinition[] = [
  {
    key: "balance",
    label: "Wallet balance (end of day)",
    shortLabel: "Balance",
    color: "#ff6b4a",
    axis: "balance",
  },
  {
    key: "funding",
    label: "Top-ups",
    shortLabel: "Top-ups",
    color: "#16a34a",
    axis: "flow",
  },
  {
    key: "settlement",
    label: "Payments",
    shortLabel: "Payments",
    color: "#e11d48",
    axis: "flow",
  },
  {
    key: "refund",
    label: "Refunds",
    shortLabel: "Refunds",
    color: "#2563eb",
    axis: "flow",
  },
  {
    key: "adjustment",
    label: "Adjustments",
    shortLabel: "Adjustments",
    color: "#7c3aed",
    axis: "flow",
  },
];

export const CATEGORY_SERIES = WALLET_SERIES.filter(
  (series) => series.axis === "flow",
);

export const ALL_SERIES_KEYS: WalletSeriesKey[] = WALLET_SERIES.map(
  (series) => series.key,
);

export function seriesDefinition(key: WalletSeriesKey) {
  return WALLET_SERIES.find((series) => series.key === key);
}

export interface WalletDailyCategory {
  credits: number;
  debits: number;
  count: number;
}

export interface WalletSeriesData {
  key: WalletSeriesKey;
  /** Values in major units, one per day. */
  values: number[];
  /** Daily category movement for the point tooltip. */
  daily: WalletDailyCategory[];
  /** Credits minus debits across the selected range, in major units. */
  net: number;
  /** Journal count across the selected range. */
  count: number;
}

function emptyDaily(points: number) {
  return Array.from({ length: points }, () => ({
    credits: 0,
    debits: 0,
    count: 0,
  }));
}

/**
 * Build one numeric series per line from the daily trend.
 *
 * Balance is the posted end-of-day balance. Category lines are the cumulative
 * net movement inside the selected range, so every line starts at zero and can
 * share a readable right-hand axis while the balance keeps the left axis.
 */
export function buildWalletSeries(
  points: WalletActivityTrendDay[],
): Record<WalletSeriesKey, WalletSeriesData> {
  const result = {} as Record<WalletSeriesKey, WalletSeriesData>;
  for (const definition of WALLET_SERIES) {
    result[definition.key] = {
      key: definition.key,
      values: [],
      daily: emptyDaily(points.length),
      net: 0,
      count: 0,
    };
  }

  const running = new Map<WalletSeriesKey, number>(
    CATEGORY_SERIES.map((series) => [series.key, 0]),
  );

  points.forEach((point, index) => {
    result.balance.values.push(point.closing_minor / 100);

    for (const definition of CATEGORY_SERIES) {
      const row = point.categories.find(
        (category) => category.kind === definition.key,
      );
      const credits = (row?.credits_minor ?? 0) / 100;
      const debits = (row?.debits_minor ?? 0) / 100;
      const movement = credits - debits;
      const current = (running.get(definition.key) ?? 0) + movement;
      running.set(definition.key, current);
      result[definition.key].values.push(current);
      result[definition.key].daily[index] = {
        credits,
        debits,
        count: row?.transaction_count ?? 0,
      };
      result[definition.key].net += movement;
      result[definition.key].count += row?.transaction_count ?? 0;
    }
  });

  return result;
}

export function compactAmount(value: number) {
  return new Intl.NumberFormat(undefined, {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatDay(value: string, options: Intl.DateTimeFormatOptions = {}) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
    ...options,
  }).format(new Date(`${value}T12:00:00Z`));
}
