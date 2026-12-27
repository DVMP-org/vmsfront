import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FinancialAreaChart } from "./FinancialAreaChart";

const points = [
  {
    label: "November 2026",
    currency: "NGN",
    primary: 15000,
    secondary: 20000,
  },
  {
    label: "December 2026",
    currency: "NGN",
    primary: 9000,
    secondary: 12000,
  },
];

describe("FinancialAreaChart", () => {
  it("draws the coral area series with a readable legend", () => {
    const { container } = render(
      <FinancialAreaChart
        title="Remaining balance by due month"
        description="Outstanding balance against the billed total."
        points={points}
        primaryLabel="Remaining"
        secondaryLabel="Billed"
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Remaining balance by due month" }),
    ).toBeVisible();
    expect(container.querySelector('path[stroke="#ff6b4a"]')).not.toBeNull();
    expect(container.querySelector("linearGradient stop")).not.toBeNull();
    expect(screen.getByText("All values in NGN")).toBeVisible();
    expect(screen.getAllByText("Remaining").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Billed").length).toBeGreaterThan(0);
  });

  it("does not render an inline chart data table", () => {
    render(
      <FinancialAreaChart
        title="Remaining balance by due month"
        description="Outstanding balance against the billed total."
        points={points}
        primaryLabel="Remaining"
        secondaryLabel="Billed"
      />,
    );

    expect(screen.queryByText("View chart data")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("explains an empty series instead of drawing a flat area", () => {
    render(
      <FinancialAreaChart
        title="Remaining balance by due month"
        description="Outstanding balance against the billed total."
        points={[]}
        primaryLabel="Remaining"
        emptyMessage="Nothing outstanding on this page."
      />,
    );

    expect(screen.getByText("Nothing outstanding on this page.")).toBeVisible();
  });

  it("treats a fully settled series as empty instead of a flat line", () => {
    render(
      <FinancialAreaChart
        title="Remaining balance by due month"
        description="Outstanding balance against the billed total."
        points={[
          {
            label: "December 2026",
            currency: "NGN",
            primary: 0,
            secondary: 0,
          },
        ]}
        primaryLabel="Remaining"
        emptyMessage="Nothing outstanding on this page."
      />,
    );

    expect(screen.getByText("Nothing outstanding on this page.")).toBeVisible();
  });

  it("omits the reference line when no second series is supplied", () => {
    const { container } = render(
      <FinancialAreaChart
        title="Remaining balance by due month"
        description="Outstanding balance."
        points={[{ label: "December 2026", currency: "NGN", primary: 4500 }]}
        primaryLabel="Remaining"
        secondaryLabel="Billed"
      />,
    );

    expect(
      container.querySelector('path[stroke="var(--vms-data-secondary)"]'),
    ).toBeNull();
    expect(screen.queryByText("Billed")).toBeNull();
  });
});
