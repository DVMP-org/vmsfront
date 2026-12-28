import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AnalyticsWorkspace } from "./AnalyticsWorkspace";

const mocks = vi.hoisted(() => ({
    query: vi.fn(),
    insights: vi.fn(),
    drilldown: vi.fn(),
    refetchQuery: vi.fn(),
    refetchInsights: vi.fn(),
    syncToUrl: vi.fn(),
}));

vi.mock("@/hooks/use-admin-analytics", () => ({
    useAdminAnalyticsQuery: mocks.query,
    useAdminAnalyticsInsights: mocks.insights,
    useAdminAnalyticsDrilldown: mocks.drilldown,
}));
vi.mock("@/features/context/use-workspace-context", () => ({
    useWorkspaceContext: () => ({
        data: { effective_use_case: "residential", site_timezone: "Africa/Lagos" },
        isPending: false,
    }),
}));
vi.mock("@/store/app-store", () => ({
    useAppStore: (selector: (state: unknown) => unknown) =>
        selector({
            organization: { id: "org", name: "Harbour Group" },
            selectedSite: { id: "site", name: "Alausa Gardens Estate" },
        }),
}));
vi.mock("@/hooks/use-url-query-sync", () => ({
    useUrlQuerySync: () => ({
        initializeFromUrl: () => "",
        syncToUrl: mocks.syncToUrl,
        searchParams: new URLSearchParams(),
    }),
}));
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
    ReferenceDot: () => null,
}));

const queryResult = {
    site_id: "site",
    site_name: "Alausa Gardens Estate",
    generated_at: "2026-11-09T10:00:00Z",
    days: 14,
    group_by: "day",
    metrics: ["places", "parties", "visit_authorizations"],
    points: [
        { date: "2026-11-02", values: { places: 1, parties: 4 } },
        { date: "2026-11-04", values: { places: 2, parties: 1 } },
        { date: "2026-11-09", values: { places: 5, parties: 2 } },
    ],
    totals: { places: 8, parties: 7 },
    previous_totals: { places: 4, parties: 7 },
    recorded_days: 3,
};

const insights = {
    site_id: "site",
    site_name: "Alausa Gardens Estate",
    generated_at: "2026-11-09T10:00:00Z",
    days: 14,
    metrics: ["places", "parties"],
    engine: "heuristic-preview",
    is_preview: true,
    baseline: {
        days: 14,
        label: "previous 14 days",
        note: "Compared against the equally sized window immediately before.",
    },
    insights: [
        {
            id: "anomaly:places:2026-11-09",
            category: "anomaly",
            severity: "warning",
            metric: "places",
            title: "Units spiked on 2026-11-09",
            takeaway: "5 units on 2026-11-09 against a 1.5/day baseline.",
            direction: "up",
            change_pct: 120,
            confidence: 0.82,
            observed_total: 8,
            baseline_total: 4,
            window_days: 14,
            driver: {
                label: "Units on 2026-11-09",
                detail: "5 observed vs 1.5 expected (z 2.4)",
            },
            evidence: [{ date: "2026-11-09", value: 5, expected: 1.5 }],
        },
        {
            id: "shift:places",
            category: "shift",
            severity: "info",
            metric: "places",
            title: "Units up 18% against the previous 14 days",
            takeaway: "8 in this window against 4 before it.",
            direction: "up",
            change_pct: 18,
            confidence: 0.71,
            observed_total: 8,
            baseline_total: 4,
            window_days: 14,
            driver: { label: "Units window total", detail: "8 observed vs 4" },
            evidence: [],
        },
    ],
    anomalies: [
        {
            metric: "places",
            date: "2026-11-09",
            value: 5,
            expected: 1.5,
            z_score: 2.4,
            severity: "warning",
        },
    ],
    forecast: [
        { metric: "places", date: "2026-11-10", value: 6, lower: 4, upper: 8 },
        { metric: "places", date: "2026-11-11", value: 6.5, lower: 4, upper: 9 },
        { metric: "places", date: "2026-11-12", value: 7, lower: 4, upper: 10 },
        { metric: "places", date: "2026-11-13", value: 7.5, lower: 4, upper: 11 },
        { metric: "places", date: "2026-11-14", value: 8, lower: 4, upper: 12 },
    ],
    observed_series: [
        { metric: "places", date: "2026-11-02", value: 1 },
        { metric: "places", date: "2026-11-04", value: 2 },
        { metric: "places", date: "2026-11-09", value: 5 },
        { metric: "parties", date: "2026-11-02", value: 4 },
        { metric: "parties", date: "2026-11-04", value: 1 },
        { metric: "parties", date: "2026-11-09", value: 2 },
    ],
    observed_totals: { places: 8, parties: 7 },
    baseline_totals: { places: 4, parties: 7 },
    suggested_questions: ["Why did units change in this window?"],
    method: {
        summary: "Baseline comparison, z-score detection and a linear projection.",
        model: "No language model is applied yet",
        limitations: ["Counts only: no causal analysis."],
    },
};

