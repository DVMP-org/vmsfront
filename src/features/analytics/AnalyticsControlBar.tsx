"use client";

import { useState } from "react";
import { BookmarkPlus, Check, Search, X } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import {
    ANALYTICS_BUCKETS,
    ANALYTICS_CHARTS,
    ANALYTICS_COPY,
    ANALYTICS_RANGES,
    MAX_METRICS,
    analyticsSeries,
    toggleMetric,
    type AnalyticsBucket,
    type AnalyticsChartKind,
    type AnalyticsPreset,
    type AnalyticsQuery,
    type AnalyticsRange,
    type SavedAnalyticsQuery,
} from "./lib";

const BUCKET_LABEL: Record<AnalyticsBucket, string> = {
    day: "Daily",
    week: "Weekly",
};

const CHART_LABEL: Record<AnalyticsChartKind, string> = {
    line: "Line",
    bar: "Bar",
    area: "Area",
};

function Segmented<T extends string | number>({
    label,
    options,
    value,
    format,
    onChange,
}: {
    label: string;
    options: T[];
    value: T;
    format: (value: T) => string;
    onChange: (value: T) => void;
}) {
    return (
        <div className="min-w-0">
            <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
                {label}
            </p>
            <div
                role="group"
                aria-label={label}
                className="mt-1 flex items-center gap-0.5 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-0.5"
            >
                {options.map((option) => (
                    <button
                        key={String(option)}
                        type="button"
                        onClick={() => onChange(option)}
                        aria-pressed={value === option}
                        className={cn(
                            "min-h-9 rounded-[5px] px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]",
                            value === option
                                ? "bg-[var(--vms-coral-soft)] text-[var(--vms-focus)]"
                                : "text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]",
                        )}
                    >
                        {format(option)}
                    </button>
                ))}
            </div>
        </div>
    );
}

/**
 * The sticky control bar: the whole query in one row group plus the plain
 * language prompt. It stays in reach while the operator reads the briefing and
 * the charts, so no filter lives in a distant toolbar.
 */
