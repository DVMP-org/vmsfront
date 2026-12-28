"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, RefreshCcw } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { PanelState, StaleDataBanner } from "@/features/dashboard/DashboardPrimitives";
import { useAdminAnalyticsInsights, useAdminAnalyticsQuery } from "@/hooks/use-admin-analytics";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { useWorkspaceContext } from "@/features/context/use-workspace-context";
import { useAppStore } from "@/store/app-store";
import { humanize } from "@/lib/strings";
import { resourceCopy } from "@/features/dashboard/domain-resources";
import {
    analyticsPresets,
    chartPoints,
    defaultQuery,
    domainAnalyticsCopy,
    formatCount,
    interpretQuestion,
    normalizeQuery,
    parseSavedQueries,
    queryFromParams,
    queryToParams,
    savedQueriesStorageKey,
    summarizePoints,
    type AnalyticsSeriesKey,
    type SavedAnalyticsQuery,
} from "./lib";
import { AnalyticsControlBar } from "./AnalyticsControlBar";
import { AnalyticsInsightBriefing, type InsightRating } from "./AnalyticsInsightBriefing";
import { AnalyticsInsightDrawer } from "./AnalyticsInsightDrawer";
import { AnalyticsSignalCards } from "./AnalyticsSignalCards";
import { AnalyticsTrendGrid } from "./AnalyticsTrendGrid";
import { AnalyticsBreakdown } from "./AnalyticsBreakdown";
import { AnalyticsDrilldown } from "./AnalyticsDrilldown";
import type { AnalyticsInsight } from "@/types";

const URL_CONFIG = {
    metrics: { defaultValue: "" },
    range: { defaultValue: "" },
    bucket: { defaultValue: "" },
    chart: { defaultValue: "" },
    day: { defaultValue: "" },
};

const EMPTY_METHOD = {
    summary: "",
    model: "",
    limitations: [] as string[],
};

/**
 * Analytics studio.
 *
 * Inverted pyramid: the interpreted briefing first, then the observed signals
 * and their charts, then the per-signal breakdown that verifies a finding. All
 * numbers come from the API; the page only labels, ranks and lays them out.
 */
