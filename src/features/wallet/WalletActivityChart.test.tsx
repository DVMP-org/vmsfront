import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ALL_SERIES_KEYS } from "./chart";
import { WalletActivityChart } from "./WalletActivityChart";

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

const allSeries = new Set(ALL_SERIES_KEYS);

describe("WalletActivityChart", () => {
  it("renders one colored line per visible series", () => {
    const { container } = render(
      <WalletActivityChart
        points={days}
        currency="NGN"
        visible={allSeries}
        onToggle={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("group", {
        name: "Wallet balance and category activity",
      }),
    ).toBeInTheDocument();
    expect(
      container.querySelector('path[stroke="#ff6b4a"]'),
    ).toBeInTheDocument();
    expect(
      container.querySelector('path[stroke="#16a34a"]'),
    ).toBeInTheDocument();
    expect(
      container.querySelector('path[stroke="#e11d48"]'),
    ).toBeInTheDocument();
  });

  it("toggles a series from its legend", () => {
    const onToggle = vi.fn();
    render(
      <WalletActivityChart
        points={days}
        currency="NGN"
        visible={allSeries}
        onToggle={onToggle}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Payments/ }));
    expect(onToggle).toHaveBeenCalledWith("settlement");
  });

  it("shows point details and selects the journal date", () => {
    const onSelectDate = vi.fn();
    render(
      <WalletActivityChart
        points={days}
        currency="NGN"
        visible={allSeries}
        onToggle={vi.fn()}
        onSelectDate={onSelectDate}
      />,
    );

    const day = screen.getByRole("button", {
      name: /Dec 9, 2026, closing balance/,
    });
    fireEvent.focus(day);

    expect(screen.getByText("End-of-day balance")).toBeInTheDocument();
    expect(screen.getByText(/Payments · 1 tx/)).toBeInTheDocument();

    fireEvent.click(day);
    expect(onSelectDate).toHaveBeenCalledWith("2026-12-09");
  });
});
