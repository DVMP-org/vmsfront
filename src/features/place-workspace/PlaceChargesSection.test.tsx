import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PlaceChargesSection } from "./PlaceChargesSection";

vi.mock("next/navigation", () => ({
  usePathname: () => "/workspace/unit/charges",
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const m = vi.hoisted(() => ({
  context: {} as any,
  chargeDefinitions: vi.fn(),
  chargeHistory: vi.fn(),
  chargeInstallmentPlan: vi.fn(),
  acknowledgeCharge: vi.fn(),
  pay: vi.fn(),
}));

vi.mock("./PlaceWorkspaceShell", () => ({
  usePlaceWorkspace: () => m.context,
}));

vi.mock("./api", () => ({
  placeWorkspaceApi: {
    chargeDefinitions: m.chargeDefinitions,
    chargeHistory: m.chargeHistory,
    chargeInstallmentPlan: m.chargeInstallmentPlan,
    acknowledgeCharge: m.acknowledgeCharge,
  },
}));

vi.mock("@/features/charges/my-charges/api", () => ({
  myChargesApi: { pay: m.pay },
}));

beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState({}, "", "/workspace/unit/charges");
  m.context = {
    place: { id: "unit", name: "APT 01", site_name: "Cadwell Close" },
    party: { id: "party", display_name: "Resident" },
  };
});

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
      <PlaceChargesSection />
    </QueryClientProvider>,
  );
}

describe("PlaceChargesSection", () => {
  it("lists charge definitions before opening the schedule ledger", async () => {
    m.chargeDefinitions.mockResolvedValue({
      items: [
        {
          definition_id: "definition",
          title: "Service charge",
          recurrence: "quarterly",
          is_recurring: true,
          is_flexible: false,
          amount: "100000.00",
          currency: "NGN",
          schedule_count: 4,
          open_count: 1,
          outstanding: "100000.00",
          paid: 0,
          next_due_date: "2026-11-20T00:00:00Z",
          last_due_date: "2027-08-20T00:00:00Z",
          can_pay: true,
          acknowledged_cadence: null,
          status: "outstanding",
        },
      ],
      total: 1,
    });
    m.chargeHistory.mockResolvedValue({
      items: [
        {
          id: "schedule",
          title: "Service charge",
          definition_id: "definition",
          due_date: "2026-11-20T00:00:00Z",
          amount: "100000.00",
          balance: "100000.00",
          currency: "NGN",
          status: "scheduled",
          can_pay: true,
          assignment_id: "assignment",
          recurrence: "quarterly",
          is_recurring: true,
          is_flexible: false,
          acknowledged_cadence: null,
        },
      ],
      total: 1,
      truncated: false,
    });

    mount();

    expect(await screen.findByText("Paid to date")).toBeVisible();
    expect((await screen.findAllByText("1 open / 4")).length).toBeGreaterThan(
      0,
    );
    expect(
      screen.getByPlaceholderText("Search charge definitions..."),
    ).toBeInTheDocument();

    const openCharge = await screen.findAllByRole("button", {
      name: "Open Service charge",
    });
    fireEvent.click(openCharge[0]);

    await waitFor(() =>
      expect(m.chargeHistory).toHaveBeenCalledWith("unit", "definition"),
    );
    expect(
      await screen.findByRole("button", { name: "All charges" }),
    ).toBeVisible();
    expect(await screen.findByText("Next due")).toBeVisible();
    expect(
      screen.getAllByRole("button", { name: /^Pay/ }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole("heading", { name: /Charge activity/ }),
    ).not.toBeInTheDocument();
  });

  it("shows next payment details and acknowledges a flexible frequency", async () => {
    m.acknowledgeCharge.mockResolvedValue({
      id: "ack",
      charge_assignment_id: "assignment",
      party_id: "party",
      cadence: "quarterly",
      baseline_cadence: "monthly",
      note: null,
      acknowledged_at: "2026-11-10T10:00:00Z",
    });
    m.chargeInstallmentPlan.mockResolvedValue({
      options: [
        {
          cadence: "monthly",
          installment_count: 1,
          installment_amount: "15000.00",
          last_installment_amount: "15000.00",
        },
        {
          cadence: "quarterly",
          installment_count: 1,
          installment_amount: "15000.00",
          last_installment_amount: "15000.00",
        },
      ],
      changeable: true,
      tenure_total: "15000.00",
      currency: "NGN",
    });
    m.chargeDefinitions.mockResolvedValue({
      items: [
        {
          definition_id: "definition",
          title: "Service charge",
          recurrence: "monthly",
          is_recurring: true,
          is_flexible: true,
          amount: "15000.00",
          currency: "NGN",
          schedule_count: 1,
          open_count: 1,
          outstanding: "15000.00",
          paid: 0,
          next_due_date: "2026-12-01T00:00:00Z",
          last_due_date: "2026-12-01T00:00:00Z",
          can_pay: true,
          acknowledged_cadence: null,
          status: "outstanding",
        },
      ],
      total: 1,
    });
    m.chargeHistory.mockResolvedValue({
      items: [
        {
          id: "schedule",
          title: "Service charge",
          due_date: "2026-12-01T00:00:00Z",
          amount: "15000.00",
          balance: "15000.00",
          currency: "NGN",
          status: "scheduled",
          can_pay: true,
          assignment_id: "assignment",
          recurrence: "monthly",
          is_recurring: true,
          is_flexible: true,
          acknowledged_cadence: null,
        },
      ],
      total: 1,
      truncated: false,
    });

    mount();
    const openCharge = await screen.findAllByRole("button", {
      name: "Open Service charge",
    });
    fireEvent.click(openCharge[0]);

    expect(await screen.findByText(/Next payment/)).toBeVisible();
    expect(await screen.findByText(/not acknowledged yet/i)).toBeVisible();
    expect(
      await screen.findByText(/frequency not acknowledged/i),
    ).toBeVisible();

    fireEvent.click(
      screen.getByRole("button", { name: "Acknowledge frequency" }),
    );
    const modal = await screen.findByRole("dialog", {
      name: "Acknowledge this fee",
    });
    fireEvent.change(within(modal).getByLabelText(/How often will you pay/), {
      target: { value: "quarterly" },
    });
    fireEvent.click(
      within(modal).getByRole("button", { name: /Acknowledge Quarterly/ }),
    );

    await waitFor(() =>
      expect(m.acknowledgeCharge).toHaveBeenCalledWith("unit", "assignment", {
        cadence: "quarterly",
        note: null,
      }),
    );
  });
});
