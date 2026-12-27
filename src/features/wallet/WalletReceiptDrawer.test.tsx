import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { WalletJournalEntry } from "./api";
import { WalletReceiptDrawer } from "./WalletReceiptDrawer";

const entry: WalletJournalEntry = {
  id: "journal-usd",
  reference: "WAL-USD-001",
  kind: "funding",
  amount: "125.00",
  amount_minor: 12500,
  currency: "USD",
  direction: "credit",
  created_at: "2026-12-08T10:00:00Z",
  lines: [
    {
      account: "funding_clearing",
      direction: "debit",
      amount: "125.00",
      amount_minor: 12500,
    },
    {
      account: "party_liability",
      direction: "credit",
      amount: "125.00",
      amount_minor: 12500,
    },
  ],
};

describe("WalletReceiptDrawer", () => {
  it("formats the journal and balanced ledger totals in the wallet currency", () => {
    render(<WalletReceiptDrawer entry={entry} onClose={() => {}} />);

    expect(screen.getByText(/\+\$125/)).toBeInTheDocument();
    expect(screen.getByText("Balanced")).toBeInTheDocument();
    expect(screen.getAllByText("$125")).toHaveLength(4);
    expect(screen.getAllByText("Top-up").length).toBeGreaterThan(0);
    expect(screen.getByText("Core")).toBeInTheDocument();
  });

  it("keeps the receipt closed when there is no selected journal", () => {
    render(<WalletReceiptDrawer entry={null} onClose={() => {}} />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText("Ledger lines")).not.toBeInTheDocument();
  });
});
