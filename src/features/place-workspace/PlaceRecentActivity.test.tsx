import { render, screen } from "@testing-library/react";
import { History } from "lucide-react";
import { describe, expect, it } from "vitest";
import {
  PlaceRecentActivity,
  type PlaceActivityEntry,
} from "./PlaceRecentActivity";

const entries: PlaceActivityEntry[] = [
  {
    id: "activity-1",
    icon: History,
    title: "Visitor · entry allowed",
    meta: "Main Gate · Host approved",
    when: "2026-12-12T10:00:00Z",
    href: "/workspace/place/movements/visitor-1",
  },
  {
    id: "activity-2",
    icon: History,
    title: "Charge due — Monthly rent",
    meta: "NGN 950,000 outstanding",
    when: "2026-12-11T10:00:00Z",
    href: "/workspace/place/charges?charge=rent-1",
  },
  {
    id: "activity-3",
    icon: History,
    title: "Invitation for Alex Guest",
    meta: "Invitation · Active",
    when: "2026-12-10T10:00:00Z",
    href: "/workspace/place/invitations?invitation=invite-1",
  },
  {
    id: "activity-4",
    icon: History,
    title: "Maintenance request — Pump noise",
    meta: "Request · Open",
    when: "2026-12-09T10:00:00Z",
    href: "/workspace/place/maintenance?maintenance_id=request-1",
  },
];

function renderActivity(
  overrides: Partial<React.ComponentProps<typeof PlaceRecentActivity>> = {},
) {
  return render(
    <PlaceRecentActivity
      entries={entries}
      isLoading={false}
      hasActivity
      activityHref="/workspace/place/movements"
      hasFailedSources={false}
      siteTimezone="Africa/Lagos"
      {...overrides}
    />,
  );
}

describe("PlaceRecentActivity", () => {
  it("shows the latest three rows and links to their exact records", () => {
    renderActivity();

    expect(
      screen.getByRole("heading", { name: "Recent activity" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "View all" })).toHaveAttribute(
      "href",
      "/workspace/place/movements",
    );
    expect(
      screen.getByRole("link", { name: "Visitor · entry allowed" }),
    ).toHaveAttribute("href", "/workspace/place/movements/visitor-1");
    const visitorTitle = screen.getByRole("link", {
      name: "Visitor · entry allowed",
    });
    expect(visitorTitle).toHaveClass("break-words", "sm:truncate");
    expect(visitorTitle).not.toHaveClass("truncate");
    expect(
      screen.getByRole("link", { name: "Charge due — Monthly rent" }),
    ).toHaveAttribute("href", "/workspace/place/charges?charge=rent-1");
    expect(screen.getByText("Dec 12, 2026").closest("time")).toHaveAttribute(
      "dateTime",
      "2026-12-12T10:00:00Z",
    );
    expect(
      screen.getByRole("link", { name: "Invitation for Alex Guest" }),
    ).toBeVisible();
    expect(
      screen.queryByText("Maintenance request — Pump noise"),
    ).not.toBeInTheDocument();
  });

  it("shows loading, empty and unavailable states without an irrelevant view-all link", () => {
    const { rerender } = renderActivity({
      isLoading: true,
      hasActivity: false,
    });
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(
      screen.queryByRole("link", { name: "View all" }),
    ).not.toBeInTheDocument();

    rerender(
      <PlaceRecentActivity
        entries={[]}
        isLoading={false}
        hasActivity={false}
        activityHref="/workspace/place/movements"
        hasFailedSources={false}
        siteTimezone="Africa/Lagos"
      />,
    );
    expect(screen.getByText("No activity recorded yet.")).toBeVisible();

    rerender(
      <PlaceRecentActivity
        entries={[]}
        isLoading={false}
        hasActivity={false}
        activityHref="/workspace/place/movements"
        hasFailedSources
        siteTimezone="Africa/Lagos"
      />,
    );
    expect(
      screen.getByText(
        "Activity could not be confirmed. Retry the affected sections above.",
      ),
    ).toBeVisible();
  });
});
