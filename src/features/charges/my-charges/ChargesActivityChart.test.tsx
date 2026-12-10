import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { PlaceCharge } from "@/features/place-workspace/api";

import { ChargesActivityChart } from "./ChargesActivityChart";
import { ALL_CHARGE_SERIES_KEYS } from "./chart";

const charges: PlaceCharge[] = [
  {
    id: "jan",
    title: "Monthly service charge",
    due_date: "2026-01-10T00:00:00Z",
    amount: "1000.00",
    balance: "250.00",
    currency: "NGN",
    status: "scheduled",
    can_pay: true,
    target_place_id: "unit",
  },
  {
    id: "feb",
    title: "Monthly service charge",
    due_date: "2026-02-10T00:00:00Z",
    amount: "2000.00",
    balance: "2000.00",
    currency: "NGN",
    status: "scheduled",
    can_pay: true,
    target_place_id: "unit",
  },
];

const allSeries = new Set(ALL_CHARGE_SERIES_KEYS);

describe("ChargesActivityChart", () => {
  it("renders a series for billed, paid and outstanding", () => {
    const { container } = render(
      <ChargesActivityChart
        items={charges}
        currency="NGN"
        visible={allSeries}
        onToggle={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("group", { name: "Charge activity" }),
    ).toBeInTheDocument();
    expect(
      container.querySelector('path[stroke="#1f2933"]'),
    ).toBeInTheDocument();
    expect(
      container.querySelector('path[stroke="#16a34a"]'),
    ).toBeInTheDocument();
    expect(
      container.querySelector('path[stroke="#ff6b4a"]'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Billed: .*3,000/)).toBeInTheDocument();
  });

  it("toggles a series from the legend", () => {
    const onToggle = vi.fn();
    render(
      <ChargesActivityChart
        items={charges}
        currency="NGN"
        visible={allSeries}
        onToggle={onToggle}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Paid:/ }));
    expect(onToggle).toHaveBeenCalledWith("paid");
  });

  it("shows point details and selects a month", () => {
    const onSelectMonth = vi.fn();
    render(
      <ChargesActivityChart
        items={charges}
        currency="NGN"
        visible={allSeries}
        onToggle={vi.fn()}
        onSelectMonth={onSelectMonth}
      />,
    );

    const point = screen.getByRole("button", {
      name: /February 2026, .*2,000 billed/,
    });
    fireEvent.focus(point);

    expect(screen.getByText(/1 charge/)).toBeInTheDocument();

    fireEvent.click(point);
    expect(onSelectMonth).toHaveBeenCalledWith("2026-02");
  });
});
