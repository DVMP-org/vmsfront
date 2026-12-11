import type {
    AnalyticsQueryPoint,
    AnalyticsTimeSeries,
} from "@/types";
import type { DomainUseCase } from "@/config/domains";
import {
    normalizeUseCase,
    resourceCopy,
} from "@/features/dashboard/domain-resources";

/** Every series the analytics summary exposes. This is the query vocabulary. */
export type AnalyticsSeriesKey = keyof AnalyticsTimeSeries;

export type AnalyticsRange = 7 | 14 | 30 | 90;
export type AnalyticsBucket = "day" | "week";
export type AnalyticsChartKind = "line" | "bar" | "area";

export interface AnalyticsQuery {
    /** Resources plotted together; ordered as chosen. */
    metrics: AnalyticsSeriesKey[];
    /** Window in days. */
    range: AnalyticsRange;
    /** Daily points, or summed calendar weeks. */
    bucket: AnalyticsBucket;
    chart: AnalyticsChartKind;
}

export const ANALYTICS_RANGES: AnalyticsRange[] = [7, 14, 30, 90];
export const ANALYTICS_BUCKETS: AnalyticsBucket[] = ["day", "week"];
export const ANALYTICS_CHARTS: AnalyticsChartKind[] = ["line", "bar", "area"];
/** Four series is the readable maximum; the fifth chip is disabled, not hidden. */
export const MAX_METRICS = 4;

export const SERIES_KEYS: AnalyticsSeriesKey[] = [
    "places",
    "parties",
    "relationships",
    "visit_authorizations",
    "visit_guests",
    "visit_sessions",
    "checkpoint_events",
    "allowed_passages",
    "denied_passages",
];

export interface AnalyticsSeriesMeta {
    key: AnalyticsSeriesKey;
    /** Domain-aware label for the active operating type. */
    label: string;
    description: string;
    color: string;
    /** Register that owns the records behind the series, when one exists. */
    register?: { label: string; href: string; dateParam?: string };
}

function seriesMeta(useCase: string | null | undefined): AnalyticsSeriesMeta[] {
    const copy = resourceCopy(useCase);
    return [
        {
            key: "places",
            label: copy.places,
            description: "Places created per day in this Site.",
            color: "var(--vms-data-primary)",
            register: { label: "Open Places", href: "/admin/places" },
        },
        {
            key: "parties",
            label: copy.parties,
            description: "Organization directory records added per day, including invited visitor parties.",
            color: "var(--vms-info)",
        },
        {
            key: "relationships",
            label: copy.relationships,
            description: "Place relationships created per day. A visitor invitation does not create a resident or tenant relationship.",
            color: "var(--vms-data-secondary)",
        },
        {
            key: "visit_authorizations",
            label: "Invitations",
            description: "Visitor invitations issued per day.",
            color: "var(--vms-data-tertiary)",
            register: { label: "Open invitations", href: "/admin/invitations" },
        },
        {
            key: "visit_guests",
            label: copy.visitors,
            description: "Visitor pass records attached to Site invitations per day.",
            color: "var(--vms-active-accent)",
        },
        {
            key: "visit_sessions",
            label: copy.sessions,
            description: "Visit sessions opened per day.",
            color: "var(--vms-success)",
            register: { label: "Open passages", href: "/admin/passages" },
        },
        {
            key: "checkpoint_events",
            label: "Checkpoint events",
            description: "Checkpoint decisions recorded per day.",
            color: "var(--vms-focus)",
            register: {
                label: "Open passages for this day",
                href: "/admin/passages",
                dateParam: "movement_date",
            },
        },
        {
            key: "allowed_passages",
            label: "Allowed decisions",
            description: "Checkpoint decisions that allowed entry.",
            color: "var(--vms-warning)",
            register: {
                label: "Open passages for this day",
                href: "/admin/passages",
                dateParam: "movement_date",
            },
        },
        {
            key: "denied_passages",
            label: "Denied decisions",
            description: "Checkpoint decisions that refused entry.",
            color: "var(--vms-danger)",
            register: {
                label: "Open passages for this day",
                href: "/admin/passages",
                dateParam: "movement_date",
            },
        },
    ];
}

