import { describe, expect, it } from "vitest";

import type { PlaceCharge } from "@/features/place-workspace/api";

import { buildChargeActivity } from "./chart";

function charge(
  overrides: Partial<PlaceCharge> & Pick<PlaceCharge, "id" | "due_date">,
): PlaceCharge {
  return {
    title: "Monthly service charge",
    amount: "25000.00",
    balance: "25000.00",
    currency: "NGN",
    status: "scheduled",
    can_pay: true,
    target_place_id: "unit",
    ...overrides,
  };
}

describe("buildChargeActivity", () => {
  it("aggregates billed, paid and outstanding by month and fills gaps", () => {
    const result = buildChargeActivity([
      charge({
        id: "jan",
        due_date: "2026-01-10T00:00:00Z",
        amount: "1000.00",
        balance: "250.00",
      }),
      charge({
        id: "mar",
        due_date: "2026-03-10T00:00:00Z",
        amount: "2000.00",
        balance: "2000.00",
      }),
      charge({
        id: "void",
        due_date: "2026-03-15T00:00:00Z",
        status: "void",
      }),
    ]);

    expect(result.points.map((point) => point.month)).toEqual([
      "2026-01",
      "2026-02",
      "2026-03",
    ]);
    expect(result.points[0]).toMatchObject({
      billed: 1000,
      paid: 750,
      outstanding: 250,
      count: 1,
    });
    expect(result.points[1]).toMatchObject({
      billed: 0,
      paid: 0,
      outstanding: 0,
      count: 0,
    });
    expect(result.points[2]).toMatchObject({
      billed: 2000,
      paid: 0,
      outstanding: 2000,
      count: 1,
    });
    expect(result.totals).toEqual({
      billed: 3000,
      paid: 750,
      outstanding: 2250,
      count: 2,
    });
  });

  it("returns no points when every schedule is void", () => {
    const result = buildChargeActivity([
      charge({
        id: "void",
        due_date: "2026-02-01T00:00:00Z",
        status: "void",
      }),
    ]);

    expect(result.points).toEqual([]);
    expect(result.totals.count).toBe(0);
  });
});
