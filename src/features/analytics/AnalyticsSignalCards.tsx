"use client";

import { AlertTriangle, ArrowUpRight, ArrowDownRight } from "lucide-react";

import { cn } from "@/lib/utils";
import type { AnalyticsQueryPoint } from "@/types";
import {
    formatCount,
    seriesMetaFor,
    type AnalyticsMetricSummary,
    type AnalyticsQuery,
    type AnalyticsSeriesKey,
} from "./lib";

function Sparkline({
    points,
    metric,
    color,
}: {
    points: AnalyticsQueryPoint[];
    metric: string;
    color: string;
}) {
    const values = points.map((point) => point.values[metric] ?? 0);
    if (values.length < 2) return null;
    const max = Math.max(...values, 1);
    const step = 100 / (values.length - 1);
    const path = values
        .map((value, index) => {
            const x = index * step;
            const y = 28 - (value / max) * 24;
            return `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
        })
        .join(" ");

    return (
        <svg
            viewBox="0 0 100 32"
            preserveAspectRatio="none"
            className="h-6 w-full"
            aria-hidden
        >
            <path d={path} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" />
        </svg>
    );
}

/**
 * The KPI row: observed facts only. Solid styling, no insight accent — the
 * interpretation lives in the briefing above, so the two never blur together.
 */
export function AnalyticsSignalCards({
    query,
    useCase,
    summaries,
    points,
    baselineTotals,
    anomalyCounts,
    isLoading,
    onInvestigate,
}: {
    query: AnalyticsQuery;
    useCase: string;
    summaries: AnalyticsMetricSummary[];
    points: AnalyticsQueryPoint[];
    baselineTotals: Record<string, number>;
    anomalyCounts: Record<string, number>;
    isLoading: boolean;
    onInvestigate: (metric: AnalyticsSeriesKey) => void;
}) {
    return (
        <section aria-label="Observed signals">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
                Observed · {query.range}-day lookback
            </p>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {summaries.map((summary) => {
                    const meta = seriesMetaFor(summary.key, useCase);
                    const baseline = baselineTotals[summary.key] ?? 0;
                    const delta =
                        baseline > 0
                            ? Math.round(((summary.total - baseline) / baseline) * 100)
                            : null;
                    const anomalies = anomalyCounts[summary.key] ?? 0;
                    return (
                        <li
                            key={summary.key}
                            className="min-w-0 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3.5 py-3"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <p className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-[var(--vms-ink-muted)]">
                                    <span
                                        aria-hidden
                                        className="h-2 w-2 shrink-0 rounded-full"
                                        style={{ background: summary.color }}
                                    />
                                    <span className="truncate">{summary.label}</span>
                                </p>
                                {anomalies > 0 ? (
                                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--vms-warning-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--vms-warning)]">
                                        <AlertTriangle className="h-3 w-3" aria-hidden />
                                        {anomalies}
                                    </span>
                                ) : null}
                            </div>

                            <p className="mt-1 text-2xl font-semibold leading-7 tracking-[-0.02em] tabular-nums text-[var(--vms-ink)]">
                                {isLoading ? "—" : formatCount(summary.total)}
                            </p>

                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--vms-ink-muted)]">
                                <span>{summary.average.toFixed(1)}/day</span>
                                {summary.peak ? (
                                    <span>
                                        peak {formatCount(summary.peak.value)} · {summary.peak.label}
                                    </span>
                                ) : null}
                                {delta === null ? (
                                    <span>baseline has no records</span>
                                ) : (
                                    <span
                                        className={cn(
                                            "inline-flex items-center gap-0.5 font-semibold tabular-nums",
                                            delta > 0
                                                ? "text-[var(--vms-ink)]"
                                                : "text-[var(--vms-ink-muted)]",
                                        )}
                                    >
                                        {delta > 0 ? (
                                            <ArrowUpRight className="h-3 w-3" aria-hidden />
                                        ) : (
                                            <ArrowDownRight className="h-3 w-3" aria-hidden />
                                        )}
                                        {delta > 0 ? "+" : ""}
                                        {delta}% vs baseline
                                    </span>
                                )}
                            </div>

                            <div className="mt-1.5">
                                <Sparkline points={points} metric={summary.key} color={meta.color} />
                            </div>

                            <div className="mt-1 flex items-center justify-between gap-2 border-t border-[var(--vms-line)] pt-1.5">
                                <span className="text-[10px] text-[var(--vms-ink-muted)]">
                                    {anomalies > 0
                                        ? `${anomalies} finding${anomalies === 1 ? "" : "s"}`
                                        : "inside baseline"}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => onInvestigate(summary.key)}
                                    className="text-[10px] font-semibold text-[var(--vms-focus)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                                >
                                    Inspect events
                                </button>
                            </div>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
