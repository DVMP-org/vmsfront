import type { OrganizationSiteSummary } from "./api";

/** The operating types a portfolio Site can declare. */
export type PortfolioDomain =
    | "residential"
    | "commercial"
    | "hospitality"
    | "mixed_use";

export const PORTFOLIO_DOMAINS: PortfolioDomain[] = [
    "residential",
    "commercial",
    "hospitality",
    "mixed_use",
];

/**
 * One hue per operating type, taken from the semantic tokens. The legend always
 * states the type and its counts, so the chart never depends on colour alone.
 */
export const PORTFOLIO_DOMAIN_META: Record<
    PortfolioDomain,
    { label: string; color: string }
> = {
    residential: { label: "Residential", color: "var(--vms-info)" },
    commercial: { label: "Commercial", color: "var(--vms-data-secondary)" },
    hospitality: { label: "Hospitality", color: "var(--vms-success)" },
    mixed_use: { label: "Mixed-use", color: "var(--vms-active-accent)" },
};

function domainOf(useCase: string | null | undefined): PortfolioDomain {
    const key = (useCase ?? "").trim().toLowerCase().replaceAll(" ", "_");
    return (PORTFOLIO_DOMAINS as string[]).includes(key)
        ? (key as PortfolioDomain)
        : "mixed_use";
}

export interface PortfolioSiteBar {
    id: string;
    name: string;
    places: number;
    childSites: number;
    domain: PortfolioDomain;
    color: string;
    active: boolean;
}

/**
 * Places per Site, largest footprint first. The directory can hold more Sites
 * than a readable chart, so the caller receives the bar list plus how many were
 * left out rather than a silently truncated picture.
 */
export function portfolioSiteBars(
    sites: OrganizationSiteSummary[],
    limit = 8,
): { bars: PortfolioSiteBar[]; hiddenSites: number } {
    const ordered = [...sites].sort(
        (left, right) =>
            right.place_count - left.place_count ||
            right.child_site_count - left.child_site_count ||
            left.name.localeCompare(right.name),
    );

    const bars = ordered.slice(0, Math.max(limit, 0)).map((site) => {
        const domain = domainOf(site.use_case);
        return {
            id: site.id,
            name: site.name,
            places: site.place_count,
            childSites: site.child_site_count,
            domain,
            color: PORTFOLIO_DOMAIN_META[domain].color,
            active: site.is_active,
        };
    });

    return { bars, hiddenSites: Math.max(ordered.length - bars.length, 0) };
}

export interface PortfolioDomainSlice {
    domain: PortfolioDomain;
    label: string;
    color: string;
    sites: number;
    places: number;
}

/** Site and Place counts per operating type, in a stable domain order. */
export function portfolioDomainMix(
    sites: OrganizationSiteSummary[],
): PortfolioDomainSlice[] {
    const totals = new Map<PortfolioDomain, { sites: number; places: number }>();
    for (const site of sites) {
        const domain = domainOf(site.use_case);
        const current = totals.get(domain) ?? { sites: 0, places: 0 };
        totals.set(domain, {
            sites: current.sites + 1,
            places: current.places + site.place_count,
        });
    }

    return PORTFOLIO_DOMAINS.filter((domain) => totals.has(domain)).map(
        (domain) => ({
            domain,
            label: PORTFOLIO_DOMAIN_META[domain].label,
            color: PORTFOLIO_DOMAIN_META[domain].color,
            ...totals.get(domain)!,
        }),
    );
}

export interface PortfolioMovementPoint {
    weekStart: string;
    label: string;
    created: number;
    updated: number;
}

const DAY_MS = 86_400_000;

function startOfWeek(value: Date) {
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);
    const offset = (date.getDay() + 6) % 7;
    date.setDate(date.getDate() - offset);
    return date;
}

/** Local calendar key so a week never shifts across the UTC date line. */
function dateKey(date: Date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
}

const weekLabel = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
});

/**
 * Portfolio movement per week: Sites created and Sites changed. Every Site
 * contributes its own creation and (when different) last change, so the series
 * describes the whole directory rather than a truncated activity feed.
 */
export function portfolioMovement(
    sites: OrganizationSiteSummary[],
    weeks = 8,
    now: Date = new Date(),
): PortfolioMovementPoint[] {
    const lastWeek = startOfWeek(now);
    const firstWeek = new Date(lastWeek.getTime() - (weeks - 1) * 7 * DAY_MS);

    const buckets = new Map<string, PortfolioMovementPoint>();
    for (let index = 0; index < weeks; index += 1) {
        const start = new Date(firstWeek.getTime() + index * 7 * DAY_MS);
        const key = dateKey(start);
        buckets.set(key, {
            weekStart: key,
            label: weekLabel.format(start),
            created: 0,
            updated: 0,
        });
    }

    const record = (value: string | null | undefined, field: "created" | "updated") => {
        if (!value) return;
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return;
        const key = dateKey(startOfWeek(date));
        const bucket = buckets.get(key);
        if (bucket) bucket[field] += 1;
    };

    for (const site of sites) {
        record(site.created_at, "created");
        if (site.updated_at && site.updated_at !== site.created_at) {
            record(site.updated_at, "updated");
        }
    }

    return Array.from(buckets.values());
}
