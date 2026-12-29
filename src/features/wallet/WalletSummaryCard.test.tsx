import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  useWallet: vi.fn(),
  useWalletActivityTrend: vi.fn(),
}));

vi.mock("./queries", () => ({
  useWallet: mocks.useWallet,
  useWalletActivityTrend: mocks.useWalletActivityTrend,
}));

vi.mock("./FundWalletDialog", () => ({
  FundWalletDialog: () => null,
}));

import { WalletSummaryCard } from "./WalletSummaryCard";

describe("WalletSummaryCard", () => {
  beforeEach(() => {
    mocks.useWallet.mockReturnValue({
      data: {
        wallet_id: "wallet-1",
        organization_id: "org-1",
        party_id: "party-1",
        currency: "NGN",
        status: "active",
        posted_minor: 250000,
        held_minor: 0,
        available_minor: 250000,
        posted: "2500.00",
        held: "0.00",
        available: "2500.00",
        as_of: "2026-12-09T12:00:00Z",
      },
    });
    mocks.useWalletActivityTrend.mockReturnValue({
      data: {
        currency: "NGN",
        timezone: "Africa/Lagos",
        days: [
          {
            date: "2026-12-08",
            opening_minor: 0,
            closing_minor: 50000,
            credits_minor: 50000,
            debits_minor: 0,
            categories: [
              {
                kind: "funding",
                credits_minor: 50000,
                debits_minor: 0,
                transaction_count: 1,
              },
            ],
          },
          {
            date: "2026-12-09",
            opening_minor: 50000,
            closing_minor: 40000,
            credits_minor: 0,
            debits_minor: 10000,
            categories: [
              {
                kind: "settlement",
                credits_minor: 0,
                debits_minor: 10000,
                transaction_count: 1,
              },
            ],
          },
        ],
      },
      isLoading: false,
      isError: false,
    });
  });

  it("shows the wallet balance, 30-day change, actions and activity chart", () => {
    render(
      <WalletSummaryCard
        placeId="place-1"
        variant="full"
        showFundAction
        selectedDate="2026-12-08"
      />,
    );

    const card = document.querySelector(
      "section[aria-labelledby='wallet-balance-heading']",
    );
    expect(card).not.toBeNull();
    expect(
      within(card).getByRole("heading", {
        name: "Wallet Activity",
      }),
    ).toBeVisible();
    expect(
      within(card).getByRole("group", {
        name: "Wallet balance and category activity",
      }),
    ).toBeInTheDocument();
    expect(within(card).getAllByText(/400/).length).toBeGreaterThan(0);
    expect(
      within(card).getByRole("button", { name: "Top Up Wallet" }),
    ).toBeInTheDocument();
    expect(
      within(card).getByRole("link", { name: "Make Payment" }),
    ).toHaveAttribute("href", "/workspace/place-1/charges");
    fireEvent.click(within(card).getByRole("button", { name: "7D" }));
    expect(mocks.useWalletActivityTrend).toHaveBeenLastCalledWith(
      "place-1",
      7,
      "UTC",
    );
  });

  it("shows a full-layout skeleton while wallet data loads", () => {
    mocks.useWallet.mockReturnValue({ data: undefined, isLoading: true });
    render(<WalletSummaryCard placeId="place-1" variant="full" />);
    expect(
      screen.getByRole("status", { name: "Loading wallet" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Loading wallet balance and activity trend"),
    ).toBeInTheDocument();
  });
});
