import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { OrganizationActivation } from "../api";
import { OrganizationActivationPanel } from "./OrganizationActivationPanel";

function activation(
  overrides: Partial<OrganizationActivation> = {},
): OrganizationActivation {
  return {
    organization_id: "org-1",
    organization_slug: "harbour",
    completed: 2,
    total: 3,
    next_step: "place",
    milestones: [
      {
        key: "site",
        complete: true,
        count: 2,
        first_at: "2026-11-01T12:00:00Z",
      },
      { key: "place", complete: false, count: 0, first_at: null },
      { key: "manager", complete: true, count: 1, first_at: null },
    ],
    ...overrides,
  };
}

describe("OrganizationActivationPanel", () => {
  it("shows measured progress and the next step's own destination", () => {
    render(<OrganizationActivationPanel activation={activation()} />);

    expect(screen.getByText("2 of 3 steps complete")).toBeInTheDocument();
    expect(
      screen.getByRole("progressbar", { name: "Activation progress" }),
    ).toHaveAttribute("aria-valuenow", "2");

    expect(screen.getByText("Next step")).toBeInTheDocument();
    // Once in the callout, once in the checklist.
    expect(screen.getAllByText("Add a Place")).toHaveLength(2);
    expect(screen.getByRole("link", { name: /Open Sites/ })).toHaveAttribute(
      "href",
      "/organization/sites",
    );

    expect(screen.getByText(/2 Sites/)).toBeInTheDocument();
    expect(screen.getByText(/first reached .*2026/)).toBeInTheDocument();
    expect(screen.getByText("Not reached yet")).toBeInTheDocument();
  });

  it("stops encouraging a step once every milestone is complete", () => {
    render(
      <OrganizationActivationPanel
        activation={activation({
          completed: 3,
          next_step: null,
          milestones: [
            { key: "site", complete: true, count: 2, first_at: null },
            { key: "place", complete: true, count: 4, first_at: null },
            { key: "manager", complete: true, count: 1, first_at: null },
          ],
        })}
      />,
    );

    expect(screen.getByText("Every step is complete")).toBeInTheDocument();
    expect(screen.queryByText("Next step")).toBeNull();
    expect(screen.getAllByText("Done")).toHaveLength(3);
  });

  it("explains a failed read without hiding the rest of the overview", () => {
    const onRetry = vi.fn();
    render(
      <OrganizationActivationPanel
        error={new Error("Activation service is down")}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByText("Activation is unavailable")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("announces loading instead of rendering an empty panel", () => {
    render(<OrganizationActivationPanel isLoading />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading activation");
  });
});