export function AnalyticsWorkspace() {
    const workspace = useWorkspaceContext();
    const organizationId = useAppStore((state) => state.organization?.id);
    const siteId = useAppStore((state) => state.selectedSite?.id);
    const siteName = useAppStore((state) => state.selectedSite?.name);

    const useCase =
        humanize(workspace.data?.effective_use_case ?? "") || "Operations";
    const domain = domainAnalyticsCopy(useCase);
    const copy = resourceCopy(useCase);

    const { initializeFromUrl, syncToUrl, searchParams } = useUrlQuerySync({
        config: URL_CONFIG,
    });

    const initialParams = new URLSearchParams(searchParams?.toString() ?? "");
    const [query, setQuery] = useState(() =>
        initialParams.toString()
            ? queryFromParams(initialParams, useCase)
            : defaultQuery(useCase),
    );
    const [selectedDate, setSelectedDate] = useState<string | null>(
        () => initializeFromUrl("day") || null,
    );
    const [focusedMetric, setFocusedMetric] = useState<AnalyticsSeriesKey>(
        () => query.metrics[0] ?? "places",
    );
    const [selectedInsightId, setSelectedInsightId] = useState<string | null>(null);
    const [askNote, setAskNote] = useState<string | null>(null);
    const [insightDrawer, setInsightDrawer] = useState(false);
    const [ratings, setRatings] = useState<Record<string, InsightRating>>({});
    const [saved, setSaved] = useState<SavedAnalyticsQuery[]>([]);

    // The workspace context can resolve after the first render; until the
    // operator changes the signals, keep the domain default in sync.
    const metricsTouched = useRef(initialParams.has("metrics"));

    useEffect(() => {
        if (metricsTouched.current) return;
        const defaults = defaultQuery(useCase).metrics;
        setQuery((current) => ({ ...current, metrics: defaults }));
        setFocusedMetric(defaults[0] ?? "places");
    }, [useCase]);

    const storageKey = savedQueriesStorageKey(organizationId, siteId);
    const feedbackKey = `vms.analytics.feedback:${organizationId ?? "org"}:${siteId ?? "site"}`;
    const loadedKey = useRef<string | null>(null);

    useEffect(() => {
        if (loadedKey.current === storageKey) return;
        loadedKey.current = storageKey;
        setSaved(parseSavedQueries(window.localStorage.getItem(storageKey), useCase));
        try {
            const stored = JSON.parse(window.localStorage.getItem(feedbackKey) ?? "{}");
            setRatings(
                stored && typeof stored === "object"
                    ? (stored as Record<string, InsightRating>)
                    : {},
            );
        } catch {
            setRatings({});
        }
    }, [storageKey, feedbackKey, useCase]);

    const persist = useCallback(
        (next: SavedAnalyticsQuery[]) => {
            setSaved(next);
            try {
                window.localStorage.setItem(storageKey, JSON.stringify(next));
            } catch {
                // Storage can be unavailable (private mode, quota); the query still runs.
            }
        },
        [storageKey],
    );

    useEffect(() => {
        syncToUrl({
            ...queryToParams(query),
            day: selectedDate ?? "",
        });
    }, [query, selectedDate, syncToUrl]);

    const {
        data: queryResult,
        isPending: isQueryPending,
        isError: isQueryError,
        isFetching: isQueryFetching,
        refetch: refetchQuery,
    } = useAdminAnalyticsQuery({
        metrics: query.metrics,
        days: query.range,
        groupBy: query.bucket,
    });

    const {
        data: insights,
        isPending: isInsightsPending,
        isError: isInsightsError,
        isFetching: isInsightsFetching,
        refetch: refetchInsights,
    } = useAdminAnalyticsInsights({
        metrics: query.metrics,
        days: query.range,
        useCase,
    });

    const points = useMemo(
        () => chartPoints(queryResult?.points ?? [], query.bucket),
        [queryResult, query.bucket],
    );
    const summaries = useMemo(
        () =>
            summarizePoints(
                points,
                queryResult?.totals ?? {},
                queryResult?.previous_totals ?? {},
                query.metrics,
                useCase,
            ),
        [points, queryResult, query.metrics, useCase],
    );
    const anomalyCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        for (const anomaly of insights?.anomalies ?? []) {
            counts[anomaly.metric] = (counts[anomaly.metric] ?? 0) + 1;
        }
        return counts;
    }, [insights]);

    // Captured before the status guards narrow the query results.
    const reload = useCallback(() => {
        void refetchQuery();
        void refetchInsights();
    }, [refetchQuery, refetchInsights]);

    // A signal that leaves the query can no longer be focused.
    useEffect(() => {
        if (query.metrics.includes(focusedMetric)) return;
        setFocusedMetric(query.metrics[0] ?? "places");
    }, [query.metrics, focusedMetric]);

    // A bucket from an older query can vanish when the lookback changes.
    useEffect(() => {
        if (!selectedDate) return;
        if (points.some((point) => point.date === selectedDate)) return;
        setSelectedDate(null);
    }, [points, selectedDate]);

    const selectedInsight = useMemo(
        () => insights?.insights.find((item) => item.id === selectedInsightId) ?? null,
        [insights, selectedInsightId],
    );

    function investigate(metric: AnalyticsSeriesKey, date?: string | null) {
        setFocusedMetric(metric);
        if (date) {
            setSelectedDate(date);
            return;
        }
        const latest = [...points].reverse().find((point) => point.values[metric] > 0);
        setSelectedDate(latest?.date ?? points.at(-1)?.date ?? null);
    }

    function selectInsight(insight: AnalyticsInsight) {
        setSelectedInsightId(insight.id);
        investigate(
            insight.metric as AnalyticsSeriesKey,
            insight.evidence[0]?.date ?? null,
        );
    }

    function rate(insight: AnalyticsInsight, rating: InsightRating) {
        const next = { ...ratings, [insight.id]: rating };
        setRatings(next);
        try {
            window.localStorage.setItem(feedbackKey, JSON.stringify(next));
        } catch {
            // Rating is a convenience; losing it never blocks the page.
        }
    }

    function ask(question: string): string | null {
        const parsed = interpretQuestion(question, query, useCase);
        if (!parsed) {
            const note =
                "Nothing matched. Name a signal (places, residents, denied decisions), a lookback (7, 30, 90 days) or a granularity (weekly).";
            setAskNote(note);
            return note;
        }
        metricsTouched.current = true;
        setQuery(parsed.query);
        setSelectedDate(null);
        setSelectedInsightId(null);
        setAskNote(parsed.note);
        return parsed.note;
    }

    function exportView() {
        if (!queryResult) return;
        const header = ["bucket", ...query.metrics];
        const rows = queryResult.points.map((point) => [
            point.date,
            ...query.metrics.map((metric) => String(point.values[metric] ?? 0)),
        ]);
        const csv = [header, ...rows].map((row) => row.join(",")).join("\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `analytics-${query.metrics.join("-")}-${query.range}d.csv`;
        link.click();
        URL.revokeObjectURL(url);
    }

    function saveQuery(name: string) {
        persist([
            ...saved,
            {
                id:
                    typeof crypto !== "undefined" && "randomUUID" in crypto
                        ? crypto.randomUUID()
                        : `q-${Date.now()}`,
                name,
                query: normalizeQuery(query, useCase),
            },
        ]);
    }

    const header = (
        <PageHeader
            eyebrow={`Operations Hub / Analytics${workspace.data?.effective_use_case
                    ? ` · ${humanize(workspace.data.effective_use_case)}`
                    : ""
                }`}
            title="Analytics"
            description={`${domain.description} Query the signals, compare them with their baseline and open the events behind any finding.`}
            primaryAction={
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        variant="secondary"
                        onClick={exportView}
                        disabled={!queryResult?.points.length}
                    >
                        <Download className="h-4 w-4" aria-hidden />
                        Export view
                    </Button>
                    <Button
                        variant="secondary"
                        onClick={reload}
                        isLoading={isQueryFetching || isInsightsFetching}
                    >
                        {!(isQueryFetching || isInsightsFetching) ? (
                            <RefreshCcw className="h-4 w-4" aria-hidden />
                        ) : null}
                        Refresh
                    </Button>
                </div>
            }
        />
    );

    if (isQueryPending && !queryResult) {
        return (
            <div className="space-y-3 pb-6 text-[var(--vms-ink)]">
                {header}
                <div className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
                    <PanelState
                        kind="loading"
                        title="Reading the recorded signals"
                        description={`Comparing ${copy.places.toLowerCase()} and activity for ${siteName ?? "this Site"}.`}
                    />
                </div>
            </div>
        );
    }

    if (isQueryError && !queryResult) {
        return (
            <div className="space-y-3 pb-6 text-[var(--vms-ink)]">
                {header}
                <div className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
                    <PanelState
                        kind="error"
                        title="Unable to read the signals"
                        description="The analytics query failed. Retry before treating this Site as inactive."
                        onRetry={reload}
                        isRetrying={isQueryFetching}
                    />
                </div>
            </div>
        );
    }

    const recordedDays = queryResult?.recorded_days ?? 0;
    const baselineTotals = insights?.baseline_totals ?? {};
    const hasAnyRecord = recordedDays > 0;

    return (
        <div className="space-y-3 pb-6 text-[var(--vms-ink)]">
            {header}

            {isQueryError || isInsightsError ? (
                <StaleDataBanner
                    message={
                        isQueryError
                            ? "The selected query could not be run. The last successful result remains visible."
                            : "The interpreted findings could not be refreshed. Observed signals remain visible."
                    }
                    onRetry={reload}
                    isRetrying={isQueryFetching || isInsightsFetching}
                />
            ) : null}

            <AnalyticsControlBar
                query={query}
                useCase={useCase}
                onChange={(next) => {
                    metricsTouched.current = true;
                    setQuery(next);
                    setSelectedDate(null);
                    setSelectedInsightId(null);
                }}
                onAsk={ask}
                askNote={askNote}
                presets={analyticsPresets(useCase)}
                saved={saved}
                onSave={saveQuery}
                onDelete={(id) => persist(saved.filter((item) => item.id !== id))}
            />

            {hasAnyRecord ? (
                <>
                    <AnalyticsInsightBriefing
                        insights={insights?.insights ?? []}
                        baselineNote={`${insights?.baseline.label ?? `${query.range}-day baseline`}`}
                        engine={insights?.engine ?? "preview"}
                        isPreview={insights?.is_preview ?? true}
                        isLoading={isInsightsPending}
                        isError={isInsightsError}
                        onRetry={() => void refetchInsights()}
                        onInvestigate={selectInsight}
                        onOpenAll={() => setInsightDrawer(true)}
                        selectedId={selectedInsightId}
                        ratings={ratings}
                        onRate={rate}
                        useCase={useCase}
                    />

                    <AnalyticsSignalCards
                        query={query}
                        useCase={useCase}
                        summaries={summaries}
                        points={queryResult?.points ?? []}
                        baselineTotals={baselineTotals}
                        anomalyCounts={anomalyCounts}
                        isLoading={isQueryFetching && !points.length}
                        onInvestigate={(metric) => investigate(metric)}
                    />

                    <AnalyticsTrendGrid
                        query={query}
                        useCase={useCase}
                        points={points}
                        anomalies={insights?.anomalies ?? []}
                        observed={insights?.observed_series ?? []}
                        forecast={insights?.forecast ?? []}
                        focusedMetric={focusedMetric}
                        onFocus={setFocusedMetric}
                        selectedDate={selectedDate}
                        onSelect={setSelectedDate}
                        isLoading={isInsightsPending}
                    />

                    <div className="grid gap-3 xl:grid-cols-[minmax(0,7fr)_minmax(320px,3fr)]">
                        <AnalyticsBreakdown
                            useCase={useCase}
                            summaries={summaries}
                            points={queryResult?.points ?? []}
                            baselineTotals={baselineTotals}
                            anomalies={insights?.anomalies ?? []}
                            highlightMetric={
                                (selectedInsight?.metric as AnalyticsSeriesKey | undefined) ?? null
                            }
                            recordedDays={recordedDays}
                            lookbackDays={query.range}
                            onInvestigate={(metric) => investigate(metric)}
                        />
                        <AnalyticsDrilldown
                            query={query}
                            useCase={useCase}
                            points={points}
                            selectedDate={selectedDate}
                            siteTimezone={workspace.data?.site_timezone ?? null}
                            onSelect={setSelectedDate}
                            onClear={() => setSelectedDate(null)}
                        />
                    </div>
                </>
            ) : (
                <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
                    <PanelState
                        kind="empty"
                        title="No recorded activity in this lookback"
                        description={`${formatCount(0)} ${copy.places.toLowerCase()} and events were recorded in the last ${query.range} days. Widen the lookback or add another signal.`}
                    />
                </section>
            )}

            <AnalyticsInsightDrawer
                isOpen={insightDrawer}
                onClose={() => setInsightDrawer(false)}
                insights={insights?.insights ?? []}
                method={insights?.method ?? EMPTY_METHOD}
                baselineNote={insights?.baseline.label ?? `${query.range}-day baseline`}
                engine={insights?.engine ?? "preview"}
                selectedId={selectedInsightId}
                onInvestigate={(insight) => {
                    selectInsight(insight);
                    setInsightDrawer(false);
                }}
                onAsk={(question) => {
                    const note = ask(question);
                    if (note) setInsightDrawer(false);
                }}
                suggestedQuestions={insights?.suggested_questions ?? []}
                useCase={useCase}
            />
        </div>
    );
}
