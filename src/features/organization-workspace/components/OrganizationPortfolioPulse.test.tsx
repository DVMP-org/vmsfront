import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { OrganizationSiteSummary } from "../api";
import { OrganizationPortfolioPulse } from "./OrganizationPortfolioPulse";

vi.mock("recharts", () => ({
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
        <div data-testid="chart">{children}</div>
    ),
    BarChart: ({ children }: { children: React.ReactNode }) => (
        <div>{children}</div>
    ),
    Bar: () => null,
    Cell: () => null,
    XAxis: () => null,
    YAxis: () => null,
    CartesianGrid: () => null,
    Tooltip: () => null,
}));

function site(
    overrides: Partial<OrganizationSiteSummary> & { id: string; name: string },
): OrganizationSiteSummary {
    return {
        organization_id: "org",
        parent_site_id: null,
        parent_site_name: null,
        slug: overrides.id,
        use_case: "mixed_use",
        description: null,
        address: "1 Marina Road",
        timezone: "Africa/Lagos",
        is_active: true,
        place_count: 0,
        child_site_count: 0,
        created_at: "2026-10-01T09:00:00Z",
        updated_at: "2026-10-01T09:00:00Z",
        ...overrides,
    } as OrganizationSiteSummary;
}

const sites: OrganizationSiteSummary[] = [
    site({ id: "a", name: "Alausa Gardens", use_case: "residential", place_count: 40 }),
    site({ id: "b", name: "Harbour Offices", use_case: "commercial", place_count: 12 }),
    site({ id: "c", name: "Marina Hotel", use_case: "hospitality", place_count: 30 }),
];

describe("OrganizationPortfolioPulse", () => {
    it("summarises the portfolio across Sites and operating types", () => {
        render(<OrganizationPortfolioPulse sites={sites} />);

        expect(
            screen.getByRole("region", { name: "Portfolio pulse" }),
        ).toBeInTheDocument();
        expect(screen.getByText("3 Sites · 82 Places")).toBeInTheDocument();
        expect(screen.getByText("Residential")).toBeInTheDocument();
        expect(screen.getByText("(40 Places)")).toBeInTheDocument();
        expect(
            screen.getByRole("img", {
                name: /Places per Site: Alausa Gardens 40, Marina Hotel 30, Harbour Offices 12/,
            }),
        ).toBeInTheDocument();
    });

    it("states how many Sites the bar chart left out", () => {
        render(
            <OrganizationPortfolioPulse
                sites={Array.from({ length: 10 }, (_, index) =>
                    site({
                        id: `site-${index}`,
                        name: `Site ${index}`,
                        place_count: index,
                    }),
                )}
            />,
        );

        expect(
            screen.getByText("+2 more Sites in the directory"),
        ).toBeInTheDocument();
    });

    it("charts portfolio movement over the last eight weeks", () => {
        render(<OrganizationPortfolioPulse sites={sites} />);

        expect(
            screen.getByRole("img", { name: /Portfolio movement per week/ }),
        ).toBeInTheDocument();
        expect(screen.getByText("Created")).toBeInTheDocument();
        expect(screen.getByText("Changed")).toBeInTheDocument();
    });

    it("renders nothing before the portfolio has a Site", () => {
        const { container } = render(<OrganizationPortfolioPulse sites={[]} />);

        expect(container).toBeEmptyDOMElement();
    });
});
