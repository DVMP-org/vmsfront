import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Assignment } from "@/features/charges/api";
import type { MaintenanceRequest } from "@/features/maintenance/api";
import type { LeaseAttention } from "../lib";
import { LeaseExpiryPanel, OccupancyPanel } from "./CommercialLeasePanels";
import {
  ContractorAccessPanel,
  MaintenancePanel,
  OutstandingChargesPanel,
} from "./CommercialOperationsPanels";

describe("commercial overview panels", () => {
  it("shows completed and partial occupancy without overstating loaded data", () => {
    const props = {
      rows: [
        { label: "Harbour Tower", occupied: 1, total: 2, standalone: false },
      ],
      isPending: false,
      isError: false,
      onRetry: vi.fn(),
    };

    const { rerender } = render(<OccupancyPanel {...props} complete />);

    expect(screen.getByText("1/2 · 50%")).toBeVisible();
    expect(screen.getByRole("link", { name: "Inventory" })).toHaveAttribute(
      "href",
      "/admin/commercial/inventory",
    );

    rerender(<OccupancyPanel {...props} complete={false} />);
    expect(screen.getByText("≥1/2")).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("lower bounds");
  });

  it("shows the lease expiry buckets and the Parties destination", () => {
    const leases: LeaseAttention[] = [
      {
        id: "expired",
        tenant: "Ada Tenant",
        space: "Suite 1",
        role: "tenant",
        ends_at: "2026-12-01T00:00:00Z",
        days: -15,
        state: "expired",
      },
      {
        id: "soon",
        tenant: "Mina Tenant",
        space: "Suite 2",
        role: "tenant",
        ends_at: "2026-12-30T00:00:00Z",
        days: 13,
        state: "expiring",
      },
    ];

    render(
      <LeaseExpiryPanel
        leases={leases}
        complete
        isPending={false}
        isError={false}
        errorMessage=""
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByText("Expired")).toBeVisible();
    expect(screen.getByText("≤ 30 days")).toBeVisible();
    expect(screen.getByRole("link", { name: "Parties" })).toHaveAttribute(
      "href",
      "/admin/commercial/tenants",
    );
  });

  it("links an outstanding charge to its assignment detail", () => {
    const assignment = {
      id: "assignment-rent",
      charge_definition: { name: "Rent", currency: "NGN" },
      target_place: { id: "suite-4b", name: "Suite 4B" },
      current_responsibility: {
        responsible_party: { display_name: "Ada Tenant" },
      },
      outstanding_amount: "125000",
    } as Assignment;

    render(
      <OutstandingChargesPanel
        assignments={[assignment]}
        isPending={false}
        isError={false}
        errorMessage=""
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByRole("link", { name: "Rent" })).toHaveAttribute(
      "href",
      "/admin/charges/assignments/assignment-rent",
    );
    expect(
      screen.getByText(/Suite 4B · Responsible: Ada Tenant/),
    ).toBeVisible();
    expect(
      screen.getByText("Showing 1 of 1 outstanding assignments."),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Collections" })).toHaveAttribute(
      "href",
      "/admin/commercial/finance",
    );
  });

  it("shows open work orders with their status and maintenance destination", () => {
    const request = {
      id: "request-lift",
      title: "Inspect lift",
      status: "in_progress",
      priority: "high",
      due_at: null,
      place: { id: "suite-4b", name: "Suite 4B" },
    } as MaintenanceRequest;

    render(
      <MaintenancePanel
        requests={[request]}
        complete
        isPending={false}
        isError={false}
        errorMessage=""
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByText("Inspect lift")).toBeVisible();
    expect(screen.getByText(/Suite 4B · High/)).toBeVisible();
    expect(screen.getByText("Owner: Unassigned")).toBeVisible();
    expect(
      screen.getByText("Showing 1 of 1 open work orders."),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Work orders" })).toHaveAttribute(
      "href",
      "/admin/commercial/maintenance",
    );
  });

  it("summarizes contractor access and permit attention", () => {
    render(
      <ContractorAccessPanel
        activeCount={4}
        attentionCount={2}
        permitCount={3}
        complete
        hasContractors
        isPending={false}
        isError={false}
        errorMessage=""
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByText("Active registrations")).toBeVisible();
    expect(screen.getByText("Access or permit attention")).toBeVisible();
    expect(screen.getByText("Under permit")).toBeVisible();
    expect(screen.getByRole("link", { name: "Contractors" })).toHaveAttribute(
      "href",
      "/admin/contractors",
    );
  });
});
