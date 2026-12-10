import { fireEvent, render, screen } from "@testing-library/react";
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
            parties: { unexpected: true } as never,
          },
        },
        14,
      ),
    ).toEqual([
      expect.objectContaining({ places: 0, parties: 0, sessions: 2 }),
    ]);
  });

  it("names the same series for each domain", () => {
    expect(resourceCopy("residential")).toEqual(
      expect.objectContaining({ places: "Units & places", parties: "Residents" }),
    );
    expect(resourceCopy("commercial")).toEqual(
      expect.objectContaining({
        places: "Buildings & spaces",
        parties: "Tenants",
      }),
    );
    expect(resourceCopy("hospitality")).toEqual(
      expect.objectContaining({ places: "Rooms & places", parties: "Guests" }),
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
      screen.getByRole("button", { name: "Guests" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Stays" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByTestId("chart")).toBeInTheDocument();
  });

  it("keeps the panel short: no metric cells and no data table", () => {
    mount();

    expect(
      screen.queryByRole("table", { name: /daily resource activity/i }),
    ).toBeNull();
    expect(screen.queryByText("View exact data table")).toBeNull();
    expect(
      screen.getByText(/checkpoint decisions in the selected period/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Open analytics/ }),
    ).toHaveAttribute("href", "/admin/analytics");
  });

  it("toggles a lens and never plots nothing", () => {
    mount();

    const parties = screen.getByRole("button", { name: "People" });
    fireEvent.click(parties);
    expect(parties).toHaveAttribute("aria-pressed", "false");

    for (const name of ["Places", "Visits", "Access decisions"]) {
      fireEvent.click(screen.getByRole("button", { name }));
    }
    expect(
      screen.getByRole("button", { name: "Access decisions" }),
    ).toHaveAttribute("aria-pressed", "true");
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
