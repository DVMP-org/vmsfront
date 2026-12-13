"use client";

import Link from "next/link";
import {
    ArrowUpRight,
    Eye,
    Sparkles,
    ThumbsDown,
    ThumbsUp,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import {
    PanelState,
    ReportPanel,
} from "@/features/dashboard/DashboardPrimitives";
import type { AnalyticsInsight } from "@/types";
import {
    ANALYTICS_COPY,
    confidenceLabel,
    drilldownRegisterHref,
    insightTone,
    type AnalyticsSeriesKey,
} from "./lib";

const CATEGORY_LABEL: Record<AnalyticsInsight["category"], string> = {
    anomaly: "Anomaly",
    shift: "Shift",
    forecast: "Projection",
    baseline: "Baseline",
};

export type InsightRating = "up" | "down";

function SeverityChip({
    severity,
    category,
}: {
    severity: string;
    category: AnalyticsInsight["category"];
}) {
    const tone = insightTone(severity);
    return (
        <span
            className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em]",
                tone === "danger" && "bg-[var(--vms-danger-subtle)] text-[var(--vms-danger)]",
                tone === "warning" && "bg-[var(--vms-warning-subtle)] text-[var(--vms-warning)]",
                tone === "success" && "bg-[var(--vms-success-subtle)] text-[var(--vms-success)]",
                tone === "info" && "bg-[var(--vms-insight-soft)] text-[var(--vms-insight)]",
            )}
        >
            {CATEGORY_LABEL[category]}
        </span>
    );
}

/**
 * The executive briefing: at most three findings, ranked by impact. Every card
 * states what was observed, why it matters against the baseline, how confident
 * the finding is, and where the underlying records live — so interpretation is
 * never mistaken for history.
 */
