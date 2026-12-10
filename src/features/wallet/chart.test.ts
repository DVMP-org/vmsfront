import { describe, expect, it } from "vitest";

import { buildWalletSeries } from "./chart";

const days = [
  {
    date: "2026-12-08",
    opening_minor: 300000,
    closing_minor: 500000,
    credits_minor: 200000,
    debits_minor: 0,
    categories: [
      {
        kind: "funding" as const,
        credits_minor: 200000,
        debits_minor: 0,
        transaction_count: 1,
      },
    ],
  },
  {
    date: "2026-12-09",
    opening_minor: 500000,
    closing_minor: 380000,
    credits_minor: 0,
    debits_minor: 120000,
    categories: [
      {
        kind: "settlement" as const,
        credits_minor: 0,
        debits_minor: 120000,
        transaction_count: 1,
      },
    ],
  },
];

describe("buildWalletSeries", () => {
  it("builds the balance line and cumulative category lines", () => {
    const series = buildWalletSeries(days);

    expect(series.balance.values).toEqual([5000, 3800]);
    expect(series.funding.values).toEqual([2000, 2000]);
    expect(series.settlement.values).toEqual([0, -1200]);
    expect(series.funding.net).toBe(2000);
    expect(series.settlement.net).toBe(-1200);
    expect(series.settlement.count).toBe(1);
  });
});
