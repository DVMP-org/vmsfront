import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PaymentGatewaysSection } from "./PaymentGatewaysSection";

vi.mock("@/services/admin-service", () => ({
  adminService: {
    getPaymentGateways: vi.fn().mockResolvedValue({
      data: [
        {
          name: "Stripe",
          description: "Card gateway",
          sandbox_mode: false,
          active: true,
        },
      ],
    }),
    updatePaymentGateway: vi.fn(),
  },
}));

describe("PaymentGatewaysSection", () => {
  it("names the icon-only gateway edit action", async () => {
    render(
      <QueryClientProvider
        client={
          new QueryClient({
            defaultOptions: { queries: { retry: false } },
          })
        }
      >
        <PaymentGatewaysSection />
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole("button", { name: "Edit Stripe" }),
    ).toBeVisible();
  });
});
