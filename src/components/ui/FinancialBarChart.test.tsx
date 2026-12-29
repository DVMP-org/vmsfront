import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FinancialBarChart } from "./FinancialBarChart";

describe("FinancialBarChart", () => {
  it("renders the chart without an inline data table", () => {
    render(
      <FinancialBarChart
        title="Recent wallet flow"
        description="Credits and debits on this page."
        points={[
          {
            label: "Yesterday",
            currency: "NGN",
            primary: 1000,
            secondary: 250,
          },
        ]}
        primaryLabel="Credits"
        secondaryLabel="Debits"
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Recent wallet flow" }),
    ).toBeVisible();
    expect(
      screen.getByRole("img", { name: /Credits: NGN/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText("View chart data")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
  });
});
