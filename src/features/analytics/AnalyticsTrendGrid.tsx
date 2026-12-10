"use client";

import { useMemo, useState } from "react";
import {
    Area,
    Bar,
    CartesianGrid,
    ComposedChart,
    Line,
    ReferenceDot,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

import { cn } from "@/lib/utils";
import { ReportPanel, PanelState } from "@/features/dashboard/DashboardPrimitives";
import type {
    AnalyticsAnomalyPoint,
    AnalyticsForecastPoint,
    AnalyticsObservedPoint,
    AnalyticsQueryPoint,
} from "@/types";
import {
    ANALYTICS_COPY,
    anomalyIndex,
    formatCount,
    mergeForecast,
    seriesMetaFor,
    type AnalyticsChartPoint,
    type AnalyticsQuery,
    type AnalyticsSeriesKey,
} from "./lib";

type TooltipEntry = {
    dataKey?: string | number;
    name?: string;
    value?: number | [number, number] | null;
    color?: string;
};

function ChartTooltip({
    active,
    payload,
    label,
    extra,
}: {
    active?: boolean;
    payload?: TooltipEntry[];
    label?: string;
    extra?: string;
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
                            {Array.isArray(entry.value)
                                ? `${entry.value[0]}–${entry.value[1]}`
                                : formatCount(entry.value ?? 0)}
                        </span>
                    </div>
                ))}
            </div>
            {extra ? (
                <p className="mt-2 border-t border-[var(--vms-line)] pt-1.5 text-[10px] text-[var(--vms-insight)]">
                    {extra}
                </p>
            ) : null}
        </div>
    );
}

const AXIS_TICK = { fontSize: 11, fill: "var(--vms-ink-muted)" };

/**
 * Observed trend: solid marks only. Anomalies appear as interpretation pins in
 * the insight accent, so a fact and a finding are never the same colour.
 */
