"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { tonePill, toneTile, toneStyles } from "@/lib/tone";
import type { AttentionItem } from "@/types";
import {
    attentionContext,
    attentionDetail,
    attentionDueState,
    attentionItemHref,
    attentionKindMeta,
    attentionTitle,
    type AttentionKindMeta,
} from "./lib";

/**
 * One attention item, shared by the dashboard panel and the attention board so
 * the destination, deadline phrasing and tone stay identical in both places.
 */
export function AttentionItemRow({
    item,
    useCase,
    timeZone,
    meta,
    dense = false,
}: {
    item: AttentionItem;
    useCase: string;
    timeZone?: string | null;
    meta?: AttentionKindMeta;
    dense?: boolean;
}) {
    const resolvedMeta = meta ?? attentionKindMeta(item.kind);
    const Icon = resolvedMeta.Icon;
    const due = attentionDueState(item.due_at);
    const detail = attentionDetail(item, timeZone);
    const showDue = due && (due.tone === "danger" || due.tone === "warning");

    return (
        <Link
            href={attentionItemHref(item, useCase)}
            className={cn(
                "group flex items-center gap-3 px-4 transition-colors hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)] sm:px-5",
                dense ? "min-h-14 py-2.5" : "min-h-16 py-3",
            )}
        >
            <span
                className={cn(
                    "h-8 w-8 rounded-[var(--vms-radius-control)]",
                    toneTile(resolvedMeta.tone),
                )}
            >
                <Icon className="h-4 w-4" aria-hidden />
            </span>

            <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <strong className="text-sm font-semibold leading-5 text-[var(--vms-ink)]">
                        {attentionTitle(item)}
                    </strong>
                    {showDue ? <span className={tonePill(due.tone)}>{due.label}</span> : null}
                </span>
                <span className="mt-0.5 block truncate text-xs leading-5 text-[var(--vms-ink-muted)]">
                    {attentionContext(item)}
                </span>
                {detail ? (
                    <span className="mt-0.5 block truncate text-[11px] leading-4 text-[var(--vms-ink-muted)]">
                        {detail}
                    </span>
                ) : null}
            </span>

            <span
                aria-hidden
                className={cn(
                    "hidden shrink-0 text-[11px] font-semibold opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 sm:block",
                    toneStyles[resolvedMeta.tone].pillText,
                )}
            >
                Open
            </span>
            <ArrowRight
                className="h-4 w-4 shrink-0 text-[var(--vms-ink-muted)] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                aria-hidden
            />
        </Link>
    );
}
