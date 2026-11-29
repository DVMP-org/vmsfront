import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PaymentGateway } from "@/types";
import { PaymentGatewaysSection } from "./PaymentGatewaysSection";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  update: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/services/admin-service", () => ({
  adminService: {
    getPaymentGateways: mocks.get,
    updatePaymentGateway: mocks.update,
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}));

const gateway: PaymentGateway = {
  name: "Paystack",
  description: "Card and transfer payments.",
  api_key: "pk_test",
  secret_key: "sk_test",
  secret_hash: null,
  contract_code: null,
  client_id: null,
  client_secret: null,
  public_key: null,
  base_url: "https://api.paystack.example",
  redirect_url: "https://vmsfront.example/payment/return",
  sandbox_mode: true,
  active: true,
};

function mount() {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
          },
        })
      }
    >
      <PaymentGatewaysSection />
    </QueryClientProvider>,
  );
}

describe("PaymentGatewaysSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.get.mockResolvedValue({ data: [gateway] });
    mocks.update.mockResolvedValue({ data: gateway });
  });

  it("exposes gateway actions and callback settings in the editor", async () => {
    mount();

    const editButtons = await screen.findAllByRole("button", {
      name: "Edit Paystack payment gateway",
    });
    fireEvent.click(editButtons[0]);

    expect(
      await screen.findByRole("dialog", { name: "Edit payment gateway" }),
    ).toBeVisible();
    expect(screen.getByLabelText("Redirect URL")).toHaveValue(
      "https://vmsfront.example/payment/return",
    );
    expect(screen.getByRole("button", { name: "Save gateway settings" })).toBeVisible();
  });

  it("keeps a failed save visible and lets the operator retry", async () => {
    mocks.update.mockRejectedValueOnce(new Error("Gateway rejected the settings."));
    mount();

    fireEvent.click(
      (await screen.findAllByRole("button", {
        name: "Edit Paystack payment gateway",
      }))[0],
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Save gateway settings" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Gateway rejected the settings.",
    );
    expect(
      screen.getByRole("dialog", { name: "Edit payment gateway" }),
    ).toBeVisible();

    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "Updated provider description" },
    });
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save gateway settings" }));

    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Edit payment gateway" }),
      ).toBeNull(),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Payment gateway updated successfully",
    );
  });
});