const drilldownResult = {
    metric: "places",
    date: "2026-11-09",
    total: 3,
    items: [
        {
            id: "place-1",
            occurred_at: "2026-11-09T09:20:00Z",
            title: "Block C",
            subtitle: "unit",
            place_name: "Block C",
            status: "active",
        },
    ],
    page: 1,
    page_size: 8,
    has_next: false,
};

function mount() {
    return render(<AnalyticsWorkspace />);
}

beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mocks.query.mockReturnValue({
        data: queryResult,
        isPending: false,
        isError: false,
        isFetching: false,
        refetch: mocks.refetchQuery,
    });
    mocks.insights.mockReturnValue({
        data: insights,
        isPending: false,
        isError: false,
        isFetching: false,
        refetch: mocks.refetchInsights,
    });
    mocks.drilldown.mockReturnValue({
        data: drilldownResult,
        isPending: false,
        isError: false,
        isFetching: false,
        refetch: mocks.refetchQuery,
    });
});

describe("analytics studio", () => {
    it("opens on the briefing, the observed signals and the breakdown", () => {
        mount();

        expect(screen.getByRole("heading", { name: "Analytics" })).toBeInTheDocument();

        const briefing = screen.getByRole("region", { name: "Executive briefing" });
        expect(within(briefing).getByTestId("analytics-insight-grid")).toHaveClass(
            "md:grid-cols-2",
        );
        expect(within(briefing).getByText("Units spiked on 2026-11-09")).toBeInTheDocument();
        expect(within(briefing).getByText(/High confidence/)).toBeInTheDocument();
        expect(within(briefing).getByText("Anomaly")).toBeInTheDocument();
        expect(
            within(briefing).getByRole("button", { name: "All insights" }),
        ).toBeInTheDocument();

        const observed = screen.getByRole("region", { name: "Observed signals" });
        expect(within(observed).getByText("Units & places")).toBeInTheDocument();
        expect(
            within(observed).getByText(/Observed · 14-day lookback/),
        ).toBeInTheDocument();

        const breakdown = screen.getByRole("region", { name: "Signal breakdown" });
        expect(within(breakdown).getByText("3/14 days with data")).toBeInTheDocument();
        expect(
            within(breakdown).getByRole("button", { name: "Inspect Units & places events" }),
        ).toBeInTheDocument();
        expect(screen.getAllByTestId("chart").length).toBeGreaterThan(0);
    });

    it("investigates a finding and loads the records behind it", () => {
        mount();

        fireEvent.click(
            within(
                screen.getByRole("region", { name: "Executive briefing" }),
            ).getAllByRole("button", { name: "Investigate events" })[0],
        );

        expect(mocks.drilldown).toHaveBeenLastCalledWith(
            expect.objectContaining({ metric: "places", date: "2026-11-09" }),
        );
        const inspector = screen.getByRole("region", { name: "Event inspector" });
        expect(inspector).toHaveTextContent("Block C");
        expect(inspector).toHaveTextContent("3 records · showing first 1");
        expect(inspector).toHaveTextContent("Active");
        expect(
            within(screen.getByRole("region", { name: "Signal breakdown" })).getByText(
                "Insight",
            ),
        ).toBeInTheDocument();
    });

    it("reads a plain-language question and updates the query", () => {
        mount();

        const controls = screen.getByRole("region", { name: "Query controls" });
        expect(controls).toHaveTextContent(
            "Matches signal names, 7/14/30/90-day windows, daily or weekly grouping, and line, bar or area charts.",
        );

        fireEvent.change(
            screen.getByPlaceholderText(/Try denied decisions/),
            { target: { value: "denied decisions last 30 days weekly" } },
        );
        fireEvent.click(screen.getByRole("button", { name: "Apply query" }));

        expect(
            within(controls).getByRole("button", { name: "Denied decisions" }),
        ).toHaveAttribute("aria-pressed", "true");
        expect(
            within(controls)
                .getByRole("group", { name: "Lookback" })
                .querySelector('[aria-pressed="true"]'),
        ).toHaveTextContent("30d");
        expect(
            within(controls)
                .getByRole("group", { name: "Granularity" })
                .querySelector('[aria-pressed="true"]'),
        ).toHaveTextContent("Weekly");
        expect(within(controls).getByRole("status")).toHaveTextContent(
            /Read as 1 signal \(Denied decisions\), 30-day lookback, grouped by week/,
        );
    });

    it("keeps an unmatched question honest", () => {
        mount();

        fireEvent.change(screen.getByPlaceholderText(/Try denied decisions/), {
            target: { value: "hello" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Apply query" }));

        expect(
            within(screen.getByRole("region", { name: "Query controls" })).getByRole(
                "status",
            ),
        ).toHaveTextContent(/Nothing matched/);
    });

    it("records insight accuracy feedback locally", () => {
        mount();

        fireEvent.click(
            screen.getByRole("button", { name: /Mark "Units spiked on 2026-11-09" accurate/ }),
        );

        expect(
            screen.getByRole("button", { name: /Mark "Units spiked on 2026-11-09" accurate/ }),
        ).toHaveAttribute("aria-pressed", "true");
        expect(
            window.localStorage.getItem("vms.analytics.feedback:org:site"),
        ).toContain("anomaly:places:2026-11-09");
    });

    it("opens every insight in a drawer with the method", () => {
        mount();

        fireEvent.click(screen.getByRole("button", { name: "All insights" }));

        const drawer = screen.getByRole("dialog", { name: "All insights" });
        expect(within(drawer).getByText(/No language model is applied yet/)).toBeInTheDocument();
        expect(within(drawer).getByText(/Counts only/)).toBeInTheDocument();
        expect(
            within(drawer).getByRole("button", { name: "Why did units change in this window?" }),
        ).toBeInTheDocument();
    });

    it("applies the authorization preset", () => {
        mount();

        fireEvent.click(
            within(screen.getByRole("region", { name: "Query controls" })).getByRole(
                "button",
                { name: "Authorization outcomes" },
            ),
        );

        const controls = screen.getByRole("region", { name: "Query controls" });
        expect(
            within(controls).getByRole("button", { name: "Allowed decisions" }),
        ).toHaveAttribute("aria-pressed", "true");
        expect(
            within(controls).getByRole("button", { name: "Checkpoint events" }),
        ).toHaveAttribute("aria-pressed", "true");
    });

    it("saves the current query and lists it", () => {
        mount();

        fireEvent.change(screen.getByLabelText("Query name"), {
            target: { value: "Weekly footprint" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Save/ }));

        expect(
            screen.getByRole("button", { name: "Weekly footprint" }),
        ).toBeInTheDocument();
        expect(
            window.localStorage.getItem("vms.analytics.queries:org:site"),
        ).toContain("Weekly footprint");
    });

    it("keeps a failed query retryable", () => {
        mocks.query.mockReturnValue({
            data: undefined,
            isPending: false,
            isError: true,
            isFetching: false,
            refetch: mocks.refetchQuery,
        });
        mount();

        expect(screen.getByText("Unable to read the signals")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Retry" }));
        expect(mocks.refetchQuery).toHaveBeenCalled();
    });

    it("keeps observed signals visible when the findings fail", () => {
        mocks.insights.mockReturnValue({
            data: undefined,
            isPending: false,
            isError: true,
            isFetching: false,
            refetch: mocks.refetchInsights,
        });
        mount();

        expect(
            screen.getByText(/interpreted findings could not be refreshed/),
        ).toBeInTheDocument();
        expect(screen.getByRole("region", { name: "Observed signals" })).toBeInTheDocument();
        expect(
            screen.getByText("Insights are unavailable"),
        ).toBeInTheDocument();
    });
});