function ObservedTrendPanel({
    query,
    useCase,
    points,
    anomalies,
    selectedDate,
    onSelect,
}: {
    query: AnalyticsQuery;
    useCase: string;
    points: AnalyticsChartPoint[];
    anomalies: AnalyticsAnomalyPoint[];
    selectedDate: string | null;
    onSelect: (date: string) => void;
}) {
    const series = query.metrics.map((key) => seriesMetaFor(key, useCase));
    const pins = useMemo(() => {
        if (query.bucket !== "day") return [];
        const labels = new Map(points.map((point) => [point.date, point.label]));
        return anomalies
            .filter((anomaly) => query.metrics.includes(anomaly.metric as AnalyticsSeriesKey))
            .slice(0, 8)
            .flatMap((anomaly) => {
                const label = labels.get(anomaly.date);
                return label ? [{ ...anomaly, label }] : [];
            });
    }, [anomalies, points, query.bucket, query.metrics]);

    return (
        <ReportPanel
            dense
            eyebrow={ANALYTICS_COPY.observed}
            title="Signal trend"
            description={`${points.length} ${query.bucket}${points.length === 1 ? "" : "s"} of recorded activity. Solid marks are facts; violet pins are findings.`}
            action={
                <span className="text-[11px] text-[var(--vms-ink-muted)]">
                    {series.length} signal{series.length === 1 ? "" : "s"} · {query.chart}
                </span>
            }
        >
            {!points.length ? (
                <PanelState
                    kind="empty"
                    title="No activity in this lookback"
                    description="Widen the lookback or add another signal. Days appear once records exist."
                />
            ) : (
                <>
                    <div
                        role="img"
                        aria-label={`Trend of ${series.map((item) => item.label).join(", ")} across ${points.length} ${query.bucket}s`}
                        className="h-56 w-full px-2 pt-2"
                    >
                        <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart
                                data={points}
                                margin={{ top: 4, right: 12, bottom: 0, left: -18 }}
                                accessibilityLayer
                                className="cursor-pointer"
                                onClick={(state: { activeLabel?: string | number } | undefined) => {
                                    const label = state?.activeLabel;
                                    if (label == null) return;
                                    const point = points.find((item) => item.label === label);
                                    if (point) onSelect(point.date);
                                }}
                            >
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
                                    tick={AXIS_TICK}
                                />
                                <YAxis
                                    allowDecimals={false}
                                    tickLine={false}
                                    axisLine={false}
                                    width={46}
                                    tick={AXIS_TICK}
                                />
                                <Tooltip
                                    content={<ChartTooltip />}
                                    cursor={{ stroke: "var(--vms-line-strong)", strokeDasharray: "3 3" }}
                                />
                                {series.map((meta) => {
                                    const dataKey = `values.${meta.key}`;
                                    if (query.chart === "bar") {
                                        return (
                                            <Bar
                                                key={meta.key}
                                                dataKey={dataKey}
                                                name={meta.label}
                                                fill={meta.color}
                                                radius={[3, 3, 0, 0]}
                                                maxBarSize={16}
                                            />
                                        );
                                    }
                                    if (query.chart === "area") {
                                        return (
                                            <Area
                                                key={meta.key}
                                                type="monotone"
                                                dataKey={dataKey}
                                                name={meta.label}
                                                stroke={meta.color}
                                                strokeWidth={2}
                                                fill={meta.color}
                                                fillOpacity={0.12}
                                                dot={false}
                                                activeDot={{ r: 3 }}
                                            />
                                        );
                                    }
                                    return (
                                        <Line
                                            key={meta.key}
                                            type="monotone"
                                            dataKey={dataKey}
                                            name={meta.label}
                                            stroke={meta.color}
                                            strokeWidth={2}
                                            dot={false}
                                            activeDot={{ r: 3 }}
                                        />
                                    );
                                })}
                                {pins.map((pin) => (
                                    <ReferenceDot
                                        key={`${pin.metric}-${pin.date}`}
                                        x={pin.label}
                                        y={pin.value}
                                        r={4}
                                        fill="var(--vms-insight)"
                                        stroke="var(--vms-surface)"
                                        strokeWidth={2}
                                        ifOverflow="extendDomain"
                                    />
                                ))}
                            </ComposedChart>
                        </ResponsiveContainer>
                    </div>

                    <ul className="grid gap-px border-t border-[var(--vms-line)] bg-[var(--vms-line)] sm:grid-cols-2 xl:grid-cols-4">
                        {series.map((meta) => {
                            const total = points.reduce(
                                (sum, point) => sum + (point.values[meta.key] ?? 0),
                                0,
                            );
                            const metricPins = pins.filter((pin) => pin.metric === meta.key);
                            return (
                                <li key={meta.key} className="min-w-0 bg-[var(--vms-surface)] px-3.5 py-1.5">
                                    <p className="flex items-center gap-1.5 text-[11px] text-[var(--vms-ink-muted)]">
                                        <span
                                            aria-hidden
                                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                                            style={{ background: meta.color }}
                                        />
                                        <span className="truncate">{meta.label}</span>
                                    </p>
                                    <p className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--vms-ink)]">
                                        {formatCount(total)}
                                        {metricPins.length ? (
                                            <span className="ml-2 text-[10px] font-semibold text-[var(--vms-insight)]">
                                                {metricPins.length} finding{metricPins.length === 1 ? "" : "s"}
                                            </span>
                                        ) : null}
                                    </p>
                                </li>
                            );
                        })}
                    </ul>
                    {selectedDate ? (
                        <p className="border-t border-[var(--vms-line)] px-3.5 py-1.5 text-[11px] text-[var(--vms-ink-muted)]">
                            Inspecting {selectedDate}. The event list beside the breakdown shows
                            the records behind it.
                        </p>
                    ) : null}
                </>
            )}
        </ReportPanel>
    );
}

/**
 * Projection: observed marks stay solid, the projection is dashed and the
 * confidence band is translucent, so an estimate can never be read as history.
 */