export function AnalyticsInsightBriefing({
    insights,
    baselineNote,
    engine,
    isPreview,
    isLoading,
    isError,
    onRetry,
    onInvestigate,
    onOpenAll,
    selectedId,
    ratings,
    onRate,
    useCase,
}: {
    insights: AnalyticsInsight[];
    baselineNote: string;
    engine: string;
    isPreview: boolean;
    isLoading: boolean;
    isError: boolean;
    onRetry: () => void;
    onInvestigate: (insight: AnalyticsInsight) => void;
    onOpenAll: () => void;
    selectedId: string | null;
    ratings: Record<string, InsightRating>;
    onRate: (insight: AnalyticsInsight, rating: InsightRating) => void;
    useCase: string;
}) {
    const shown = insights.slice(0, 3);

    return (
        <ReportPanel
            dense
            eyebrow="Interpretation · preview"
            title="Executive briefing"
            description={`Ranked findings against the ${baselineNote}.`}
            action={
                <div className="flex items-center gap-2">
                    {isPreview ? (
                        <span className="hidden items-center gap-1 rounded-full border border-[var(--vms-insight-line)] bg-[var(--vms-insight-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--vms-insight)] sm:inline-flex">
                            <Eye className="h-3 w-3" aria-hidden />
                            {engine}
                        </span>
                    ) : null}
                    <Button variant="ghost" size="sm" onClick={onOpenAll}>
                        All insights
                    </Button>
                </div>
            }
        >
            {isLoading ? (
                <PanelState
                    compact
                    kind="loading"
                    title="Summarising this window"
                    description="Comparing the lookback against its baseline."
                />
            ) : isError ? (
                <PanelState
                    compact
                    kind="error"
                    title="Insights are unavailable"
                    description="The findings could not be derived. The observed series below is unaffected."
                    onRetry={onRetry}
                />
            ) : !shown.length ? (
                <PanelState
                    compact
                    kind="empty"
                    title="Nothing to interpret yet"
                    description="Insights appear once the selected signals have recorded activity."
                />
            ) : (
                <ul
                    className={cn(
                        "grid gap-px bg-[var(--vms-line)]",
                        shown.length === 2 ? "md:grid-cols-2" : "md:grid-cols-1",
                        shown.length > 2 && "md:grid-cols-3",
                    )}
                    data-testid="analytics-insight-grid"
                >
                    {shown.map((insight) => {
                        const selected = insight.id === selectedId;
                        const source = drilldownRegisterHref(
                            insight.metric as AnalyticsSeriesKey,
                            insight.evidence[0]?.date ?? "",
                            useCase,
                        );
                        const rating = ratings[insight.id];
                        return (
                            <li key={insight.id} className="min-w-0 bg-[var(--vms-surface)]">
                                <article
                                    className={cn(
                                        "relative flex h-full flex-col gap-2.5 px-3.5 py-3 transition-colors",
                                        selected && "bg-[var(--vms-insight-soft)]",
                                    )}
                                >
                                    <span
                                        aria-hidden
                                        className="absolute inset-y-0 left-0 w-0.5 bg-[var(--vms-insight)]"
                                    />
                                    <div className="flex items-center justify-between gap-2">
                                        <SeverityChip
                                            severity={insight.severity}
                                            category={insight.category}
                                        />
                                        <span className="text-[10px] font-semibold text-[var(--vms-insight)]">
                                            {confidenceLabel(insight.confidence)}
                                        </span>
                                    </div>

                                    <div className="min-w-0">
                                        <h3 className="text-sm font-semibold leading-5 text-[var(--vms-ink)]">
                                            {insight.title}
                                        </h3>
                                        <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
                                            {insight.takeaway}
                                        </p>
                                    </div>

                                    <dl className="mt-auto space-y-1 text-[11px] leading-5">
                                        <div className="flex gap-1.5">
                                            <dt className="shrink-0 font-semibold text-[var(--vms-ink)]">
                                                Driver
                                            </dt>
                                            <dd className="min-w-0 text-[var(--vms-ink-muted)]">
                                                {insight.driver.label} · {insight.driver.detail}
                                            </dd>
                                        </div>
                                        <div className="flex gap-1.5">
                                            <dt className="shrink-0 font-semibold text-[var(--vms-ink)]">
                                                Window
                                            </dt>
                                            <dd className="text-[var(--vms-ink-muted)]">
                                                {insight.window_days} days observed vs{" "}
                                                {insight.baseline_total} in the baseline
                                            </dd>
                                        </div>
                                    </dl>

                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[var(--vms-line)] pt-2.5">
                                        <button
                                            type="button"
                                            onClick={() => onInvestigate(insight)}
                                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--vms-focus)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                                        >
                                            Investigate events
                                            <ArrowUpRight className="h-3 w-3" aria-hidden />
                                        </button>
                                        {source ? (
                                            <Link
                                                href={source}
                                                className="text-[11px] font-semibold text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                                            >
                                                Source records
                                            </Link>
                                        ) : null}
                                        <span className="ml-auto flex items-center gap-0.5">
                                            <button
                                                type="button"
                                                onClick={() => onRate(insight, "up")}
                                                aria-pressed={rating === "up"}
                                                aria-label={`Mark "${insight.title}" accurate`}
                                                className={cn(
                                                    "grid h-7 w-7 place-items-center rounded-[var(--vms-radius-control)] text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]",
                                                    rating === "up" && "text-[var(--vms-success)]",
                                                )}
                                            >
                                                <ThumbsUp className="h-3.5 w-3.5" aria-hidden />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => onRate(insight, "down")}
                                                aria-pressed={rating === "down"}
                                                aria-label={`Mark "${insight.title}" inaccurate`}
                                                className={cn(
                                                    "grid h-7 w-7 place-items-center rounded-[var(--vms-radius-control)] text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]",
                                                    rating === "down" && "text-[var(--vms-danger)]",
                                                )}
                                            >
                                                <ThumbsDown className="h-3.5 w-3.5" aria-hidden />
                                            </button>
                                        </span>
                                    </div>
                                </article>
                            </li>
                        );
                    })}
                </ul>
            )}

            <p className="flex items-center gap-1.5 border-t border-[var(--vms-line)] px-3.5 py-2 text-[11px] text-[var(--vms-ink-muted)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--vms-insight)]" aria-hidden />
                {ANALYTICS_COPY.interpretation} is derived from the observed series and
                can be wrong. Feed it back with the thumbs so the ranking improves.
            </p>
        </ReportPanel>
    );
}
