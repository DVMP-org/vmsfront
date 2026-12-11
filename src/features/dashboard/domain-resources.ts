import { formatCalendarDate } from "@/lib/datetime";
import type { AnalyticsSummary } from "@/types";
import type { DomainUseCase } from "@/config/domains";

export type DashboardRange = 7 | 14 | 30;

/** The resources the operations dashboard can honestly plot from analytics. */
export type ResourceKey = "places" | "relationships" | "invitations" | "visitors" | "sessions" | "decisions";

export const RESOURCE_KEYS: ResourceKey[] = [
    "places",
    "relationships",
    "invitations",
    "visitors",
    "sessions",
    "decisions",
];

interface DomainResourceCopy {
    /** One line naming the operating lens of the chart. */
    caption: string;
    places: string;
    parties: string;
    relationships: string;
    invitations: string;
    visitors: string;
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
        caption: "Occupancies, invitations and checkpoint activity",
        places: "Units & places",
        parties: "People added",
        relationships: "Occupancies",
        invitations: "Invitations",
        visitors: "Invited visitors",
        sessions: "Visit sessions",
        decisions: "Checkpoint decisions",
    },
    commercial: {
        caption: "Tenancies, invitations and checkpoint activity",
        places: "Buildings & spaces",
        parties: "People added",
        relationships: "Tenancies & roles",
        invitations: "Invitations",
        visitors: "Invited visitors",
        sessions: "Visit sessions",
        decisions: "Checkpoint decisions",
    },
    hospitality: {
        caption: "Room relationships, invitations and checkpoint activity",
        places: "Rooms & places",
        parties: "People added",
        relationships: "Guest relationships",
        invitations: "Invitations",
        visitors: "Invited visitors",
        sessions: "Visit sessions",
        decisions: "Checkpoint decisions",
    },
    mixed_use: {
        caption: "Place relationships, invitations and checkpoint activity",
        places: "Places",
        parties: "People added",
        relationships: "Place relationships",
        invitations: "Invitations",
        visitors: "Invited visitors",
        sessions: "Visit sessions",
        decisions: "Checkpoint decisions",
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
    relationships: number;
    invitations: number;
    visitors: number;
    sessions: number;
    allowed: number;
    denied: number;
    /** All persisted checkpoint events, including allowed and denied attempts. */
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
        field: "places" | "relationships" | "invitations" | "visitors" | "sessions" | "decisions" | "allowed" | "denied",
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
                relationships: 0,
                invitations: 0,
                visitors: 0,
                sessions: 0,
                allowed: 0,
                denied: 0,
                decisions: 0,
            };
            current[field] = Number.isFinite(point.count) ? point.count : 0;
            byDate.set(date, current);
        }
    };

    ingest("places", timeSeries.places);
    ingest("relationships", timeSeries.relationships);
    ingest("invitations", timeSeries.visit_authorizations);
    ingest("visitors", timeSeries.visit_guests);
    ingest("sessions", timeSeries.visit_sessions);
    ingest("decisions", timeSeries.checkpoint_events);
    ingest("allowed", timeSeries.allowed_passages);
    ingest("denied", timeSeries.denied_passages);

    return Array.from(byDate.values())
        .sort((left, right) => left.date.localeCompare(right.date))
        .slice(-range);
}
