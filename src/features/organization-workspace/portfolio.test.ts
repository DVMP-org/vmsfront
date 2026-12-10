import { describe, expect, it } from "vitest";

import type { OrganizationSiteSummary } from "./api";
import {
    PORTFOLIO_DOMAIN_META,
    portfolioDomainMix,
    portfolioMovement,
    portfolioSiteBars,
} from "./portfolio";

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
    site({
        id: "a",
        name: "Alausa Gardens",
        use_case: "residential",
        place_count: 40,
        child_site_count: 2,
    }),
    site({
        id: "b",
        name: "Harbour Offices",
        use_case: "commercial",
        place_count: 12,
    }),
    site({
        id: "c",
        name: "Marina Hotel",
        use_case: "hospitality",
        place_count: 30,
    }),
    site({ id: "d", name: "Yard", use_case: "mixed_use", place_count: 0 }),
];

describe("portfolio analytics", () => {
    it("orders Sites by footprint and reports what the chart left out", () => {
        const { bars, hiddenSites } = portfolioSiteBars(sites, 2);

        expect(bars.map((bar) => bar.name)).toEqual([
            "Alausa Gardens",
            "Marina Hotel",
        ]);
        expect(bars[0]).toEqual(
            expect.objectContaining({
                places: 40,
                childSites: 2,
                domain: "residential",
                color: PORTFOLIO_DOMAIN_META.residential.color,
            }),
        );
        expect(hiddenSites).toBe(2);
    });

    it("keeps an unknown operating type in the mixed-use bucket", () => {
        const { bars } = portfolioSiteBars([site({ id: "x", name: "Odd", use_case: "unknown" as never })]);

        expect(bars[0].domain).toBe("mixed_use");
    });

    it("summarises Sites and Places per operating type", () => {
        const mix = portfolioDomainMix([
            ...sites,
            site({ id: "e", name: "Annex", use_case: "residential", place_count: 5 }),
        ]);

        expect(mix).toEqual([
            expect.objectContaining({ domain: "residential", sites: 2, places: 45 }),
            expect.objectContaining({ domain: "commercial", sites: 1, places: 12 }),
            expect.objectContaining({ domain: "hospitality", sites: 1, places: 30 }),
            expect.objectContaining({ domain: "mixed_use", sites: 1, places: 0 }),
        ]);
    });

    it("buckets Site creation and change into the last weeks", () => {
        const now = new Date("2026-10-29T12:00:00Z");
        const movement = portfolioMovement(
            [
                site({
                    id: "a",
                    name: "Alausa Gardens",
                    created_at: "2026-10-06T09:00:00Z",
                    updated_at: "2026-10-27T09:00:00Z",
                }),
                site({
                    id: "b",
                    name: "Harbour Offices",
                    created_at: "2026-10-20T09:00:00Z",
                    updated_at: "2026-10-20T09:00:00Z",
                }),
            ],
            4,
            now,
        );

        expect(movement).toHaveLength(4);
        expect(movement.reduce((sum, point) => sum + point.created, 0)).toBe(2);
        // The second Site was never changed after creation.
        expect(movement.reduce((sum, point) => sum + point.updated, 0)).toBe(1);
        expect(movement[3].weekStart).toBe("2026-10-26");
    });

    it("ignores Sites created outside the window", () => {
        const movement = portfolioMovement(
            [site({ id: "old", name: "Old", created_at: "2025-01-01T09:00:00Z" })],
            4,
            new Date("2026-10-29T12:00:00Z"),
        );

        expect(movement.every((point) => point.created === 0)).toBe(true);
    });
});
