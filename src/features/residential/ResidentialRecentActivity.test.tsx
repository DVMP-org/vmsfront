import { render, screen } from "@testing-library/react";
import { Wrench } from "lucide-react";
import { describe, expect, it } from "vitest";
import {
  ResidentialRecentActivity,
  type ResidentialActivityEntry,
} from "./ResidentialRecentActivity";

const entries: ResidentialActivityEntry[] = [
  {
    id: "maintenance-request-1",
    icon: Wrench,
    title: "Maintenance request updated",
    detail: "Leaking kitchen sink · Flat 2B · In progress",
    occurredAt: "2026-12-15T10:00:00Z",
    tone: "info",
  },
];

describe("ResidentialRecentActivity", () => {
  it("renders recent operations and permission-aware links", () => {
    render(
      <ResidentialRecentActivity
        entries={entries}
        timeZone="Africa/Lagos"
        announcementsError={null}
        canManageVisitors={false}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Recent activity" }),
    ).toBeVisible();
    expect(screen.getByText("Maintenance request updated")).toBeVisible();
    expect(
      screen.getByText("Leaking kitchen sink · Flat 2B · In progress"),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Maintenance" })).toHaveAttribute(
      "href",
      "/admin/residential/maintenance",
    );
    expect(
      screen.queryByRole("link", { name: "Visitor access" }),
    ).not.toBeInTheDocument();
  });

  it("explains the empty state when announcements are unavailable", () => {
    render(
      <ResidentialRecentActivity
        entries={[]}
        announcementsError="The announcements service is offline"
        canManageVisitors
      />,
    );

    expect(
      screen.getByText(
        "No recent activity is available while announcements are offline.",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Visitor access" }),
    ).toHaveAttribute("href", "/admin/invitations");
  });
});
