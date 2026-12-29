import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import TransactionDetailPage from "./page";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  router: { push: vi.fn() },
}));

vi.mock("@/hooks/use-admin-transactions", () => ({
  useAdminTransaction: mocks.transaction,
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ transactionId: "transaction-usd" }),
  useRouter: () => mocks.router,
}));

beforeEach(() => {
  mocks.transaction.mockReturnValue({
    data: {
      id: "transaction-usd",
      reference: "TRX-USD-001",
      amount: 25000,
      currency: "USD",
      type: "charge",
      status: "success",
      processor: "paystack",
      description: "Synthetic USD payment",
      created_at: "2026-11-08T10:00:00Z",
      paid_at: "2026-11-08T10:01:00Z",
      payload: null,
      metadata: null,
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  });
});

describe("transaction detail", () => {
  it("formats the amount in the transaction currency", () => {
    render(<TransactionDetailPage />);

    expect(
      screen.getByRole("heading", { name: /TRX-USD-001/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("$25,000")).toBeInTheDocument();
    expect(screen.getByText("USD")).toBeInTheDocument();
  });
});