export function analyticsSeries(
    useCase: string | null | undefined,
): AnalyticsSeriesMeta[] {
    return seriesMeta(useCase);
}

export function seriesMetaFor(
    key: AnalyticsSeriesKey,
    useCase: string | null | undefined,
): AnalyticsSeriesMeta {
    return (
        seriesMeta(useCase).find((meta) => meta.key === key) ?? {
            key,
            label: key,
            description: "",
            color: "var(--vms-data-primary)",
        }
    );
}

/** The domain decides which resources the page opens with. */
const DOMAIN_DEFAULTS: Record<
    DomainUseCase,
    { metrics: AnalyticsSeriesKey[]; description: string }
> = {
    residential: {
        metrics: ["places", "relationships", "visit_authorizations", "visit_guests"],
        description:
            "Units, place relationships, invitations and visitor passes across the selected property.",
    },
    commercial: {
        metrics: ["places", "parties", "relationships", "visit_guests"],
        description:
            "Buildings, directory people, tenancies and visitor passes across the selected property.",
    },
    hospitality: {
        metrics: ["places", "parties", "visit_sessions", "visit_guests"],
        description:
            "Rooms, directory people, stay activity and visitor passes across the selected property.",
    },
    mixed_use: {
        metrics: ["places", "parties", "checkpoint_events", "visit_guests"],
        description:
            "Places, directory people, checkpoint activity and visitor passes across the selected property.",
    },
};

export function domainAnalyticsCopy(useCase: string | null | undefined) {
    return DOMAIN_DEFAULTS[normalizeUseCase(useCase)];
}

export function defaultQuery(useCase: string | null | undefined): AnalyticsQuery {
    return {
        metrics: DOMAIN_DEFAULTS[normalizeUseCase(useCase)].metrics,
        range: 14,
        bucket: "day",
        chart: "line",
    };
}

export interface AnalyticsPreset {
    id: string;
    name: string;
    description: string;
    query: AnalyticsQuery;
}

/** Built-in questions an operator can run without building a query first. */
export function analyticsPresets(
    useCase: string | null | undefined,
): AnalyticsPreset[] {
    const copy = resourceCopy(useCase);
    return [
        {
            id: "baseline",
            name: "Inventory baseline",
            description: `${copy.places}, ${copy.parties} and relationships by week.`,
            query: {
                metrics: ["places", "parties", "relationships"],
                range: 90,
                bucket: "week",
                chart: "area",
            },
        },
        {
            id: "authorization",
            name: "Authorization outcomes",
            description: "Allowed and denied checkpoint decisions by day.",
            query: {
                metrics: ["checkpoint_events", "allowed_passages", "denied_passages"],
                range: 14,
                bucket: "day",
                chart: "line",
            },
        },
        {
            id: "traffic",
            name: "Traffic flow",
            description: "Invitations issued against visit sessions opened.",
            query: {
                metrics: ["visit_authorizations", "visit_guests", "visit_sessions"],
                range: 30,
                bucket: "day",
                chart: "bar",
            },
        },
    ];
}

const SERIES_KEY_SET = new Set<string>(SERIES_KEYS);

function coerceMetrics(
    value: string | string[] | null | undefined,
    fallback: AnalyticsSeriesKey[],
): AnalyticsSeriesKey[] {
    const raw = Array.isArray(value) ? value : (value ?? "").split(",");
    const metrics = raw
        .map((item) => item.trim())
        .filter((item): item is AnalyticsSeriesKey => SERIES_KEY_SET.has(item));
    const unique = Array.from(new Set(metrics)).slice(0, MAX_METRICS);
    return unique.length ? unique : fallback;
}

