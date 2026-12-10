import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FinancialBarChart } from "./FinancialBarChart";

describe("FinancialBarChart", () => {
  it("renders each chart value in a keyboard-accessible data table", async () => {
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
    expect(screen.getByRole("img", { name: /Credits: NGN/ })).toBeInTheDocument();

    const details = screen.getByText("View chart data").closest("details");
    expect(details).not.toBeNull();
    details!.open = true;
    expect(
      within(details!).getByRole("table", {
        name: "Recent wallet flow values",
      }),
    ).toBeInTheDocument();
    expect(within(details!).getByText(/NGN.*250/)).toBeInTheDocument();
  });
});
