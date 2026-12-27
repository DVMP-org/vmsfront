"use client";

import { ArrowUpRight, AlertTriangle, Search } from "lucide-react";

import { cn } from "@/lib/utils";
import { ReportPanel, PanelState } from "@/features/dashboard/DashboardPrimitives";
import type { AnalyticsAnomalyPoint, AnalyticsQueryPoint } from "@/types";
import {
    formatCount,
    seriesMetaFor,
    type AnalyticsMetricSummary,
    type AnalyticsSeriesKey,
} from "./lib";

function MiniBars({
    points,
    metric,
    color,
}: {
    points: AnalyticsQueryPoint[];
    metric: string;
    color: string;
}) {
    const values = points.map((point) => point.values[metric] ?? 0);
    const max = Math.max(...values, 1);
    if (!values.length) return null;
    return (
        <span className="flex h-6 items-end gap-0.5" aria-hidden>
            {values.slice(-16).map((value, index) => (
                <span
                    key={`${metric}-${index}`}
                    className="w-1 rounded-sm"
                    style={{
                        height: `${Math.max(2, (value / max) * 24)}px`,
                        background: color,
                        opacity: value > 0 ? 1 : 0.25,
                    }}
                />
            ))}
        </span>
    );
}

/**
 * Bottom tier: the per-signal breakdown an operator uses to verify a finding.
 * Dense and muted by default; the row belonging to the selected insight is
 * lifted, so a card at the top always points at a row down here.
 */
export function AnalyticsBreakdown({
    useCase,
    summaries,
    points,
    baselineTotals,
    anomalies,
    highlightMetric,
    recordedDays,
    lookbackDays,
    onInvestigate,
}: {
    useCase: string;
    summaries: AnalyticsMetricSummary[];
    points: AnalyticsQueryPoint[];
    baselineTotals: Record<string, number>;
    anomalies: AnalyticsAnomalyPoint[];
    highlightMetric: AnalyticsSeriesKey | null;
    recordedDays: number;
    lookbackDays: number;
    onInvestigate: (metric: AnalyticsSeriesKey) => void;
}) {
    return (
        <ReportPanel
            dense
            eyebrow="Verification"
            title="Signal breakdown"
            description="Every selected signal with its window total, baseline movement and findings. Open a row to inspect the records."
            action={
                <span className="text-[11px] text-[var(--vms-ink-muted)]">
                    {recordedDays}/{lookbackDays} days with data
                </span>
            }
        >
            {!summaries.length ? (
                <PanelState
                    compact
                    kind="empty"
                    title="No signals selected"
                    description="Add a signal above to see its window total and baseline movement."
                />
            ) : (
                <div
                    role="region"
                    aria-label="Signal breakdown table"
                    tabIndex={0}
                    className="overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)]"
                >
                <table className="w-full min-w-[520px] text-left text-sm">
                    <caption className="sr-only">
                        Selected signals with totals, baseline movement and findings
                    </caption>
                    <thead className="bg-[var(--vms-surface-subtle)] text-[10px] uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
                        <tr>
                            <th scope="col" className="px-3.5 py-1.5 font-semibold">
                                Signal
                            </th>
                            <th scope="col" className="px-3 py-1.5 text-right font-semibold">
                                Window
                            </th>
                            <th scope="col" className="px-3 py-1.5 text-right font-semibold">
                                vs baseline
                            </th>
                            <th scope="col" className="px-3 py-1.5 text-right font-semibold">
                                Findings
                            </th>
                            <th scope="col" className="px-3 py-1.5 text-right font-semibold">
                                <span className="sr-only">Inspect</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {summaries.map((summary) => {
                            const meta = seriesMetaFor(summary.key, useCase);
                            const baseline = baselineTotals[summary.key] ?? 0;
                            const delta =
                                baseline > 0
                                    ? Math.round(((summary.total - baseline) / baseline) * 100)
                                    : null;
                            const found = anomalies.filter(
                                (anomaly) => anomaly.metric === summary.key,
                            ).length;
                            const highlighted = highlightMetric === summary.key;
                            return (
                                <tr
                                    key={summary.key}
                                    className={cn(
                                        "border-t border-[var(--vms-line)] transition-colors",
                                        highlighted
                                            ? "bg-[var(--vms-insight-soft)]"
                                            : "hover:bg-[var(--vms-surface-subtle)]",
                                    )}
                                >
                                    <th scope="row" className="px-3.5 py-1.5 font-normal">
                                        <span className="flex min-w-0 items-center gap-2">
                                            <span
                                                aria-hidden
                                                className="h-2 w-2 shrink-0 rounded-full"
                                                style={{ background: meta.color }}
                                            />
                                            <span className="truncate text-sm font-medium text-[var(--vms-ink)]">
                                                {summary.label}
                                            </span>
                                            {highlighted ? (
                                                <span className="shrink-0 rounded-full bg-[var(--vms-insight)] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.06em] text-white">
                                                    Insight
                                                </span>
                                            ) : null}
                                        </span>
                                        <span className="mt-0.5 block">
                                            <MiniBars points={points} metric={summary.key} color={meta.color} />
                                        </span>
                                    </th>
                                    <td className="px-3 py-1.5 text-right font-semibold tabular-nums text-[var(--vms-ink)]">
                                        {formatCount(summary.total)}
                                    </td>
                                    <td className="px-3 py-1.5 text-right tabular-nums text-[var(--vms-ink-muted)]">
                                        {delta === null ? "—" : `${delta > 0 ? "+" : ""}${delta}%`}
                                    </td>
                                    <td className="px-3 py-1.5 text-right">
                                        {found ? (
                                            <span className="inline-flex items-center gap-1 font-semibold text-[var(--vms-warning)]">
                                                <AlertTriangle className="h-3 w-3" aria-hidden />
                                                {found}
                                            </span>
                                        ) : (
                                            <span className="text-[var(--vms-ink-muted)]">—</span>
                                        )}
                                    </td>
                                    <td className="px-3 py-1.5 text-right">
                                        <button
                                            type="button"
                                            onClick={() => onInvestigate(summary.key)}
                                            aria-label={`Inspect ${summary.label} events`}
                                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--vms-focus)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                                        >
                                            <Search className="h-3 w-3" aria-hidden />
                                            Inspect
                                            <ArrowUpRight className="h-3 w-3" aria-hidden />
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                </div>
            )}
        </ReportPanel>
    );
}