/** Normalise anything (URL, saved query, preset) into a runnable query. */
export function normalizeQuery(
    input: Partial<Record<keyof AnalyticsQuery, unknown>> | null | undefined,
    useCase: string | null | undefined,
): AnalyticsQuery {
    const fallback = defaultQuery(useCase);
    const range = Number(input?.range);
    const bucket = input?.bucket;
    const chart = input?.chart;
    return {
        metrics: coerceMetrics(input?.metrics as never, fallback.metrics),
        range: ANALYTICS_RANGES.includes(range as AnalyticsRange)
            ? (range as AnalyticsRange)
            : fallback.range,
        bucket: ANALYTICS_BUCKETS.includes(bucket as AnalyticsBucket)
            ? (bucket as AnalyticsBucket)
            : fallback.bucket,
        chart: ANALYTICS_CHARTS.includes(chart as AnalyticsChartKind)
            ? (chart as AnalyticsChartKind)
            : fallback.chart,
    };
}

export function toggleMetric(
    query: AnalyticsQuery,
    key: AnalyticsSeriesKey,
): AnalyticsQuery {
    const selected = query.metrics.includes(key);
    if (selected) {
        // Never leave the chart with nothing to plot.
        if (query.metrics.length === 1) return query;
        return { ...query, metrics: query.metrics.filter((item) => item !== key) };
    }
    if (query.metrics.length >= MAX_METRICS) return query;
    return { ...query, metrics: [...query.metrics, key] };
}

export function queryToParams(
    query: AnalyticsQuery,
): Record<string, string> {
    return {
        metrics: query.metrics.join(","),
        range: String(query.range),
        bucket: query.bucket,
        chart: query.chart,
    };
}

export function queryFromParams(
    params: URLSearchParams,
    useCase: string | null | undefined,
): AnalyticsQuery {
    return normalizeQuery(
        {
            metrics: params.get("metrics") ?? undefined,
            range: Number(params.get("range")) || undefined,
            bucket: (params.get("bucket") as AnalyticsBucket) ?? undefined,
            chart: (params.get("chart") as AnalyticsChartKind) ?? undefined,
        },
        useCase,
    );
}

export interface AnalyticsChartPoint extends AnalyticsQueryPoint {
    label: string;
}

const bucketLabel = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
});

