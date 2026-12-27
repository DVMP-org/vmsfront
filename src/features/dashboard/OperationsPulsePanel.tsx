"use client";

import { useId, useMemo, useState } from "react";
import {
    Area,
    Bar,
    CartesianGrid,
    ComposedChart,
    Line,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";
import type { AnalyticsSummary } from "@/types";
import { PanelState, ReportPanel } from "./DashboardPrimitives";
import {
    RESOURCE_KEYS,
    buildResourceSeries,
    resourceCopy,
    type DashboardRange,
    type ResourceKey,
} from "./domain-resources";

const numberFormatter = new Intl.NumberFormat();
const formatNumber = (value?: number) => numberFormatter.format(value ?? 0);

const SERIES_STYLE: Record<ResourceKey, { color: string }> = {
    places: { color: "var(--vms-data-primary)" },
    parties: { color: "var(--vms-data-secondary)" },
    relationships: { color: "var(--vms-info)" },
    invitations: { color: "var(--vms-warning)" },
    visitors: { color: "var(--vms-active-accent)" },
    sessions: { color: "var(--vms-success)" },
    decisions: { color: "var(--vms-danger)" },
};

type TooltipEntry = { dataKey?: string | number; name?: string; value?: number; color?: string };

function ResourceTooltip({
    active,
    payload,
    label,
}: {
    active?: boolean;
    payload?: TooltipEntry[];
    label?: string;
}) {
    if (!active || !payload?.length) return null;

    return (
        <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 py-2 text-xs shadow-[var(--vms-shadow-raised)]">
            <p className="mb-2 font-semibold text-[var(--vms-ink)]">{label}</p>
            <div className="space-y-1.5">
                {payload.map((entry) => (
                    <div
                        key={String(entry.dataKey)}
                        className="flex min-w-36 items-center justify-between gap-5"
                    >
                        <span className="flex items-center gap-2 text-[var(--vms-ink-muted)]">
                            <span
                                aria-hidden
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: entry.color }}
                            />
                            {entry.name}
                        </span>
                        <span className="font-semibold tabular-nums text-[var(--vms-ink)]">
                            {formatNumber(entry.value)}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

/**
 * The dashboard's wide resource chart.
 *
 * One composition answers "how are the property's resources moving?" for the
 * active domain: Places, relationships, invitations, visitors and checkpoints share a period,
 * a legend and a tooltip, and the operator can switch any lens off. Vocabulary
 * uses domain terminology for relationships while the underlying records stay
 * canonical and operational series remain separate.
 */
export function OperationsPulsePanel({
    analytics,
    range = 14,
    onRangeChange,
    useCase,
    isLoading,
    isError,
    isFetching,
    onRetry,
    className,
}: {
    analytics?: AnalyticsSummary;
    /** Reporting window; defaults to the dashboard's standard 14 days. */
    range?: DashboardRange;
    /** Renders the compact period control when the page has no filter row. */
    onRangeChange?: (range: DashboardRange) => void;
    useCase: string;
    isLoading: boolean;
    isError: boolean;
    isFetching: boolean;
    onRetry: () => void;
    className?: string;
}) {
    const areaId = `resource-pulse-${useId().replaceAll(":", "")}`;
    const [active, setActive] = useState<Record<ResourceKey, boolean>>({
        places: true,
        parties: true,
        relationships: true,
        invitations: true,
        visitors: true,
        sessions: true,
        decisions: true,
    });
    const [showData, setShowData] = useState(false);

    const series = useMemo(
        () => buildResourceSeries(analytics, range),
        [analytics, range],
    );
    const copy = resourceCopy(useCase);
    const enabled = RESOURCE_KEYS.filter((key) => active[key]);
    const totalAllowed = series.reduce((sum, point) => sum + point.allowed, 0);
    const totalDenied = series.reduce((sum, point) => sum + point.denied, 0);

    function toggle(key: ResourceKey) {
        setActive((current) => {
            const next = { ...current, [key]: !current[key] };
            // Keep at least one lens plotted so the panel never becomes blank.
            return RESOURCE_KEYS.some((resource) => next[resource]) ? next : current;
        });
    }

    const hasActivity = series.some(
        (point) =>
            point.places > 0 ||
            point.parties > 0 ||
            point.relationships > 0 ||
            point.invitations > 0 ||
            point.visitors > 0 ||
            point.sessions > 0 ||
            point.decisions > 0,
    );

    return (
        <ReportPanel
            className={className}
            title="Resource pulse"
            description={`${copy.caption} over the last ${range} reporting days.`}
            action={
                onRangeChange ? (
                    <div
                        role="group"
                        aria-label="Reporting period"
                        className="flex items-center gap-0.5 rounded-full border border-[var(--vms-line)] bg-[var(--vms-surface)] p-0.5"
                    >
                        {([7, 14, 30] as DashboardRange[]).map((value) => (
                            <button
                                key={value}
                                type="button"
                                onClick={() => onRangeChange(value)}
                                aria-pressed={range === value}
                                className={cn(
                                    "min-h-7 rounded-full px-2.5 text-[11px] font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]",
                                    range === value
                                        ? "bg-[var(--vms-coral-soft)] text-[var(--vms-focus)]"
                                        : "text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]",
                                )}
                            >
                                {value}d
                            </button>
                        ))}
                    </div>
                ) : (
                    <span className="text-[11px] text-[var(--vms-ink-muted)]">
                        {series.length ? `${series.length} recorded days` : "No recorded days"}
                    </span>
                )
            }
        >
            {isLoading ? (
                <PanelState
                    kind="loading"
                    title="Loading resource pulse"
                    description="Preparing occupancy, invitation, visitor and checkpoint activity for this property."
                />
            ) : isError ? (
                <PanelState
                    kind="error"
                    title="Resource pulse unavailable"
                    description="The dashboard totals remain available. Retry the resource overview without leaving this page."
                    onRetry={onRetry}
                    isRetrying={isFetching}
                />
            ) : !hasActivity ? (
                <PanelState
                    kind="empty"
                    title="No operational activity in this period"
                    description="Places, relationships, invitations, visitor passes and checkpoint events appear after they are recorded."
                />
            ) : (
                <>
                    <div className="flex flex-wrap items-center gap-1.5 px-4 pt-3 sm:px-5">
                        <span className="sr-only" id={`${areaId}-series-label`}>
                            Chart series
                        </span>
                        {RESOURCE_KEYS.map((key) => {
                            const on = active[key];
                            const style = SERIES_STYLE[key];
                            return (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => toggle(key)}
                                    aria-pressed={on}
                                    className={cn(
                                        "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] focus-visible:ring-offset-2",
                                        on
                                            ? "border-[var(--vms-line-strong)] bg-[var(--vms-surface)] text-[var(--vms-ink)]"
                                            : "border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]",
                                    )}
                                >
                                    <span
                                        aria-hidden
                                        className={cn("h-2 w-2 rounded-full", on ? "opacity-100" : "opacity-40")}
                                        style={{ background: style.color }}
                                    />
                                    {copy[key]}
                                </button>
                            );
                        })}
                    </div>

                    <div
                        role="img"
                        aria-label={`Resource chart for ${series.length} days: ${enabled
                            .map((key) => copy[key])
                            .join(", ")}`}
                        className="h-56 w-full px-2 pt-2"
                    >
                        <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart
                                data={series}
                                margin={{ top: 4, right: 12, bottom: 0, left: -18 }}
                                accessibilityLayer
                            >
                                <defs>
                                    <linearGradient id={areaId} x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="var(--vms-data-primary)" stopOpacity={0.2} />
                                        <stop offset="100%" stopColor="var(--vms-data-primary)" stopOpacity={0.02} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid
                                    strokeDasharray="3 4"
                                    vertical={false}
                                    stroke="var(--vms-line)"
                                />
                                <XAxis
                                    dataKey="label"
                                    tickLine={false}
                                    axisLine={false}
                                    interval="preserveStartEnd"
                                    minTickGap={24}
                                    tick={{ fontSize: 11, fill: "var(--vms-ink-muted)" }}
                                />
                                <YAxis
                                    allowDecimals={false}
                                    tickLine={false}
                                    axisLine={false}
                                    width={46}
                                    tick={{ fontSize: 11, fill: "var(--vms-ink-muted)" }}
                                />
                                <Tooltip
                                    content={<ResourceTooltip />}
                                    cursor={{ stroke: "var(--vms-line-strong)", strokeDasharray: "3 3" }}
                                />
                                {active.places ? (
                                    <Area
                                        type="monotone"
                                        dataKey="places"
                                        name={copy.places}
                                        stroke="var(--vms-data-primary)"
                                        strokeWidth={2}
                                        fill={`url(#${areaId})`}
                                        dot={false}
                                        activeDot={{ r: 3 }}
                                    />
                                ) : null}
                                {active.parties ? (
                                    <Line
                                        type="monotone"
                                        dataKey="parties"
                                        name={copy.parties}
                                        stroke="var(--vms-data-secondary)"
                                        strokeWidth={2}
                                        dot={false}
                                        activeDot={{ r: 3 }}
                                    />
                                ) : null}
                                {active.relationships ? (
                                    <Bar
                                        dataKey="relationships"
                                        name={copy.relationships}
                                        fill="var(--vms-info)"
                                        radius={[3, 3, 0, 0]}
                                        maxBarSize={14}
                                    />
                                ) : null}
                                {active.invitations ? (
                                    <Line type="monotone" dataKey="invitations" name={copy.invitations} stroke="var(--vms-warning)" strokeWidth={2} strokeDasharray="4 3" dot={false} activeDot={{ r: 3 }} />
                                ) : null}
                                {active.visitors ? (
                                    <Line type="monotone" dataKey="visitors" name={copy.visitors} stroke="var(--vms-active-accent)" strokeWidth={2} dot={false} activeDot={{ r: 3 }} />
                                ) : null}
                                {active.sessions ? (
                                    <Line
                                        type="monotone"
                                        dataKey="sessions"
                                        name={copy.sessions}
                                        stroke="var(--vms-success)"
                                        strokeWidth={2}
                                        dot={false}
                                        activeDot={{ r: 3 }}
                                    />
                                ) : null}
                                {active.decisions ? (
                                    <Line
                                        type="monotone"
                                        dataKey="decisions"
                                        name={copy.decisions}
                                        stroke="var(--vms-danger)"
                                        strokeWidth={2}
                                        strokeDasharray="5 4"
                                        dot={false}
                                        activeDot={{ r: 3 }}
                                    />
                                ) : null}
                            </ComposedChart>
                        </ResponsiveContainer>
                    </div>

                    <div className="border-t border-[var(--vms-line)] px-4 py-3 sm:px-5">
                        <button
                            type="button"
                            onClick={() => setShowData((current) => !current)}
                            aria-expanded={showData}
                            aria-controls={`${areaId}-data`}
                            className="min-h-10 rounded-[var(--vms-radius-control)] px-2 text-sm font-semibold text-[var(--vms-focus)] hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                        >
                            {showData ? "Hide data" : "View data"}
                        </button>
                        <div id={`${areaId}-data`} hidden={!showData} className="mt-3">
                            <div className="overflow-x-auto rounded-[var(--vms-radius-control)] border border-[var(--vms-line)]">
                                <table
                                    aria-label="Daily resource activity"
                                    className="w-full min-w-max border-collapse text-left text-sm"
                                >
                                    <thead className="bg-[var(--vms-surface-subtle)] text-xs text-[var(--vms-ink-muted)]">
                                        <tr>
                                            <th scope="col" className="px-3 py-2 font-semibold">Date</th>
                                            {enabled.map((key) => (
                                                <th key={key} scope="col" className="px-3 py-2 text-right font-semibold">
                                                    {copy[key]}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--vms-line)] text-[var(--vms-ink)]">
                                        {series.map((point) => (
                                            <tr key={point.date}>
                                                <th scope="row" className="whitespace-nowrap px-3 py-2 font-medium">
                                                    {point.label}
                                                </th>
                                                {enabled.map((key) => (
                                                    <td key={key} className="px-3 py-2 text-right tabular-nums">
                                                        {formatNumber(point[key])}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <p className="border-t border-[var(--vms-line)] px-4 py-2.5 text-xs text-[var(--vms-ink-muted)] sm:px-5">
                        <strong className="font-semibold text-[var(--vms-ink)]">
                            {formatNumber(totalAllowed)} allowed
                        </strong>{" "}
                        and{" "}
                        <strong className="font-semibold text-[var(--vms-ink)]">
                            {formatNumber(totalDenied)} denied
                        </strong>{" "}
                        checkpoint decisions in the selected period.{" "}
                        <Link
                            href="/admin/analytics"
                            className="inline-flex items-center gap-1 font-semibold text-[var(--vms-focus)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] focus-visible:ring-offset-2"
                        >
                            Open analytics
                            <ArrowUpRight className="h-3 w-3" aria-hidden />
                        </Link>
                    </p>
                </>
            )}
        </ReportPanel>
    );
}