function ProjectionPanel({
    useCase,
    metrics,
    focusedMetric,
    onFocus,
    observed,
    forecast,
    isLoading,
}: {
    useCase: string;
    metrics: AnalyticsSeriesKey[];
    focusedMetric: AnalyticsSeriesKey;
    onFocus: (metric: AnalyticsSeriesKey) => void;
    observed: AnalyticsObservedPoint[];
    forecast: AnalyticsForecastPoint[];
    isLoading: boolean;
}) {
    const rows = useMemo(
        () => mergeForecast(observed, forecast, focusedMetric),
        [observed, forecast, focusedMetric],
    );
    const meta = seriesMetaFor(focusedMetric, useCase);
    const hasProjection = rows.some((row) => row.forecast !== null && row.observed === null);

    return (
        <ReportPanel
            dense
            eyebrow={ANALYTICS_COPY.projection}
            title="Projected signal"
            description="Linear projection from the last recorded days with an 80% band. Planning aid, not a guarantee."
            action={
                <div
                    role="group"
                    aria-label="Projected signal"
                    className="flex flex-wrap items-center gap-0.5 rounded-full border border-[var(--vms-line)] bg-[var(--vms-surface)] p-0.5"
                >
                    {metrics.map((metric) => (
                        <button
                            key={metric}
                            type="button"
                            onClick={() => onFocus(metric)}
                            aria-pressed={metric === focusedMetric}
                            className={cn(
                                "min-h-7 rounded-full px-2 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]",
                                metric === focusedMetric
                                    ? "bg-[var(--vms-coral-soft)] text-[var(--vms-focus)]"
                                    : "text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]",
                            )}
                        >
                            {seriesMetaFor(metric, useCase).label}
                        </button>
                    ))}
                </div>
            }
        >
            {isLoading ? (
                <PanelState
                    compact
                    kind="loading"
                    title="Projecting the signal"
                    description="Fitting the recent trend."
                />
            ) : !hasProjection ? (
                <PanelState
                    compact
                    kind="empty"
                    title="Not enough recorded days"
                    description="A projection needs at least five days with activity in the lookback."
                />
            ) : (
                <>
                    <div
                        role="img"
                        aria-label={`Projection of ${meta.label} for the next ${forecast.filter((point) => point.metric === focusedMetric).length} days`}
                        className="h-52 w-full px-2 pt-2"
                    >
                        <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart
                                data={rows}
                                margin={{ top: 4, right: 12, bottom: 0, left: -18 }}
                                accessibilityLayer
                            >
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
                                    minTickGap={20}
                                    tick={AXIS_TICK}
                                />
                                <YAxis
                                    allowDecimals={false}
                                    tickLine={false}
                                    axisLine={false}
                                    width={46}
                                    tick={AXIS_TICK}
                                />
                                <Tooltip content={<ChartTooltip extra="Violet is projection." />} />
                                <Area
                                    dataKey="band"
                                    name="80% band"
                                    stroke="none"
                                    fill="var(--vms-insight)"
                                    fillOpacity={0.14}
                                    isAnimationActive={false}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="observed"
                                    name={meta.label}
                                    stroke={meta.color}
                                    strokeWidth={2}
                                    dot={false}
                                    connectNulls={false}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="forecast"
                                    name="Projected"
                                    stroke="var(--vms-insight)"
                                    strokeWidth={2}
                                    strokeDasharray="5 4"
                                    dot={false}
                                    connectNulls
                                />
                            </ComposedChart>
                        </ResponsiveContainer>
                    </div>
                    <p className="border-t border-[var(--vms-line)] px-3.5 py-2 text-[11px] leading-4 text-[var(--vms-ink-muted)]">
                        Solid {meta.label.toLowerCase()} are recorded. The dashed line and
                        shaded band are the projection and its uncertainty.
                    </p>
                </>
            )}
        </ReportPanel>
    );
}

/** Middle tier: observed trend plus the projection for one focused signal. */
export function AnalyticsTrendGrid({
    query,
    useCase,
    points,
    anomalies,
    observed,
    forecast,
    focusedMetric,
    onFocus,
    selectedDate,
    onSelect,
    isLoading,
}: {
    query: AnalyticsQuery;
    useCase: string;
    points: AnalyticsChartPoint[];
    anomalies: AnalyticsAnomalyPoint[];
    observed: AnalyticsObservedPoint[];
    forecast: AnalyticsForecastPoint[];
    focusedMetric: AnalyticsSeriesKey;
    onFocus: (metric: AnalyticsSeriesKey) => void;
    selectedDate: string | null;
    onSelect: (date: string) => void;
    isLoading: boolean;
}) {
    return (
        <div className="grid gap-3 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <ObservedTrendPanel
                query={query}
                useCase={useCase}
                points={points}
                anomalies={anomalies}
                selectedDate={selectedDate}
                onSelect={onSelect}
            />
            <ProjectionPanel
                useCase={useCase}
                metrics={query.metrics}
                focusedMetric={focusedMetric}
                onFocus={onFocus}
                observed={observed}
                forecast={forecast}
                isLoading={isLoading}
            />
        </div>
    );
}
