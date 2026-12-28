"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/datetime";
import { humanize } from "@/lib/strings";
import { PanelState, ReportPanel } from "@/features/dashboard/DashboardPrimitives";
import { useAdminAnalyticsDrilldown } from "@/hooks/use-admin-analytics";
import {
    drilldownRegisterHref,
    formatCount,
    seriesMetaFor,
    type AnalyticsChartPoint,
    type AnalyticsQuery,
    type AnalyticsSeriesKey,
} from "./lib";

const PAGE_SIZE = 8;

function Delta({ value }: { value: number | null }) {
    if (value === null) return null;
    const up = value > 0;
    return (
        <span
            className={cn(
                "text-[10px] font-semibold tabular-nums",
                up ? "text-[var(--vms-ink)]" : "text-[var(--vms-ink-muted)]",
            )}
        >
            {up ? "+" : ""}
            {value} vs previous {up ? "▲" : value < 0 ? "▼" : ""}
        </span>
    );
}

/**
 * One bucket, in detail: every selected resource with its value, plus the
 * records the API returns for the focused resource. The server owns the query
 * and the record resolution; this panel only renders and pages through them.
 */
export function AnalyticsDrilldown({
    query,
    useCase,
    points,
    selectedDate,
    siteTimezone,
    onSelect,
    onClear,
}: {
    query: AnalyticsQuery;
    useCase: string;
    points: AnalyticsChartPoint[];
    selectedDate: string | null;
    siteTimezone?: string | null;
    onSelect: (date: string) => void;
    onClear: () => void;
}) {
    const index = selectedDate
        ? points.findIndex((point) => point.date === selectedDate)
        : -1;
    const selected = index >= 0 ? points[index] : null;
    const previous = index > 0 ? points[index - 1] : null;
    const next = index >= 0 && index < points.length - 1 ? points[index + 1] : null;
    const series = query.metrics.map((key) => seriesMetaFor(key, useCase));

    const [focused, setFocused] = useState<AnalyticsSeriesKey | null>(
        () => query.metrics[0] ?? null,
    );
    const [page, setPage] = useState(1);

    // A metric that leaves the query can no longer be focused.
    useEffect(() => {
        setFocused((current) =>
            current && query.metrics.includes(current)
                ? current
                : (query.metrics[0] ?? null),
        );
    }, [query.metrics]);

    // Paging belongs to one bucket and one resource.
    useEffect(() => {
        setPage(1);
    }, [selectedDate, focused]);

    const {
        data: records,
        isPending,
        isError,
        isFetching,
        refetch,
    } = useAdminAnalyticsDrilldown({
        metric: focused,
        date: selectedDate,
        page,
        pageSize: PAGE_SIZE,
    });

    const focusedMeta = focused ? seriesMetaFor(focused, useCase) : null;
    const registerHref =
        focused && selected
            ? drilldownRegisterHref(focused, selected.date, useCase)
            : null;

    return (
        <ReportPanel
            dense
            title="Event inspector"
            description="One bucket at a time, with the records behind it."
            action={
                selected ? (
                    <button
                        type="button"
                        onClick={onClear}
                        aria-label="Close inspector"
                        className="grid h-8 w-8 place-items-center rounded-[var(--vms-radius-control)] text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                    >
                        <X className="h-4 w-4" aria-hidden />
                    </button>
                ) : undefined
            }
        >
            {!selected ? (
                <PanelState
                    kind="empty"
                    compact
                    title="Select a bucket"
                    description="Pick a day in the trend or Inspect a signal row to read its records."
                />
            ) : (
                <div className="p-3">
                    <div className="flex items-baseline justify-between gap-2">
                        <div>
                            <p className="text-sm font-semibold text-[var(--vms-ink)]">
                                {selected.label}
                            </p>
                            <time
                                dateTime={selected.date}
                                className="text-[11px] text-[var(--vms-ink-muted)]"
                            >
                                {selected.date}
                            </time>
                        </div>
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                disabled={!previous}
                                onClick={() => previous && onSelect(previous.date)}
                                aria-label="Previous bucket"
                                className="grid h-8 w-8 place-items-center rounded-[var(--vms-radius-control)] text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                            >
                                ‹
                            </button>
                            <button
                                type="button"
                                disabled={!next}
                                onClick={() => next && onSelect(next.date)}
                                aria-label="Next bucket"
                                className="grid h-8 w-8 place-items-center rounded-[var(--vms-radius-control)] text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                            >
                                ›
                            </button>
                        </div>
                    </div>

                    <dl className="mt-2 space-y-1.5">
                        {series.map((meta) => {
                            const value = selected.values[meta.key] ?? 0;
                            const before = previous?.values[meta.key];
                            const delta =
                                before === undefined ? null : value - before;
                            const isFocused = meta.key === focused;
                            return (
                                <div
                                    key={meta.key}
                                    className={cn(
                                        "rounded-[var(--vms-radius-control)] border px-2.5 py-1.5 transition-colors",
                                        isFocused
                                            ? "border-[var(--vms-active-accent)] bg-[var(--vms-coral-soft)]"
                                            : "border-[var(--vms-line)]",
                                    )}
                                >
                                    <button
                                        type="button"
                                        onClick={() => setFocused(meta.key)}
                                        aria-pressed={isFocused}
                                        className="w-full rounded-[var(--vms-radius-control)] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                                    >
                                        <span className="flex items-baseline justify-between gap-2">
                                            <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-[var(--vms-ink-muted)]">
                                                <span
                                                    aria-hidden
                                                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                                                    style={{ background: meta.color }}
                                                />
                                                <span className="truncate">{meta.label}</span>
                                            </span>
                                            <span className="shrink-0 text-sm font-semibold tabular-nums text-[var(--vms-ink)]">
                                                {formatCount(value)}
                                            </span>
                                        </span>
                                        <span className="mt-1 flex items-center justify-between gap-2">
                                            <Delta value={delta} />
                                            <span className="text-[10px] font-semibold text-[var(--vms-focus)]">
                                                {isFocused ? "Showing records" : "Show records"}
                                            </span>
                                        </span>
                                    </button>
                                </div>
                            );
                        })}
                    </dl>

                    <div className="border-t border-[var(--vms-line)] pt-2">
                        {!focusedMeta ? null : isPending ? (
                            <p className="text-[11px] text-[var(--vms-ink-muted)]">
                                Reading {focusedMeta.label.toLowerCase()} records…
                            </p>
                        ) : isError ? (
                            <div className="space-y-2">
                                <p className="text-[11px] text-[var(--vms-ink-muted)]">
                                    The records behind {focusedMeta.label.toLowerCase()} could not
                                    be read.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => void refetch()}
                                    disabled={isFetching}
                                    className="text-[11px] font-semibold text-[var(--vms-focus)] hover:underline disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                                >
                                    {isFetching ? "Retrying…" : "Retry"}
                                </button>
                            </div>
                        ) : records && records.items.length ? (
                            <div className="space-y-2">
                                <ul className="space-y-1.5">
                                    {records.items.map((item) => (
                                        <li
                                            key={item.id}
                                            className="rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] px-2.5 py-1.5"
                                        >
                                            <div className="flex items-baseline justify-between gap-2">
                                                <p className="min-w-0 truncate text-xs font-semibold text-[var(--vms-ink)]">
                                                    {item.title}
                                                </p>
                                                <time
                                                    dateTime={item.occurred_at}
                                                    className="shrink-0 text-[10px] tabular-nums text-[var(--vms-ink-muted)]"
                                                >
                                                    {formatDateTime(item.occurred_at, siteTimezone)}
                                                </time>
                                            </div>
                                            {item.subtitle ? (
                                                <p className="mt-0.5 truncate text-[11px] text-[var(--vms-ink-muted)]">
                                                    {item.subtitle}
                                                </p>
                                            ) : null}
                                            {item.place_name || item.party_name || item.status ? (
                                                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-[var(--vms-ink-muted)]">
                                                    {item.place_name ? (
                                                        <span>{item.place_name}</span>
                                                    ) : null}
                                                    {item.party_name ? (
                                                        <span>{item.party_name}</span>
                                                    ) : null}
                                                    {item.status ? (
                                                        <span className="rounded-full border border-[var(--vms-line)] px-1.5 py-0.5 font-semibold text-[var(--vms-ink)]">
                                                            {humanize(item.status)}
                                                        </span>
                                                    ) : null}
                                                </p>
                                            ) : null}
                                        </li>
                                    ))}
                                </ul>
                                <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--vms-ink-muted)]">
                                    <span>
                                        {formatCount(records.total)} record
                                        {records.total === 1 ? "" : "s"} · showing first{" "}
                                        {records.items.length}
                                    </span>
                                    {records.has_next ? (
                                        <button
                                            type="button"
                                            onClick={() => setPage((current) => current + 1)}
                                            disabled={isFetching}
                                            className="font-semibold text-[var(--vms-focus)] hover:underline disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                                        >
                                            {isFetching ? "Loading…" : "Next records"}
                                        </button>
                                    ) : null}
                                </div>
                                {registerHref ? (
                                    <Link
                                        href={registerHref}
                                        className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--vms-focus)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                                    >
                                        {focusedMeta.register?.label ?? "Open register"}
                                        <ArrowUpRight className="h-3 w-3" aria-hidden />
                                    </Link>
                                ) : null}
                            </div>
                        ) : (
                            <div className="space-y-1">
                                <p className="text-[11px] text-[var(--vms-ink-muted)]">
                                    No {focusedMeta.label.toLowerCase()} records were captured in
                                    this bucket.
                                </p>
                                {registerHref ? (
                                    <Link
                                        href={registerHref}
                                        className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--vms-focus)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                                    >
                                        Browse the register
                                        <ArrowUpRight className="h-3 w-3" aria-hidden />
                                    </Link>
                                ) : null}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </ReportPanel>
    );
}
