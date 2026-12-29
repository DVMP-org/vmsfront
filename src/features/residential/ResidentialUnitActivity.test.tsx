import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  ResidentialUnitActivity,
  type ResidentialUnitActivityRow,
} from "./ResidentialUnitActivity";

const rows: ResidentialUnitActivityRow[] = [
  {
    id: "unit-2b",
    name: "Flat 2B",
    building: "Harbour Court",
    residents: "Maya Okafor",
    occupancyStatus: "occupied",
    balance: "NGN 18,000",
    openRequests: 2,
    updatedAt: "2026-12-15T10:00:00Z",
  },
];

describe("ResidentialUnitActivity", () => {
  it("shows the unit register summary and the scoped unit action", () => {
    render(
      <ResidentialUnitActivity
        rows={rows}
        loading={false}
        timeZone="Africa/Lagos"
        maintenanceError={null}
        onRetry={() => undefined}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Unit activity" }),
    ).toBeVisible();
    expect(
      screen.getByRole("table", { name: "Residential unit activity" }),
    ).toBeVisible();
    const table = screen.getByRole("table", {
      name: "Residential unit activity",
    });
    expect(within(table).getByText("Flat 2B")).toBeVisible();
    expect(within(table).getByText("Maya Okafor")).toBeVisible();
    expect(screen.getByText("Showing 1 of 1 units.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Open Flat 2B" })).toHaveAttribute(
      "href",
      "/admin/residential/units?unit=unit-2b",
    );
  });

  it("keeps maintenance failures recoverable", () => {
    const onRetry = vi.fn();
    render(
      <ResidentialUnitActivity
        rows={rows}
        loading={false}
        maintenanceError="Service temporarily unavailable"
        onRetry={onRetry}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry maintenance" }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Request counts unavailable: Service temporarily unavailable",
    );
  });
});
