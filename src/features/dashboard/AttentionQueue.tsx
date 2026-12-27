"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { toneStyles } from "@/lib/tone";
import { AttentionItemRow } from "@/features/attention/AttentionItemRow";
import {
  attentionCategoryHref,
  attentionCategoryMeta,
  attentionDistribution,
} from "@/features/attention/lib";
import type { AttentionCategory, OperationsAttention } from "@/types";
import { PanelState, ReportPanel, SeeAllLink } from "./DashboardPrimitives";

function DistributionRail({
  categories,
  total,
}: {
  categories: AttentionCategory[];
  total: number;
}) {
  const segments = attentionDistribution(categories);

  return (
    <div className="border-b border-[var(--vms-line)] px-4 py-3 sm:px-5">
      <div
        role="img"
        aria-label={`${total} open items split by category: ${segments
          .map(({ kind, category }) => `${kind.label} ${category.count}`)
          .join(", ")}`}
        className="flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--vms-surface-subtle)]"
      >
        {segments.map(({ category, kind, percent }) => (
          <span
            key={category.kind}
            aria-hidden
            style={{ width: `${percent}%` }}
            className={cn(
              "h-full transition-[width] duration-[var(--vms-motion-slow)] motion-reduce:transition-none",
              toneStyles[kind.tone].rail,
            )}
          />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {segments.map(({ category, kind }) => (
          <li
            key={category.kind}
            className="flex items-center gap-1.5 text-[11px] leading-4 text-[var(--vms-ink-muted)]"
          >
            <span
              aria-hidden
              className={cn("h-1.5 w-1.5 rounded-full", toneStyles[kind.tone].rail)}
            />
            {kind.label}
            <span className="font-semibold tabular-nums text-[var(--vms-ink)]">
              {category.count}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CategoryBlock({
  category,
  useCase,
  timeZone,
  visibleItems,
}: {
  category: AttentionCategory;
    useCase: string;
  timeZone?: string | null;
    visibleItems: number;
}) {
  const meta = attentionCategoryMeta(category);
  const Icon = meta.Icon;
  const items = category.items.slice(0, visibleItems);
  const remaining = category.count - items.length;

  return (
    <div className="border-t border-[var(--vms-line)] first:border-t-0">
      <div className="flex items-start justify-between gap-3 px-4 pb-1.5 pt-3 sm:px-5">
        <div className="flex min-w-0 items-start gap-2">
          <span
            aria-hidden
            className={cn(
              "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md",
              toneStyles[meta.tone].tile,
              toneStyles[meta.tone].icon,
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink)]">
              {meta.label}
            </p>
            {meta.purpose ? (
              <p className="mt-0.5 truncate text-[11px] leading-4 text-[var(--vms-ink-muted)]">
                {meta.purpose}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {items.length < category.count ? (
            <span className="text-[11px] font-medium text-[var(--vms-ink-muted)]">
              Showing {items.length} of {category.count}
            </span>
          ) : null}
          <span
            className={cn(
              "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
              toneStyles[meta.tone].pill,
              toneStyles[meta.tone].pillText,
            )}
          >
            {category.count}
          </span>
        </div>
      </div>
      <ul className="divide-y divide-[var(--vms-line)]">
        {items.map((item) => (
          <li key={`${item.code}-${item.subject_id}`}>
            <AttentionItemRow
              item={item}
              useCase={useCase}
              timeZone={timeZone}
              meta={meta}
              dense
            />
          </li>
        ))}
      </ul>
      {remaining > 0 ? (
        <div className="px-4 pb-3 sm:px-5">
          <SeeAllLink
            href={attentionCategoryHref(category.kind, useCase, category)}
          >
            {remaining} more in {meta.label}
          </SeeAllLink>
        </div>
      ) : null}
    </div>
  );
}

/**
 * The dashboard's attention panel. It opens minimal — one row per category plus
 * a share-of-queue rail — because the full decision list lives on the attention
 * board. Expanding keeps an operator in place without leaving the dashboard.
 */
export function AttentionQueue({
  queue,
  useCase,
  propertyName,
  timeZone,
  isLoading,
  isError,
  onRetry,
  isRetrying = false,
  className,
}: {
  queue?: OperationsAttention;
  useCase: string;
  propertyName: string;
  timeZone?: string | null;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  isRetrying?: boolean;
  className?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const categories = attentionDistribution(
    (queue?.categories ?? []).filter((category) => category.count > 0),
  ).map(({ category }) => category);
  const total = categories.reduce((sum, category) => sum + category.count, 0);
  const canExpand = categories.some((category) => category.items.length > 1);

  if (!isLoading && !isError && queue?.total === 0) {
    return (
      <section
        aria-label="Attention required"
        role="status"
        className={cn(
          "flex items-center gap-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-4 py-3 text-sm text-[var(--vms-ink-muted)] sm:px-5",
          className,
        )}
      >
        <CheckCircle2
          className="h-4 w-4 shrink-0 text-[var(--vms-success)]"
          aria-hidden
        />
        Nothing is overdue or waiting for a decision.
      </section>
    );
  }

  return (
    <ReportPanel
      className={className}
      title="Attention required"
      description={`Decisions, overdue work and departures waiting at ${propertyName}.`}
      action={
        queue?.total ? (
          <span className="text-xs font-semibold text-[var(--vms-ink-muted)]">
            {queue.total} open
          </span>
        ) : undefined
      }
    >
      {isLoading ? (
        <PanelState
          kind="loading"
          title="Loading the work queue"
          description="Checking approvals, charges, maintenance and leases for this property."
          compact
        />
      ) : isError || !queue ? (
        <PanelState
          kind="error"
          title="The work queue could not be loaded"
          description="Nothing has been changed. Retry to read the current exceptions."
          onRetry={onRetry}
          isRetrying={isRetrying}
          retryLabel="Retry work queue"
          compact
        />
      ) : (
            <>
              <DistributionRail categories={categories} total={total} />
              <div>
                {categories.map((category) => (
                  <CategoryBlock
                    key={category.kind}
                    category={category}
                    useCase={useCase}
                timeZone={timeZone}
                visibleItems={expanded ? category.items.length : 1}
              />
            ))}
              </div>
        </>
      )}
      {!isLoading && !isError && queue?.total ? (
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--vms-line)] px-4 py-2.5 sm:px-5">
          {canExpand ? (
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
              className="inline-flex min-h-8 items-center rounded-[var(--vms-radius-control)] px-1 text-xs font-semibold text-[var(--vms-ink)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] focus-visible:ring-offset-2"
            >
              {expanded ? "Minimize queue" : "Show every returned item"}
            </button>
          ) : (
            <span className="text-[11px] text-[var(--vms-ink-muted)]">
              Ordered by urgency
            </span>
          )}
          <SeeAllLink href="/admin/attention">
            Open attention board
          </SeeAllLink>
        </footer>
      ) : null}
    </ReportPanel>
  );
}

