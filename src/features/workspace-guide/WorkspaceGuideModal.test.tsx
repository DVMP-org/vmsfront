import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { WorkspaceGuideModal } from "./WorkspaceGuideModal";
import type { WorkspaceGuide } from "./model";

function guideFixture(overrides: Partial<WorkspaceGuide> = {}): WorkspaceGuide {
  return {
    workspace: { kind: "site", id: "site-1", label: "Hillcrest Site" },
    domain: "residential",
    capabilities: [
      {
        key: "properties",
        label: "Property management",
        description: "Properties, buildings, floors and units or spaces.",
        href: "/admin/residential/units",
        group: "Overview",
      },
      {
        key: "billing",
        label: "Billing",
        description: "Charges, invoices, payments and balances.",
        href: "/admin/charges",
        group: "Finance",
      },
      {
        key: "documents",
        label: "Documents",
        description: "Agreements, receipts and operating records.",
        href: null,
        group: "More",
      },
    ],
    availableCapabilities: [
      {
        key: "leases",
        label: "Leases",
        description: "Agreement dates, rent, expiry and renewal state.",
        href: null,
        group: "More",
      },
    ],
    steps: [
      {
        key: "place",
        label: "Add your first Place",
        description: "Places are the buildings, units and rooms.",
        complete: true,
        count: 1,
        firstAt: "2027-01-01T09:00:00Z",
        action: { label: "Residencies", href: "/admin/residential/units" },
      },
      {
        key: "person",
        label: "Connect your first person",
        description: "Add a resident and link them to a Place.",
        complete: false,
        count: 0,
        firstAt: null,
        action: {
          label: "Residents & households",
          href: "/admin/residential/occupancies",
        },
      },
    ],
    completed: 1,
    total: 2,
    nextStep: "person",
    ...overrides,
  };
}

function mount({
  guide = guideFixture(),
  initialStep,
  onDismiss = vi.fn(),
  onComplete = vi.fn(),
  onOpenDestination = vi.fn(),
}: {
  guide?: WorkspaceGuide;
  initialStep?: number;
  onDismiss?: (lastStep: number) => void;
  onComplete?: () => void;
  onOpenDestination?: (href: string, options?: { create?: boolean }) => void;
} = {}) {
  render(
    <WorkspaceGuideModal
      guide={guide}
      initialStep={initialStep}
      siteId="site-1"
      onDismiss={onDismiss}
      onComplete={onComplete}
      onOpenDestination={onOpenDestination}
    />,
  );
  return { onDismiss, onComplete, onOpenDestination };
}