export function AnalyticsControlBar({
    query,
    useCase,
    onChange,
    onAsk,
    askNote,
    presets,
    saved,
    onSave,
    onDelete,
}: {
    query: AnalyticsQuery;
    useCase: string;
    onChange: (query: AnalyticsQuery) => void;
    onAsk: (question: string) => string | null;
    askNote: string | null;
    presets: AnalyticsPreset[];
    saved: SavedAnalyticsQuery[];
    onSave: (name: string) => void;
    onDelete: (id: string) => void;
}) {
    const [question, setQuestion] = useState("");
    const [viewName, setViewName] = useState("");
    const series = analyticsSeries(useCase);
    const atLimit = query.metrics.length >= MAX_METRICS;

    function submitQuestion(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const answer = onAsk(question);
        if (answer) setQuestion("");
    }

    return (
        <section
            aria-label="Query controls"
            className="space-y-2 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 py-2"
        >
            <form onSubmit={submitQuestion} className="flex flex-wrap items-center gap-2">
                <label htmlFor="analytics-ask" className="sr-only">
                    {ANALYTICS_COPY.ask}
                </label>
                <div className="relative min-w-0 flex-1">
                    <Search
                        className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vms-ink-muted)]"
                        aria-hidden
                    />
                    <input
                        id="analytics-ask"
                        value={question}
                        onChange={(event) => setQuestion(event.target.value)}
                        placeholder="Try denied decisions, 30 days, weekly"
                        className="min-h-10 w-full rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] pl-9 pr-2.5 text-xs text-[var(--vms-ink)] placeholder:text-[var(--vms-ink-muted)] focus-visible:border-[var(--vms-line-strong)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--vms-focus)]"
                    />
                </div>
                <Button
                    type="submit"
                    size="sm"
                    variant="secondary"
                    disabled={!question.trim()}
                    aria-label="Apply query"
                >
                    <Search className="h-3.5 w-3.5" aria-hidden />
                    Apply
                </Button>
                <div className="flex flex-wrap items-end gap-2">
                    <Segmented
                        label={ANALYTICS_COPY.lookback}
                        options={ANALYTICS_RANGES}
                        value={query.range}
                        format={(value) => `${value}d`}
                        onChange={(range) => onChange({ ...query, range: range as AnalyticsRange })}
                    />
                    <Segmented
                        label={ANALYTICS_COPY.granularity}
                        options={ANALYTICS_BUCKETS}
                        value={query.bucket}
                        format={(value) => BUCKET_LABEL[value]}
                        onChange={(bucket) => onChange({ ...query, bucket })}
                    />
                    <Segmented
                        label={ANALYTICS_COPY.chart}
                        options={ANALYTICS_CHARTS}
                        value={query.chart}
                        format={(value) => CHART_LABEL[value]}
                        onChange={(chart) => onChange({ ...query, chart })}
                    />
                </div>
            </form>

            <p className="text-xs leading-4 text-[var(--vms-ink-muted)]">
                Matches signal names, 7/14/30/90-day windows, daily or weekly grouping, and line, bar or area charts.
            </p>

            {askNote ? (
                <p role="status" className="text-xs leading-4 text-[var(--vms-insight)]">
                    {askNote}
                </p>
            ) : null}

            <div className="flex flex-wrap items-start gap-x-4 gap-y-1.5">
                <div className="min-w-0">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
                        {ANALYTICS_COPY.signals} · {query.metrics.length}/{MAX_METRICS}
                    </p>
                    <ul className="mt-1 flex flex-wrap gap-1" aria-label="Signals">
                        {series.map((item) => {
                            const on = query.metrics.includes(item.key);
                            const disabled = !on && atLimit;
                            return (
                                <li key={item.key}>
                                    <button
                                        type="button"
                                        onClick={() => onChange(toggleMetric(query, item.key))}
                                        aria-pressed={on}
                                        aria-disabled={disabled || undefined}
                                        title={
                                            disabled
                                                ? `Plot up to ${MAX_METRICS} signals; remove one first.`
                                                : item.description
                                        }
                                        className={cn(
                                            "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]",
                                            on
                                                ? "border-[var(--vms-line-strong)] bg-[var(--vms-surface)] text-[var(--vms-ink)]"
                                                : "border-transparent bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]",
                                            disabled && "opacity-50",
                                        )}
                                    >
                                        <span
                                            aria-hidden
                                            className={cn("h-1.5 w-1.5 rounded-full", on ? "opacity-100" : "opacity-40")}
                                            style={{ background: item.color }}
                                        />
                                        {item.label}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>

                <div className="min-w-0">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
                        Saved views
                    </p>
                    <ul className="mt-1 flex flex-wrap items-center gap-1">
                        {presets.map((preset) => (
                            <li key={preset.id}>
                                <button
                                    type="button"
                                    onClick={() => onChange(preset.query)}
                                    title={preset.description}
                                    className="inline-flex min-h-9 items-center rounded-full border border-[var(--vms-line)] bg-[var(--vms-surface)] px-2.5 text-xs font-medium text-[var(--vms-ink-muted)] transition-colors hover:border-[var(--vms-line-strong)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                                >
                                    {preset.name}
                                </button>
                            </li>
                        ))}
                        {saved.map((item) => (
                            <li key={item.id} className="inline-flex items-center">
                                <button
                                    type="button"
                                    onClick={() => onChange(item.query)}
                                    className="inline-flex min-h-9 items-center gap-1 rounded-l-full border border-[var(--vms-line)] bg-[var(--vms-coral-soft)] px-2.5 text-xs font-semibold text-[var(--vms-focus)] transition-colors hover:border-[var(--vms-line-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                                >
                                    <Check className="h-3 w-3" aria-hidden />
                                    {item.name}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onDelete(item.id)}
                                    aria-label={`Delete saved query ${item.name}`}
                                    className="inline-flex min-h-9 items-center rounded-r-full border border-l-0 border-[var(--vms-line)] bg-[var(--vms-surface)] px-2 text-[var(--vms-ink-muted)] hover:text-[var(--vms-danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                                >
                                    <X className="h-3 w-3" aria-hidden />
                                </button>
                            </li>
                        ))}
                        <li className="inline-flex min-h-9 items-center gap-1.5">
                            <label htmlFor="analytics-save-name" className="sr-only">
                                Query name
                            </label>
                            <input
                                id="analytics-save-name"
                                value={viewName}
                                onChange={(event) => setViewName(event.target.value)}
                                placeholder="Name this view"
                                className="min-h-9 w-36 rounded-full border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-2.5 text-xs text-[var(--vms-ink)] placeholder:text-[var(--vms-ink-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                            />
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={!viewName.trim()}
                                onClick={() => {
                                    onSave(viewName.trim());
                                    setViewName("");
                                }}
                            >
                                <BookmarkPlus className="h-3.5 w-3.5" aria-hidden />
                                Save
                            </Button>
                        </li>
                    </ul>
                </div>
            </div>
        </section>
    );
}
