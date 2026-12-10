import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const journalEntries = [
  {
    id: "journal-credit",
    reference: "WAL-001",
    kind: "funding",
    amount: "5000.00",
    amount_minor: 500000,
    currency: "NGN",
    direction: "credit",
    created_at: "2026-12-08T10:00:00Z",
  },
  {
    id: "journal-debit",
    reference: "WAL-002",
    kind: "settlement",
    amount: "1200.00",
    amount_minor: 120000,
    currency: "NGN",
    direction: "debit",
    created_at: "2026-12-08T11:00:00Z",
  },
];

const mocks = vi.hoisted(() => ({
  syncToUrl: vi.fn(),
  items: [] as Array<Record<string, unknown>>,
}));

vi.mock("./queries", () => ({
  useWalletActivity: () => ({
    data: {
      items: mocks.items,
      total: mocks.items.length,
      page: 1,
      page_size: 20,
    },
    isError: false,
    isLoading: false,
  }),
}));

vi.mock("@/hooks/use-url-query-sync", () => ({
  useUrlQuerySync: () => ({
    initializeFromUrl: (key: string) => ({ page: 1, kind: "all", module: "all", search: "" })[key as "page" | "kind" | "module" | "search"],
    syncToUrl: mocks.syncToUrl,
  }),
}));

import { WalletActivityList } from "./WalletActivityList";

describe("WalletActivityList", () => {
  beforeEach(() => {
    mocks.items = journalEntries;
  });

  it("charts credit and debit journals without changing their source records", () => {
    render(<WalletActivityList placeId="place-1" />);

    expect(screen.getByRole("heading", { name: "Wallet activity by day" })).toBeVisible();
    expect(screen.getByRole("img", { name: /Credits: NGN/ })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Debits: NGN/ })).toBeInTheDocument();
    expect(screen.getByText(/2 visible transactions on this page/)).toBeInTheDocument();
  });

  it("keeps the wallet chart region visible before any transactions post", () => {
    mocks.items = [];
    render(<WalletActivityList placeId="place-1" />);

    expect(screen.getByRole("heading", { name: "Wallet activity by day" })).toBeVisible();
    expect(screen.getByText(/Posted wallet transactions will appear here/)).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /Credits: NGN/ })).toBeNull();
  });
});