export function formatBucketLabel(date: string, bucket: AnalyticsBucket) {
    const parsed = new Date(`${date}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return date;
    return bucket === "week"
        ? `Week of ${bucketLabel.format(parsed)}`
        : bucketLabel.format(parsed);
}

/**
 * Attach display labels to the buckets the API returned. The numbers stay
 * server-side: the page never re-aggregates raw series.
 */
export function chartPoints(
    points: AnalyticsQueryPoint[],
    bucket: AnalyticsBucket,
): AnalyticsChartPoint[] {
    return points.map((point) => ({
        ...point,
        label: formatBucketLabel(point.date, bucket),
    }));
}

export interface AnalyticsMetricSummary {
    key: AnalyticsSeriesKey;
    label: string;
    color: string;
    total: number;
    average: number;
    peak: { label: string; value: number } | null;
    /** Change against the previous equally sized window, when it exists. */
    previousDelta: number | null;
}

const countFormatter = new Intl.NumberFormat();

export function formatCount(value?: number | null) {
    return countFormatter.format(value ?? 0);
}

/**
 * Per-metric presentation of the API's answer: label, colour, peak bucket and
 * the change against the previous window. The previous window only reports
 * when it actually holds records, so the page never compares invented history.
 */
export function summarizePoints(
    points: AnalyticsChartPoint[],
    totals: Record<string, number>,
    previousTotals: Record<string, number>,
    metrics: string[],
    useCase: string | null | undefined,
): AnalyticsMetricSummary[] {
    return metrics.map((metric) => {
        const key = metric as AnalyticsSeriesKey;
        const meta = seriesMetaFor(key, useCase);
        const total = totals[metric] ?? 0;
        const previous = previousTotals[metric] ?? 0;
        const peakPoint = points.reduce<AnalyticsChartPoint | null>(
            (best, point) => {
                const value = point.values[metric] ?? 0;
                if (value <= 0) return best;
                if (!best) return point;
                return value > (best.values[metric] ?? 0) ? point : best;
            },
            null,
        );

        return {
            key,
            label: meta.label,
            color: meta.color,
            total,
            average: points.length ? total / points.length : 0,
            peak: peakPoint
                ? { label: peakPoint.label, value: peakPoint.values[metric] ?? 0 }
                : null,
            previousDelta:
                previous > 0
                    ? Math.round(((total - previous) / previous) * 100)
                    : null,
        };
    });
}

export function drilldownRegisterHref(
    key: AnalyticsSeriesKey,
    date: string,
    useCase: string | null | undefined,
) {
    const register = seriesMetaFor(key, useCase).register;
    if (!register) return null;
    if (!register.dateParam) return register.href;
    return `${register.href}?${register.dateParam}=${date}`;
}

export interface SavedAnalyticsQuery {
    id: string;
    name: string;
    query: AnalyticsQuery;
}

export function savedQueriesStorageKey(
    organizationId: string | undefined,
    siteId: string | undefined,
) {
    return `vms.analytics.queries:${organizationId ?? "org"}:${siteId ?? "site"}`;
}

/** Tolerant read: a corrupt entry drops, it never breaks the page. */
export function parseSavedQueries(
    raw: string | null,
    useCase: string | null | undefined,
): SavedAnalyticsQuery[] {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
            .filter(
                (item) =>
                    item &&
                    typeof item.id === "string" &&
                    typeof item.name === "string" &&
                    item.query,
            )
            .map((item) => ({
                id: item.id as string,
                name: item.name as string,
                query: normalizeQuery(item.query, useCase),
            }));
    } catch {
        return [];
    }
}

/**
 * Monitoring vocabulary for the studio chrome. Domain nouns stay domain-aware
 * (units vs rooms); the surrounding language follows standard observability
 * practice: signals, lookback, granularity, baseline, anomalies, projection.
 */
export const ANALYTICS_COPY = {
    signals: "Signals",
    lookback: "Lookback",
    granularity: "Granularity",
    chart: "Chart",
    baseline: "Baseline",
    observed: "Observed",
    interpretation: "Interpretation",
    anomalies: "Anomalies",
    projection: "Projection",
    investigator: "Event inspector",
    ask: "Quick query",
} as const;

const QUESTION_METRICS: { pattern: RegExp; metric: AnalyticsSeriesKey }[] = [
    { pattern: /\bdenied|refus|blocked|reject/, metric: "denied_passages" },
    { pattern: /\ballowed|approved|granted/, metric: "allowed_passages" },
    { pattern: /\bcheckpoint|decision|gate event|access event/, metric: "checkpoint_events" },
    { pattern: /\bstay|visit session|check[- ]?in/, metric: "visit_sessions" },
    { pattern: /\binvitation|authori[sz]ation/, metric: "visit_authorizations" },
    { pattern: /\bvisitor|guest pass/, metric: "visit_guests" },
    { pattern: /\brelationship|lease|tenanc|occupanc|resident|tenant/, metric: "relationships" },
    { pattern: /\bpeople|person|party|directory/, metric: "parties" },
    { pattern: /\bplace|unit|room|building|space|inventory|property/, metric: "places" },
];

export interface ParsedQuestion {
    query: AnalyticsQuery;
    /** What the studio understood, shown beside the answer so it is auditable. */
    note: string;
}

/**
 * Rule-based reading of the operator's question: match signals, a lookback and
 * a granularity, then say what was understood. No model is applied, so the
 * studio can offer plain language without pretending to reason.
 */
export function interpretQuestion(
    text: string,
    current: AnalyticsQuery,
    useCase: string | null | undefined,
): ParsedQuestion | null {
    const value = text.trim().toLowerCase();
    if (value.length < 3) return null;

    const matched = QUESTION_METRICS.filter((entry) => entry.pattern.test(value)).map(
        (entry) => entry.metric,
    );
    // "Denied decisions" names a decision outcome, not the whole decision stream:
    // the specific outcome wins over the parent metric.
    const metrics = matched.includes("denied_passages") || matched.includes("allowed_passages")
        ? matched.filter((metric) => metric !== "checkpoint_events")
        : matched;
    const lookback = /\b90\b|quarter|three months/.test(value)
        ? 90
        : /\b30\b|month/.test(value)
            ? 30
            : /\b7\b|week/.test(value)
                ? 7
                : /\b14\b|fortnight/.test(value)
                    ? 14
                    : null;
    const bucket: AnalyticsBucket | null = /\bweekly|by week|per week/.test(value)
        ? "week"
        : /\bdaily|by day|per day/.test(value)
            ? "day"
            : null;
    const chart: AnalyticsChartKind | null = /\bbar\b/.test(value)
        ? "bar"
        : /\barea\b/.test(value)
            ? "area"
            : /\bline\b|\btrend\b/.test(value)
                ? "line"
                : null;

    if (!metrics.length && lookback === null && bucket === null && chart === null) {
        return null;
    }

    const unique = Array.from(new Set(metrics)).slice(0, MAX_METRICS);
    const query = normalizeQuery(
        {
            metrics: unique.length ? unique : current.metrics,
            range: lookback ?? current.range,
            bucket: bucket ?? current.bucket,
            chart: chart ?? current.chart,
        },
        useCase,
    );

    const parts: string[] = [];
    if (unique.length) {
        parts.push(
            `${unique.length} signal${unique.length === 1 ? "" : "s"} (${unique
                .map((metric) => seriesMetaFor(metric, useCase).label)
                .join(", ")})`,
        );
    }
    parts.push(`${query.range}-day lookback`);
    parts.push(`grouped by ${query.bucket}`);
    return { query, note: `Read as ${parts.join(", ")}.` };
}

/** `High · 92%` — confidence is shown as a band plus the raw number. */
export function confidenceLabel(value: number): string {
    const percent = Math.round(Math.max(0, Math.min(1, value)) * 100);
    if (percent >= 80) return `High confidence · ${percent}%`;
    if (percent >= 60) return `Medium confidence · ${percent}%`;
    return `Low confidence · ${percent}%`;
}

export function confidencePercent(value: number): number {
    return Math.round(Math.max(0, Math.min(1, value)) * 100);
}

export type InsightTone = "danger" | "warning" | "info" | "success";

export function insightTone(severity: string): InsightTone {
    switch (severity) {
        case "critical":
            return "danger";
        case "warning":
            return "warning";
        case "positive":
            return "success";
        default:
            return "info";
    }
}

export interface ForecastRow {
    date: string;
    label: string;
    observed: number | null;
    forecast: number | null;
    band: [number, number] | null;
}

/**
 * Join the observed days and the projection into one chart row set. The last
 * observed day also carries the projection so the dashed line starts where the
 * facts end, never before.
 */
export function mergeForecast(
    observed: { metric: string; date: string; value: number }[],
    forecast: { metric: string; date: string; value: number; lower: number; upper: number }[],
    metric: string,
): ForecastRow[] {
    const rows: ForecastRow[] = observed
        .filter((point) => point.metric === metric)
        .map((point) => ({
            date: point.date,
            label: formatBucketLabel(point.date, "day"),
            observed: point.value,
            forecast: null,
            band: null,
        }))
        .sort((left, right) => left.date.localeCompare(right.date));

    const projected = forecast
        .filter((point) => point.metric === metric)
        .sort((left, right) => left.date.localeCompare(right.date));
    if (!rows.length || !projected.length) return rows;

    rows[rows.length - 1].forecast = rows[rows.length - 1].observed;
    for (const point of projected) {
        rows.push({
            date: point.date,
            label: formatBucketLabel(point.date, "day"),
            observed: null,
            forecast: point.value,
            band: [point.lower, point.upper],
        });
    }
    return rows;
}

/** Anomalies of one signal, keyed by day, for chart pins. */
export function anomalyIndex(
    anomalies: { metric: string; date: string; value: number; z_score: number }[],
    metric: string,
) {
    const index = new Map<string, { value: number; z_score: number }>();
    for (const anomaly of anomalies) {
        if (anomaly.metric !== metric) continue;
        index.set(anomaly.date, { value: anomaly.value, z_score: anomaly.z_score });
    }
    return index;
}
