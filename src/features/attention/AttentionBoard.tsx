"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
    AlarmClock,
    CalendarClock,
    Layers,
    RefreshCcw,
    Search,
    ShieldAlert,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/datetime";
import { toneStyles } from "@/lib/tone";
import { useOperationsAttention } from "@/hooks/use-admin-analytics";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { useWorkspaceContext } from "@/features/context/use-workspace-context";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import {
    PanelState,
    ReportPanel,
    SeeAllLink,
} from "@/features/dashboard/DashboardPrimitives";
import { AttentionItemRow } from "./AttentionItemRow";
import {
    ATTENTION_BOARD_LIMIT,
    attentionCategories,
    attentionCategoryHref,
    attentionCategoryMeta,
    attentionSummary,
    filterAttention,
    type AttentionFilter,
} from "./lib";

const ALL_KINDS: AttentionFilter["kind"] = "all";

/**
 * The dedicated attention board: every decision the site has opened, one row
 * per item, filterable by category and searchable by place, party or code.
 * The dashboard panel shows a minimal summary of the same queue and links here.
 */
export function AttentionBoard() {
    const attention = useOperationsAttention(ATTENTION_BOARD_LIMIT);
    const context = useWorkspaceContext();
    const useCase = context.data?.effective_use_case ?? "";
    const { initializeFromUrl, syncToUrl } = useUrlQuerySync({
        config: {
            kind: { defaultValue: ALL_KINDS },
            q: { defaultValue: "" },
        },
    });

    const [kind, setKind] = useState<AttentionFilter["kind"]>(() =>
        initializeFromUrl("kind"),
    );
    const [query, setQuery] = useState<string>(() => initializeFromUrl("q"));

    useEffect(() => {
        syncToUrl({ kind, q: query });
    }, [kind, query, syncToUrl]);

    const queue = attention.data;
    const categories = useMemo(() => attentionCategories(queue), [queue]);
    const summary = useMemo(() => attentionSummary(queue), [queue]);
    const filtered = useMemo(
        () => filterAttention(queue, { kind, query }),
        [queue, kind, query],
    );
    const filtering = kind !== ALL_KINDS || query.trim().length > 0;

    return (
        <div className="space-y-4 pb-10 text-[var(--vms-ink)]">
            <PageHeader
                eyebrow={
                    <span className="flex items-center gap-2">
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden />
                        Attention board
                    </span>
                }
                title="Attention board"
                description="Every payment, job, stay, lease and document that is waiting on a decision at this property, ordered by what it costs to ignore."
                metadata={
                    <p className="text-xs text-[var(--vms-ink-muted)]">
                        {queue?.generated_at
                            ? `Read at ${formatDateTime(queue.generated_at)} · ${queue.site_name}`
                            : "Reading the current exceptions for this property."}
                    </p>
                }
                secondaryActions={
                    <Button variant="outline" size="sm" asChild>
                        <Link href="/admin">Back to dashboard</Link>
                    </Button>
                }
                primaryAction={
                    <Button
                        size="sm"
                        onClick={() => attention.refetch()}
                        isLoading={attention.isFetching}
                    >
                        <RefreshCcw className="h-4 w-4" aria-hidden />
                        Refresh
                    </Button>
                }
            />

            <MetricStrip
                label="Attention summary"
                mobileColumns={2}
                metrics={[
                    {
                        label: "Open items",
                        value: summary.total,
                        detail: filtering
                            ? `${filtered.categories.reduce(
                                (sum, category) => sum + category.items.length,
                                0,
                            )} match this view`
                            : "Across every category",
                        icon: ShieldAlert,
                        tone: summary.total ? "warning" : "success",
                    },
                    {
                        label: "Overdue",
                        value: summary.overdue,
                        detail: "Past their due date",
                        icon: AlarmClock,
                        tone: "danger",
                    },
                    {
                        label: "Due soon",
                        value: summary.dueSoon,
                        detail: "Due within three days",
                        icon: CalendarClock,
                        tone: "info",
                    },
                    {
                        label: "Categories",
                        value: summary.categories,
                        detail: "Kinds of decision in the queue",
                        icon: Layers,
                        tone: "neutral",
                    },
                ]}
            />

            <ReportPanel
                title="Decisions waiting"
                description="Filter by what the decision touches, or search for a place or person."
                action={
                    <span className="text-xs font-semibold text-[var(--vms-ink-muted)]">
                        {filtered.total} open
                    </span>
                }
            >
                <div className="flex flex-col gap-3 border-b border-[var(--vms-line)] px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
                    <ul
                        className="flex flex-wrap gap-1.5"
                        aria-label="Attention categories"
                    >
                        <li>
                            <button
                                type="button"
                                aria-pressed={kind === ALL_KINDS}
                                onClick={() => setKind(ALL_KINDS)}
                                className={cn(
                                    "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] focus-visible:ring-offset-2",
                                    kind === ALL_KINDS
                                        ? "border-[var(--vms-ink)] bg-[var(--vms-ink)] text-[var(--vms-on-action)]"
                                        : "border-[var(--vms-line)] bg-[var(--vms-surface)] text-[var(--vms-ink-muted)] hover:border-[var(--vms-line-strong)] hover:text-[var(--vms-ink)]",
                                )}
                            >
                                All
                                <span className="tabular-nums opacity-70">{summary.total}</span>
                            </button>
                        </li>
                        {categories.map((category) => {
                            const meta = attentionCategoryMeta(category);
                            const on = kind === category.kind;
                            return (
                                <li key={category.kind}>
                                    <button
                                        type="button"
                                        aria-pressed={on}
                                        onClick={() => setKind(category.kind)}
                                        className={cn(
                                            "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] focus-visible:ring-offset-2",
                                            on
                                                ? "border-[var(--vms-line-strong)] bg-[var(--vms-surface-subtle)] text-[var(--vms-ink)]"
                                                : "border-[var(--vms-line)] bg-[var(--vms-surface)] text-[var(--vms-ink-muted)] hover:border-[var(--vms-line-strong)] hover:text-[var(--vms-ink)]",
                                        )}
                                    >
                                        <span
                                            aria-hidden
                                            className={cn(
                                                "h-1.5 w-1.5 rounded-full",
                                                toneStyles[meta.tone].rail,
                                            )}
                                        />
                                        {meta.label}
                                        <span className="tabular-nums opacity-70">
                                            {category.count}
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>

                    <label className="relative flex min-h-10 w-full items-center lg:max-w-xs">
                        <span className="sr-only">Search attention items</span>
                        <Search
                            className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--vms-ink-muted)]"
                            aria-hidden
                        />
                        <input
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Search place, person or code"
                            className="min-h-10 w-full rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] pl-9 pr-3 text-sm text-[var(--vms-ink)] placeholder:text-[var(--vms-ink-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                        />
                    </label>
                </div>

                {attention.isPending ? (
                    <PanelState
                        kind="loading"
                        title="Loading the attention board"
                        description="Reading every open decision for this property."
                    />
                ) : attention.isError ? (
                    <PanelState
                        kind="error"
                        title="The attention board could not be loaded"
                        description="Nothing has been changed. Retry to read the current exceptions."
                        onRetry={() => attention.refetch()}
                        isRetrying={attention.isFetching}
                        retryLabel="Retry attention board"
                    />
                ) : !summary.total ? (
                    <PanelState
                        kind="empty"
                        title="Nothing is waiting on a decision"
                        description="Payments, jobs, stays, leases and documents are all inside their operating window."
                    />
                ) : !filtered.categories.length ? (
                    <div className="px-4 py-8 text-center sm:px-5">
                        <p className="text-sm font-semibold">No items match this view</p>
                        <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                            Clear the search or choose another category to see the rest of the
                            queue.
                        </p>
                        <Button
                            variant="outline"
                            size="sm"
                            className="mt-4"
                            onClick={() => {
                                setKind(ALL_KINDS);
                                setQuery("");
                            }}
                        >
                            Clear filters
                        </Button>
                    </div>
                ) : (
                    filtered.categories.map((category) => {
                        const meta = attentionCategoryMeta(category);
                        const Icon = meta.Icon;
                        return (
                            <section
                                key={category.kind}
                                aria-label={meta.label}
                                className="border-t border-[var(--vms-line)] first:border-t-0"
                            >
                                <header className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
                                    <div className="flex min-w-0 items-start gap-2.5">
                                        <span
                                            className={cn(
                                                "grid h-8 w-8 shrink-0 place-items-center rounded-[var(--vms-radius-control)]",
                                                toneStyles[meta.tone].tile,
                                                toneStyles[meta.tone].icon,
                                            )}
                                        >
                                            <Icon className="h-4 w-4" aria-hidden />
                                        </span>
                                        <div className="min-w-0">
                                            <h3 className="text-sm font-semibold leading-5">
                                                {meta.label}
                                            </h3>
                                            {meta.purpose ? (
                                                <p className="mt-0.5 text-[11px] leading-4 text-[var(--vms-ink-muted)]">
                                                    {meta.purpose}
                                                </p>
                                            ) : null}
                                        </div>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-3">
                                        {category.items.length < category.count ? (
                                            <span className="text-[11px] font-medium text-[var(--vms-ink-muted)]">
                                                Showing {category.items.length} of{" "}
                                                {category.count}
                                            </span>
                                        ) : null}
                                        <span
                                            className={cn(
                                                "rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                                                toneStyles[meta.tone].pill,
                                                toneStyles[meta.tone].pillText,
                                            )}
                                        >
                                            {category.count}
                                        </span>
                                        <SeeAllLink
                                            href={attentionCategoryHref(
                                                category.kind,
                                                useCase,
                                                category,
                                            )}
                                        >
                                            Open {meta.label.toLowerCase()}
                                        </SeeAllLink>
                                    </div>
                                </header>
                                <ul className="divide-y divide-[var(--vms-line)]">
                                    {category.items.map((item) => (
                                        <li key={`${item.code}-${item.subject_id}`}>
                                            <AttentionItemRow
                                                item={item}
                                                useCase={useCase}
                                                meta={meta}
                                            />
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        );
                    })
                )}
            </ReportPanel>
        </div>
    );
}
