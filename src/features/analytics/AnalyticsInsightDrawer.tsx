"use client";

import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";

import { SlideOver } from "@/components/ui/SlideOver";
import { cn } from "@/lib/utils";
import type { AnalyticsInsight } from "@/types";
import {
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

/**
 * The full insight readout: every finding, the method, its limits and the
 * questions this window invites. It stays a drawer so the canvas keeps its
 * visual concentration.
 */
export function AnalyticsInsightDrawer({
    isOpen,
    onClose,
    insights,
    method,
    baselineNote,
    engine,
    selectedId,
    onInvestigate,
    onAsk,
    suggestedQuestions,
    useCase,
}: {
    isOpen: boolean;
    onClose: () => void;
    insights: AnalyticsInsight[];
    method: { summary: string; model: string; limitations: string[] };
    baselineNote: string;
    engine: string;
    selectedId: string | null;
    onInvestigate: (insight: AnalyticsInsight) => void;
    onAsk: (question: string) => void;
    suggestedQuestions: string[];
    useCase: string;
}) {
    return (
        <SlideOver
            isOpen={isOpen}
            onClose={onClose}
            size="lg"
            side="right"
            ariaLabel="All insights"
            eyebrow="Interpretation · preview"
            title="All insights"
            description={`${insights.length} finding${insights.length === 1 ? "" : "s"} against the ${baselineNote}.`}
            icon={Sparkles}
            closeLabel="Close insights"
        >
            <div className="space-y-5 p-5">
                <section>
                    <h3 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--vms-ink-muted)]">
                        Method
                    </h3>
                    <p className="mt-1.5 text-sm leading-6 text-[var(--vms-ink)]">
                        {method.summary}
                    </p>
                    <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                        {method.model} · engine {engine}
                    </p>
                    <ul className="mt-2 space-y-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
                        {method.limitations.map((limitation) => (
                            <li key={limitation} className="flex gap-1.5">
                                <span aria-hidden>·</span>
                                <span>{limitation}</span>
                            </li>
                        ))}
                    </ul>
                </section>

                <section>
                    <h3 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--vms-ink-muted)]">
                        Findings
                    </h3>
                    {!insights.length ? (
                        <p className="mt-1.5 text-sm text-[var(--vms-ink-muted)]">
                            No findings were derived for this window.
                        </p>
                    ) : (
                        <ol className="mt-2 space-y-2">
                            {insights.map((insight) => {
                                const tone = insightTone(insight.severity);
                                const source = drilldownRegisterHref(
                                    insight.metric as AnalyticsSeriesKey,
                                    insight.evidence[0]?.date ?? "",
                                    useCase,
                                );
                                return (
                                    <li
                                        key={insight.id}
                                        className={cn(
                                            "rounded-[var(--vms-radius-control)] border p-3",
                                            insight.id === selectedId
                                                ? "border-[var(--vms-insight)] bg-[var(--vms-insight-soft)]"
                                                : "border-[var(--vms-line)]",
                                        )}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span
                                                className={cn(
                                                    "rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em]",
                                                    tone === "danger" && "bg-[var(--vms-danger-subtle)] text-[var(--vms-danger)]",
                                                    tone === "warning" && "bg-[var(--vms-warning-subtle)] text-[var(--vms-warning)]",
                                                    tone === "success" && "bg-[var(--vms-success-subtle)] text-[var(--vms-success)]",
                                                    tone === "info" && "bg-[var(--vms-insight-soft)] text-[var(--vms-insight)]",
                                                )}
                                            >
                                                {CATEGORY_LABEL[insight.category]}
                                            </span>
                                            <span className="text-[10px] font-semibold text-[var(--vms-insight)]">
                                                {confidenceLabel(insight.confidence)}
                                            </span>
                                        </div>
                                        <p className="mt-1.5 text-sm font-semibold leading-5 text-[var(--vms-ink)]">
                                            {insight.title}
                                        </p>
                                        <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
                                            {insight.takeaway}
                                        </p>
                                        {insight.evidence.length ? (
                                            <ul className="mt-2 space-y-0.5 text-[11px] text-[var(--vms-ink-muted)]">
                                                {insight.evidence.slice(0, 3).map((item) => (
                                                    <li key={item.date} className="tabular-nums">
                                                        {item.date}: {item.value} observed vs {item.expected}{" "}
                                                        expected
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : null}
                                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[var(--vms-line)] pt-2">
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
                                        </div>
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                </section>

                <section>
                    <h3 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--vms-ink-muted)]">
                        Ask this window
                    </h3>
                    <ul className="mt-2 space-y-1.5">
                        {suggestedQuestions.map((question) => (
                            <li key={question}>
                                <button
                                    type="button"
                                    onClick={() => onAsk(question)}
                                    className="w-full rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3 py-2 text-left text-xs leading-5 text-[var(--vms-ink)] transition-colors hover:border-[var(--vms-insight-line)] hover:bg-[var(--vms-insight-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                                >
                                    {question}
                                </button>
                            </li>
                        ))}
                    </ul>
                    <p className="mt-2 text-[11px] leading-5 text-[var(--vms-ink-muted)]">
                        Questions are matched to signals and lookbacks on this page. A
                        conversational model is not attached yet.
                    </p>
                </section>
            </div>
        </SlideOver>
    );
}
