import { formatCalendarDate } from "@/lib/datetime";
import type { AnalyticsSummary } from "@/types";
import type { DomainUseCase } from "@/config/domains";

export type DashboardRange = 7 | 14 | 30;

/** The resources the operations dashboard can honestly plot from analytics. */
export type ResourceKey = "places" | "parties" | "sessions" | "decisions";

export const RESOURCE_KEYS: ResourceKey[] = [
    "places",
    "parties",
    "sessions",
    "decisions",
];

interface DomainResourceCopy {
    /** One line naming the operating lens of the chart. */
    caption: string;
    places: string;
    parties: string;
    sessions: string;
    decisions: string;
}

/**
 * The same analytics series mean different things by domain: a commercial
 * building, a residential unit and a hotel room are all Places. The chart keeps
 * one implementation and changes only the operator's vocabulary.
 */
const DOMAIN_COPY: Record<DomainUseCase, DomainResourceCopy> = {
    residential: {
        caption: "Units, residents and visitor flow",
        places: "Units & places",
        parties: "Residents",
        sessions: "Occupancies & visits",
        decisions: "Access decisions",
    },
    commercial: {
        caption: "Buildings, tenants and visitor flow",
        places: "Buildings & spaces",
        parties: "Tenants",
        sessions: "Occupancies & visits",
        decisions: "Access decisions",
    },
    hospitality: {
        caption: "Rooms, guests and stay activity",
        places: "Rooms & places",
        parties: "Guests",
        sessions: "Stays",
        decisions: "Access decisions",
    },
    mixed_use: {
        caption: "Places, people and visitor flow",
        places: "Places",
        parties: "People",
        sessions: "Visits",
        decisions: "Access decisions",
    },
};

export function normalizeUseCase(
    useCase: string | null | undefined,
): DomainUseCase {
    const key = (useCase ?? "").trim().toLowerCase().replaceAll(" ", "_");
    return key === "residential" ||
        key === "commercial" ||
        key === "hospitality" ||
        key === "mixed_use"
        ? (key as DomainUseCase)
        : "mixed_use";
}

export function resourceCopy(useCase: string | null | undefined) {
    return DOMAIN_COPY[normalizeUseCase(useCase)];
}

export function resourceLabel(
    key: ResourceKey,
    useCase: string | null | undefined,
) {
    return resourceCopy(useCase)[key];
}

export interface ResourcePoint {
    date: string;
    label: string;
    places: number;
    parties: number;
    sessions: number;
    allowed: number;
    denied: number;
    /** allowed + denied, plotted as the access series. */
    decisions: number;
}

function normalizeDate(value: string) {
    return value.slice(0, 10);
}

/**
 * Merge the analytics time series into one daily row per date. Missing or
 * malformed series are tolerated: one broken series must not remove the rest
 * of the resource overview.
 */
export function buildResourceSeries(
    analytics: AnalyticsSummary | undefined,
    range: DashboardRange,
): ResourcePoint[] {
    const timeSeries = analytics?.time_series;
    if (!timeSeries) return [];

    const byDate = new Map<string, ResourcePoint>();
    const ingest = (
        field: "places" | "parties" | "sessions" | "allowed" | "denied",
        points: { date: string; count: number }[] | null | undefined,
    ) => {
        if (!Array.isArray(points)) return;
        for (const point of points) {
            if (!point || typeof point.date !== "string") continue;
            const date = normalizeDate(point.date);
            const current = byDate.get(date) ?? {
                date,
                label: formatCalendarDate(date),
                places: 0,
                parties: 0,
                sessions: 0,
                allowed: 0,
                denied: 0,
                decisions: 0,
            };
            current[field] = Number.isFinite(point.count) ? point.count : 0;
            current.decisions = current.allowed + current.denied;
            byDate.set(date, current);
        }
    };

    ingest("places", timeSeries.places);
    ingest("parties", timeSeries.parties);
    ingest("sessions", timeSeries.visit_sessions);
    ingest("allowed", timeSeries.allowed_passages);
    ingest("denied", timeSeries.denied_passages);

    return Array.from(byDate.values())
        .sort((left, right) => left.date.localeCompare(right.date))
        .slice(-range);
}
