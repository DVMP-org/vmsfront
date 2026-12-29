import { fireEvent, render, screen, within } from "@testing-library/react";
import { formatDateTime } from "@/lib/datetime";
import { beforeEach, describe, expect, it, vi } from "vitest";

const entries = [
  {
    id: "credit",
    reference: "WAL-001",
    kind: "funding",
    description: "Wallet top-up",
    amount: "5000.00",
    amount_minor: 500000,
    currency: "NGN",
    direction: "credit",
    created_at: "2026-12-08T10:00:00Z",
  },
  {
    id: "debit",
    reference: "WAL-002",
    kind: "settlement",
    description: "Charge payment",
    amount: "1200.00",
    amount_minor: 120000,
    currency: "NGN",
    direction: "debit",
    created_at: "2026-12-08T11:00:00Z",
  },
];
const mocks = vi.hoisted(() => ({
  syncToUrl: vi.fn(),
  useWalletActivity: vi.fn(),
  items: [] as Array<Record<string, unknown>>,
}));
vi.mock("./queries", () => ({ useWalletActivity: mocks.useWalletActivity }));
vi.mock("@/hooks/use-url-query-sync", () => ({
  useUrlQuerySync: () => ({
    initializeFromUrl: (key: string) =>
      ({ page: 1, kind: "all", search: "" })[key as "page" | "kind" | "search"],
    syncToUrl: mocks.syncToUrl,
  }),
}));
vi.mock("./WalletReceiptDrawer", () => ({
  WalletReceiptDrawer: ({ entry }: { entry: { reference: string } | null }) =>
    entry ? <div role="dialog">Receipt {entry.reference}</div> : null,
}));
import { WalletActivityList } from "./WalletActivityList";

describe("WalletActivityList", () => {
  beforeEach(() => {
    mocks.items = entries;
    mocks.useWalletActivity.mockImplementation(() => ({
      data: {
        items: mocks.items,
        total: mocks.items.length,
        page: 1,
        page_size: 6,
      },
      isError: false,
      isLoading: false,
    }));
  });

  it("renders the reference transaction table and opens a receipt", () => {
    render(<WalletActivityList placeId="place-1" />);
    const table = screen.getByRole("table", {
      name: "Posted wallet transactions",
    });
    expect(
      within(table).getByRole("columnheader", { name: "Date & Time" }),
    ).toBeInTheDocument();
    expect(
      within(table).getByRole("columnheader", { name: "Reference" }),
    ).toBeInTheDocument();
    expect(
      within(table).getByRole("columnheader", { name: "Category" }),
    ).toBeInTheDocument();
    expect(
      within(table).getByRole("columnheader", { name: "Description" }),
    ).toBeInTheDocument();
    expect(
      within(table).getByRole("columnheader", { name: "Amount" }),
    ).toBeInTheDocument();
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(
      within(table).getByText(formatDateTime(entries[0].created_at, "UTC")),
    ).toBeInTheDocument();
    fireEvent.click(within(table).getByRole("button", { name: "WAL-002" }));
    expect(screen.getByRole("dialog", { name: "" })).toHaveTextContent(
      "Receipt WAL-002",
    );
  });

  it("uses the category filter on the journal API and searches the current page", () => {
    render(<WalletActivityList placeId="place-1" />);
    expect(mocks.useWalletActivity).toHaveBeenCalledWith(
      "place-1",
      1,
      6,
      expect.objectContaining({ kind: undefined }),
    );
    fireEvent.change(
      screen.getByRole("combobox", { name: "Filter transaction category" }),
      { target: { value: "settlement" } },
    );
    expect(mocks.useWalletActivity).toHaveBeenLastCalledWith(
      "place-1",
      1,
      6,
      expect.objectContaining({ kind: "settlement" }),
    );
    fireEvent.change(
      screen.getByRole("textbox", { name: "Search transactions on this page" }),
      { target: { value: "WAL-002" } },
    );
    expect(
      within(
        screen.getByRole("table", { name: "Posted wallet transactions" }),
      ).getAllByRole("row"),
    ).toHaveLength(2);
  });

  it("shows the empty state when no journals have posted", () => {
    mocks.items = [];
    render(<WalletActivityList placeId="place-1" />);
    expect(screen.getByText("No transactions yet")).toBeInTheDocument();
  });

  it("shows transaction-shaped skeleton rows while the activity loads", () => {
    mocks.useWalletActivity.mockReturnValue({
      data: undefined,
      isError: false,
      isLoading: true,
    });
    render(<WalletActivityList placeId="place-1" />);
    const skeleton = screen.getByRole("status", {
      name: "Loading transactions",
    });
    expect(
      within(skeleton).getByText("Loading posted wallet transaction rows"),
    ).toBeInTheDocument();
  });
});
