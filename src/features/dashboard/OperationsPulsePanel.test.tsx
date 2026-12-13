import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AnalyticsSummary } from "@/types";
import { OperationsPulsePanel } from "./OperationsPulsePanel";
import { buildResourceSeries, resourceCopy } from "./domain-resources";

vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="chart">{children}</div>
  ),
  ComposedChart: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  Area: () => null,
  Bar: () => null,
  Line: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
}));

const baseAnalytics: AnalyticsSummary = {
  total_places: 1,
  total_parties: 2,
  total_relationships: 1,
  total_active_relationships: 1,
  total_visit_authorizations: 1,
  total_visit_guests: 1,
  total_visit_sessions: 1,
  total_checkpoint_events: 3,
  total_checkpoint_events_allowed: 2,
  total_checkpoint_events_denied: 1,
  total_active_presences: 0,
  total_admins: 1,
  total_roles: 1,
  time_series: {
    places: [{ date: "2026-11-01T00:00:00", count: 1 }],
    parties: [{ date: "2026-11-01T00:00:00", count: 3 }],
    relationships: [],
    visit_authorizations: [{ date: "2026-11-01T00:00:00", count: 4 }],
    visit_guests: [{ date: "2026-11-01T00:00:00", count: 5 }],
    visit_sessions: [{ date: "2026-11-01T00:00:00", count: 2 }],
    checkpoint_events: [{ date: "2026-11-01T00:00:00", count: 3 }],
    allowed_passages: [{ date: "2026-11-01T00:00:00", count: 2 }],
    denied_passages: [{ date: "2026-11-01T00:00:00", count: 1 }],
  },
};

function mount(overrides: Partial<Parameters<typeof OperationsPulsePanel>[0]> = {}) {
  return render(
    <OperationsPulsePanel
      analytics={baseAnalytics}
      range={14}
      useCase="mixed_use"
      isLoading={false}
      isError={false}
      isFetching={false}
      onRetry={vi.fn()}
      {...overrides}
    />,
  );
}

describe("domain resources", () => {
  it("merges the resource series into one daily row per date", () => {
    expect(buildResourceSeries(baseAnalytics, 14)).toEqual([
      expect.objectContaining({
        date: "2026-11-01",
        places: 1,
        parties: 3,
        relationships: 0,
        invitations: 4,
        visitors: 5,
        sessions: 2,
        allowed: 2,
        denied: 1,
        decisions: 3,
      }),
    ]);
  });

  it("tolerates missing or malformed series", () => {
    expect(buildResourceSeries({ ...baseAnalytics, time_series: null }, 14)).toEqual(
      [],
    );
    expect(
      buildResourceSeries(
        {
          ...baseAnalytics,
          time_series: {
            ...baseAnalytics.time_series!,
            places: null as never,
            visit_guests: { unexpected: true } as never,
          },
        },
        14,
      ),
    ).toEqual([
      expect.objectContaining({ places: 0, visitors: 0, sessions: 2 }),
    ]);
  });

  it("names the same series for each domain", () => {
    expect(resourceCopy("residential")).toEqual(
      expect.objectContaining({ places: "Units & places", parties: "People in directory", relationships: "Occupancies" }),
    );
    expect(resourceCopy("commercial")).toEqual(
      expect.objectContaining({
        places: "Buildings & spaces",
        parties: "People in directory",
        relationships: "Tenancies & roles",
      }),
    );
    expect(resourceCopy("hospitality")).toEqual(
      expect.objectContaining({ places: "Rooms & places", visitors: "Invited visitors", parties: "People in directory" }),
    );
    expect(resourceCopy("Mixed use").places).toBe("Places");
  });

  it("summarises the period and the access split", () => {
    const series = buildResourceSeries(baseAnalytics, 14);
    expect(series[0]).toEqual(
      expect.objectContaining({ allowed: 2, denied: 1, decisions: 3 }),
    );
  });
});

describe("OperationsPulsePanel", () => {
  it("uses the domain's vocabulary for its legend", () => {
    mount({ useCase: "hospitality" });

    expect(
      screen.getByRole("button", { name: "Rooms & places" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Invited visitors" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "People in directory" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Invitations" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Visit sessions" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByTestId("chart")).toBeInTheDocument();
  });

  it("shows exact daily values in a collapsible data table", () => {
    mount();

    expect(
      screen.queryByRole("table", { name: /daily resource activity/i }),
    ).toBeNull();
    const disclosure = screen.getByRole("button", { name: "View data" });
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(disclosure);

    const table = screen.getByRole("table", { name: "Daily resource activity" });
    expect(disclosure).toHaveAttribute("aria-expanded", "true");
    expect(within(table).getByRole("columnheader", { name: "Places" })).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: "People in directory" })).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: "Place relationships" })).toBeInTheDocument();
    const dataCells = within(table).getAllByRole("row")[1].querySelectorAll("td");
    expect(Array.from(dataCells, (cell) => cell.textContent)).toEqual([
      "1",
      "3",
      "0",
      "4",
      "5",
      "2",
      "3",
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Hide data" }));
    expect(screen.queryByRole("table", { name: "Daily resource activity" })).toBeNull();
    expect(
      screen.getByText(/checkpoint decisions in the selected period/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Open analytics/ }),
    ).toHaveAttribute("href", "/admin/analytics");
  });

  it("toggles a lens and never plots nothing", () => {
    mount();

    fireEvent.click(screen.getByRole("button", { name: "View data" }));
    const table = screen.getByRole("table", { name: "Daily resource activity" });

    const invitations = screen.getByRole("button", { name: "Invitations" });
    fireEvent.click(invitations);
    expect(invitations).toHaveAttribute("aria-pressed", "false");
    expect(within(table).queryByRole("columnheader", { name: "Invitations" })).toBeNull();

    for (const name of ["Places", "Visit sessions", "Place relationships", "Invited visitors"]) {
      fireEvent.click(screen.getByRole("button", { name }));
    }
    fireEvent.click(screen.getByRole("button", { name: "Checkpoint decisions" }));
    expect(
      screen.getByRole("button", { name: "Checkpoint decisions" }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "People in directory" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("shows an empty state when the period has no activity", () => {
    mount({ analytics: { ...baseAnalytics, time_series: null } });

    expect(
      screen.getByText("No operational activity in this period"),
    ).toBeInTheDocument();
  });

  it("isolates a failed overview behind a retry", () => {
    const onRetry = vi.fn();
    mount({ analytics: undefined, isError: true, onRetry });

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
