import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { WorkspaceRelationship } from "@/types";
import { PendingHouseholdsPanel } from "./PendingHouseholdsPanel";

function relationship(index: number): WorkspaceRelationship {
  return {
    id: `relationship-${index}`,
    organization_id: "org-1",
    role: "resident",
    status: "pending",
    effective_from: null,
    effective_to: null,
    created_at: new Date(Date.now() - index * 86_400_000).toISOString(),
    updated_at: new Date(Date.now() - index * 86_400_000).toISOString(),
    party: {
      id: `party-${index}`,
      display_name: `Resident ${index}`,
      email: null,
      is_active: true,
    },
    place: {
      id: `unit-${index}`,
      name: `Flat ${index}`,
      kind: "unit",
      site_id: "site-1",
      site_name: "Harbour Site",
    },
  };
}

describe("PendingHouseholdsPanel", () => {
  it("caps the queue and states how many pending households are loaded", () => {
    const relationships = Array.from({ length: 6 }, (_, index) =>
      relationship(index + 1),
    );

    render(
      <PendingHouseholdsPanel
        relationships={relationships}
        isLoading={false}
        error={null}
        isComplete
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    expect(
      screen.getByText("Showing 5 of 6 pending households."),
    ).toBeVisible();
    expect(screen.getByText(/Flat 1 · Waiting/)).toBeVisible();
  });

  it("labels incomplete page counts and keeps the full register link", () => {
    render(
      <PendingHouseholdsPanel
        relationships={[relationship(1), relationship(2)]}
        isLoading={false}
        error={null}
        isComplete={false}
        onRetry={vi.fn()}
      />,
    );

    expect(
      screen.getByText(
        "Showing 2 of 2 pending households from the loaded page. Open Residents & households to review the full register.",
      ),
    ).toBeVisible();
  });
});
