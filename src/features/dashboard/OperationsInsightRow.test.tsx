import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AnalyticsSummary } from "@/types";
import { OperationsInsightRow } from "./OperationsInsightRow";

const analytics: AnalyticsSummary = {
    total_places: 2,
    total_parties: 9,
    total_relationships: 6,
    total_active_relationships: 5,
    total_visit_authorizations: 3,
    total_visit_guests: 0,
    total_visit_sessions: 2,
    total_checkpoint_events: 8,
    total_checkpoint_events_allowed: 6,
    total_checkpoint_events_denied: 2,
    total_active_presences: 1,
    total_admins: 1,
    total_roles: 1,
    time_series: {
        places: [{ date: "2026-12-01", count: 1 }],
        parties: [{ date: "2026-12-01", count: 4 }],
        relationships: [],
        visit_authorizations: [{ date: "2026-12-01", count: 2 }],
        visit_guests: [],
        visit_sessions: [{ date: "2026-12-01", count: 1 }],
        checkpoint_events: [{ date: "2026-12-01", count: 8 }],
        allowed_passages: [{ date: "2026-12-01", count: 6 }],
        denied_passages: [{ date: "2026-12-01", count: 2 }],
    },
};

vi.mock("@/hooks/use-admin-analytics", () => ({
    useAdminAnalyticsSummary: () => ({
        data: analytics,
        isPending: false,
        isError: false,
        isFetching: false,
        refetch: vi.fn(),
    }),
    useOperationsAttention: () => ({
        data: {
            site_id: "site",
            site_name: "Alausa Gardens Estate",
            generated_at: "2026-12-01T10:00:00Z",
            total: 0,
            categories: [],
        },
        isPending: false,
        isError: false,
        isFetching: false,
        refetch: vi.fn(),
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
}));

describe("OperationsInsightRow", () => {
    it("puts the domain-aware resource chart beside the attention queue at 70/30", () => {
        render(
            <OperationsInsightRow
                useCase="residential"
                propertyName="Alausa Gardens Estate"
            />,
        );

        const chart = screen.getByRole("region", { name: "Resource pulse" });
        const attention = screen.getByRole("status", {
            name: "Attention required",
        });

        expect(chart.parentElement).toBe(attention.parentElement);
        expect(chart.parentElement?.className).toContain("7fr");
        expect(chart.parentElement?.className).toContain("3fr");
        expect(
            attention.compareDocumentPosition(chart) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(attention.className).toContain("xl:order-2");
        expect(chart.className).toContain("xl:order-1");

        // Domain vocabulary, not the generic resource labels.
        expect(
            screen.getByRole("button", { name: "Units & places" }),
        ).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "People in directory" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Occupancies" })).toBeInTheDocument();
    });

    it("owns the reporting period for dashboards without a filter row", () => {
        render(
            <OperationsInsightRow useCase="commercial" propertyName="Harbour" />,
        );

        const period = screen.getByRole("group", { name: "Reporting period" });
        const thirtyDays = within(period).getByRole("button", { name: "30d" });
        fireEvent.click(thirtyDays);

        expect(thirtyDays).toHaveAttribute("aria-pressed", "true");
        expect(
            within(period).getByRole("button", { name: "14d" }),
        ).toHaveAttribute("aria-pressed", "false");
    });
});
