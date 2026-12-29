import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { LeaseChargeLine } from "../api";
import { LeasePlanSummary } from "./LeasePlanSummary";

const line: LeaseChargeLine = {
  id: "line-rent",
  name: "Monthly rent",
  amount: "120000.00",
  currency: "NGN",
  recurrence: "monthly",
  first_due_date: "2026-12-01",
  installment_count: 12,
  installment_amount: "10000.00",
  last_installment_amount: "10000.00",
  create_definition: false,
  charge_definition_id: "definition-rent",
  charge_assignment_id: "assignment-rent",
  status: "applied",
  created_at: "2026-11-01T00:00:00Z",
};

describe("LeasePlanSummary", () => {
  it("links issued charge lines to their schedule assignment", () => {
    render(<LeasePlanSummary lines={[line]} currency="NGN" termMonths={12} />);

    expect(
      screen.getByRole("link", { name: "View schedules for Monthly rent" }),
    ).toHaveAttribute("href", "/admin/charges/assignments/assignment-rent");
  });

  it("does not link planned or cancelled lines to schedules", () => {
    render(
      <LeasePlanSummary
        lines={[
          { ...line, charge_assignment_id: null, status: "planned" },
          { ...line, id: "line-cancelled", status: "cancelled" },
        ]}
        currency="NGN"
        termMonths={12}
      />,
    );

    expect(
      screen.queryByRole("region", { name: "Issued charge schedules" }),
    ).toBeNull();
  });
});
