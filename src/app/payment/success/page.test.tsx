import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { formatMoney } from "@/lib/currency";
import PaymentSuccessPage from "./page";

const searchParams = new URLSearchParams("reference=PAY-USD-001");

const mocks = vi.hoisted(() => ({
  transaction: null as null | {
    id: string;
    reference: string;
    amount: number;
    type: string;
    status: "success";
    paid_at: string | null;
    processor: string | null;
    description: string | null;
    currency: string;
    payload: Record<string, unknown> | null;
    metadata: Record<string, unknown> | null;
    created_at: string;
    updated_at: string;
  },
  invalidateQueries: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => searchParams,
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}));

vi.mock("@/hooks/use-resident", () => ({
  useTransaction: () => ({
    data: mocks.transaction,
    isLoading: false,
    error: null,
  }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

describe("PaymentSuccessPage", () => {
  beforeEach(() => {
    mocks.invalidateQueries.mockReset();
    mocks.transaction = {
      id: "transaction-usd",
      reference: "PAY-USD-001",
      amount: 125,
      type: "top_up",
      status: "success",
      paid_at: "2026-12-08T10:00:00Z",
      processor: "paystack",
      description: "Wallet top-up",
      currency: "USD",
      payload: null,
      metadata: null,
      created_at: "2026-12-08T10:00:00Z",
      updated_at: "2026-12-08T10:00:00Z",
    };
  });

  it("formats the paid amount in the transaction currency and names the copy control", () => {
    render(<PaymentSuccessPage />);

    expect(screen.getByText(formatMoney(125, "USD"))).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Copy reference" }),
    ).toBeInTheDocument();
  });
});