describe("WorkspaceGuideModal", () => {
  it("opens on the setup checklist with the next step highlighted", () => {
    mount();

    expect(
      screen.getByRole("heading", { name: "Set up Hillcrest Site" }),
    ).toBeVisible();
    expect(
      screen.getByText("Two quick steps, then you can run day-to-day operations."),
    ).toBeVisible();
    expect(screen.getByText("Step 1 of 3")).toBeVisible();

    const place = screen.getByText("Add your first Place").closest("li")!;
    expect(within(place).getByText("Done")).toBeInTheDocument();
    expect(place).not.toHaveAttribute("aria-current");

    const person = screen
      .getByText("Connect your first person")
      .closest("li")!;
    expect(person).toHaveAttribute("aria-current", "step");
    expect(
      within(person).getByRole("link", { name: /Residents & households/ }),
    ).toHaveAttribute(
      "href",
      "/admin/residential/occupancies?site_id=site-1",
    );
    expect(screen.getByRole("button", { name: "Skip setup" })).toBeVisible();
  });

  it("shows the domain summary and module-gated operations below the checklist", () => {
    mount({
      guide: guideFixture({
        playbookSummary: "Set up your residences first.",
        operations: [
          {
            key: "communication",
            label: "Publish resident announcements",
            description: "Send notices to households.",
            href: "/admin/residential/announcements",
          },
        ],
      }),
    });

    expect(screen.getByText("Set up your residences first.")).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Then run day-to-day operations" }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: /Publish resident announcements/ }),
    ).toHaveAttribute(
      "href",
      "/admin/residential/announcements?site_id=site-1",
    );
  });

  it("opens a day-to-day operation at its create flow", () => {
    const { onDismiss, onOpenDestination } = mount({
      guide: guideFixture({
        operations: [
          {
            key: "leases",
            label: "Draft leases and occupancy agreements",
            description: "Record agreement terms and rent schedules.",
            href: "/admin/residential/leases",
          },
        ],
      }),
    });

    fireEvent.click(
      screen.getByRole("link", {
        name: /Draft leases and occupancy agreements/,
      }),
    );

    expect(onDismiss).toHaveBeenLastCalledWith(0);
    expect(onOpenDestination).toHaveBeenCalledWith(
      "/admin/residential/leases?site_id=site-1",
      { create: true },
    );
  });

  it("moves to the capabilities step with Site-scoped links and off modules", () => {
    mount();

    fireEvent.click(
      screen.getByRole("button", {
        name: "See what this workspace can do",
      }),
    );

    expect(screen.getByText("Step 2 of 3")).toBeVisible();
    expect(
      screen.getByRole("heading", {
        name: "What you can do in Hillcrest Site",
      }),
    ).toBeVisible();
    expect(
      screen.getByText("Enabled for this Residential workspace."),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: /Property management/ }),
    ).toHaveAttribute("href", "/admin/residential/units?site_id=site-1");
    expect(screen.queryByRole("link", { name: /Documents/ })).toBeNull();
    expect(screen.getByText("Documents")).toBeVisible();
    expect(
      screen.getByText("Available for Residential but turned off: Leases."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Skip guide" })).toBeVisible();
  });

  it("summarizes the workspace and completes on the final step", () => {
    const { onComplete } = mount();

    fireEvent.click(
      screen.getByRole("button", {
        name: "See what this workspace can do",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText("Step 3 of 3")).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "You're set for now" }),
    ).toBeVisible();
    expect(
      screen.getByText(
        "1 of 2 setup steps complete for Hillcrest Site.",
      ),
    ).toBeVisible();
    expect(
      screen.getByText(/Reopen this guide from/),
    ).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("celebrates when every setup step is already complete", () => {
    mount({
      guide: guideFixture({
        steps: guideFixture().steps.map((step) => ({ ...step, complete: true })),
        completed: 2,
        nextStep: null,
      }),
      initialStep: 2,
    });

    expect(
      screen.getByRole("heading", { name: "You're all set" }),
    ).toBeVisible();
    expect(
      screen.getByText("Every setup step for Hillcrest Site is complete."),
    ).toBeVisible();
    expect(screen.getByText("Nothing is left on the setup list.")).toBeVisible();
  });

  it("reports the current step when skipped or closed", () => {
    const { onDismiss } = mount();

    fireEvent.click(screen.getByRole("button", { name: "Skip setup" }));
    expect(onDismiss).toHaveBeenLastCalledWith(0);

    fireEvent.click(
      screen.getByRole("button", { name: "See what this workspace can do" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Skip guide" }));
    expect(onDismiss).toHaveBeenLastCalledWith(1);

    fireEvent.click(screen.getByRole("button", { name: "Close guide" }));
    expect(onDismiss).toHaveBeenLastCalledWith(1);
  });

  it("resumes at a saved step and dismisses on destination navigation", () => {
    const { onDismiss, onOpenDestination } = mount({ initialStep: 1 });

    expect(screen.getByText("Step 2 of 3")).toBeVisible();
    fireEvent.click(screen.getByRole("link", { name: /Property management/ }));
    expect(onDismiss).toHaveBeenLastCalledWith(1);
    expect(onOpenDestination).toHaveBeenCalledWith(
      "/admin/residential/units?site_id=site-1",
    );
  });

  it("dismisses when a setup destination opens", () => {
    const { onDismiss, onOpenDestination } = mount();

    fireEvent.click(
      screen.getByRole("link", { name: /Residents & households/ }),
    );
    expect(onDismiss).toHaveBeenLastCalledWith(0);
    expect(onOpenDestination).toHaveBeenCalledWith(
      "/admin/residential/occupancies?site_id=site-1",
      { create: true },
    );
  });

  it("opens the next setup item's create flow from Next", () => {
    const { onDismiss, onOpenDestination } = mount();

    const next = screen.getByRole("link", { name: /Next/ });
    expect(next).toHaveAttribute(
      "href",
      "/admin/residential/occupancies?site_id=site-1",
    );
    fireEvent.click(next);

    expect(onDismiss).toHaveBeenLastCalledWith(0);
    expect(onOpenDestination).toHaveBeenCalledWith(
      "/admin/residential/occupancies?site_id=site-1",
      { create: true },
    );
  });

  it("returns to the setup step with Back", () => {
    mount();

    fireEvent.click(
      screen.getByRole("button", { name: "See what this workspace can do" }),
    );
    expect(screen.getByText("Step 2 of 3")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByText("Step 1 of 3")).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Set up Hillcrest Site" }),
    ).toBeVisible();
  });
});
