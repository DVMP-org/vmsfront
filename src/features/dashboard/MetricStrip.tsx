"use client";

import Link from "next/link";
import { ChevronDown, type LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/Skeleton";
import { InfoHint } from "@/components/ui/Tooltip";
import { cn } from "@/lib/utils";
import { tonePill, toneStyles, type ToneName } from "@/lib/tone";

export interface MetricSparkline {
  /** Daily values, oldest first. Fewer than two points is not drawn. */
  values: number[];
  /** Accessible name for the trend, e.g. "Checkpoint events per day". */
  label: string;
}

export interface MetricProgress {
  value: number;
  max: number;
  /** Accessible name for the rail, e.g. "3 of 5 relationships active". */
  label: string;
}

export interface MetricDefinition {
  label: string;
  value: number | string;
  detail: string;
  /** How the number is derived, when the detail line is not enough. */
  hint?: string;
  href?: string;
  attention?: boolean;
  icon?: LucideIcon;
  state?: "ready" | "loading" | "error";
  /** Semantic tone for the icon tile, sparkline and progress rail. */
  tone?: ToneName;
  /** Share of a whole, drawn as a thin rail under the detail line. */
  progress?: MetricProgress;
  /** Daily trend drawn beside the value. */
  sparkline?: MetricSparkline;
  /** Small status pill stated next to the label (e.g. "3 overdue"). */
  status?: { label: string; tone: ToneName };
}

const columns: Record<number, Record<1 | 2, string>> = {
  1: {
    1: "grid-cols-1",
    2: "grid-cols-1",
  },
  2: {
    1: "grid-cols-1 sm:grid-cols-2",
    2: "grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-2",
  },
  3: {
    1: "grid-cols-1 sm:grid-cols-3",
    2: "grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3",
  },
  4: {
    1: "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4",
    2: "grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-2 xl:grid-cols-4",
  },
  5: {
    1: "grid-cols-1 sm:grid-cols-2 xl:grid-cols-5",
    2: "grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-2 xl:grid-cols-5",
  },
  6: {
    1: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6",
    2: "grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6",
  },
};

function Sparkline({
  sparkline,
  tone,
  compact = false,
}: {
  sparkline: MetricSparkline;
  tone: ToneName;
  compact?: boolean;
}) {
  const values = sparkline.values.filter((value) => Number.isFinite(value));
  if (values.length < 2) return null;

  const width = 72;
  const height = 24;
  const max = Math.max(1, ...values);
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = height - (value / max) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const area = `0,${height} ${points} ${width},${height}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={sparkline.label}
      className={cn(
        "h-6 shrink-0 overflow-visible",
        compact ? "w-[72px] min-[360px]:max-sm:w-12" : "w-[72px]",
      )}
    >
      <polygon points={area} fill={toneStyles[tone].stroke} opacity="0.1" />
      <polyline
        points={points}
        fill="none"
        stroke={toneStyles[tone].stroke}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MetricGrid({
  metrics,
  label,
  mobileColumns = 1,
  className,
}: {
  metrics: MetricDefinition[];
  label: string;
  mobileColumns?: 1 | 2;
  className?: string;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "grid gap-px overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-line)]",
        columns[Math.min(metrics.length, 6)][mobileColumns],
        className,
      )}
    >
      {metrics.map((metric, index) => {
        const Icon = metric.icon;
        const state = metric.state ?? "ready";
        const tone = metric.tone ?? "neutral";
        const progress = metric.progress;
        const compactMobile = mobileColumns === 2;
        const progressPercent =
          progress && progress.max > 0
            ? Math.min(100, Math.round((progress.value / progress.max) * 100))
            : 0;
        const content = (
          <dl aria-busy={state === "loading"}>
            <dt className="flex min-w-0 items-center gap-2 text-xs font-medium leading-5 text-[var(--vms-ink-muted)]">
              {Icon ? (
                <span
                  className={cn(
                    "grid h-7 w-7 shrink-0 place-items-center rounded-md",
                    compactMobile &&
                      "min-[360px]:max-sm:h-6 min-[360px]:max-sm:w-6",
                    toneStyles[tone].tile,
                    toneStyles[tone].icon,
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4",
                      compactMobile &&
                        "min-[360px]:max-sm:h-3.5 min-[360px]:max-sm:w-3.5",
                    )}
                    aria-hidden="true"
                  />
                </span>
              ) : null}
              <span
                className={cn(
                  "min-w-0 truncate",
                  compactMobile &&
                    "min-[360px]:max-sm:line-clamp-2 min-[360px]:max-sm:whitespace-normal",
                )}
              >
                {metric.label}
              </span>
              {metric.hint ? (
                <InfoHint
                  content={metric.hint}
                  label={`About ${metric.label}`}
                  className="relative z-[1]"
                />
              ) : null}
              {metric.status ? (
                <span className={cn("ml-auto", tonePill(metric.status.tone))}>
                  {metric.status.label}
                </span>
              ) : null}
            </dt>
            <dd
              className={cn(
                "mt-2 flex min-h-8 items-end justify-between gap-2",
                compactMobile && "min-[360px]:max-sm:mt-1.5",
              )}
            >
              <span
                className={cn(
                  "min-w-0 break-words text-[26px] font-semibold leading-8 tracking-[-0.035em] tabular-nums text-[var(--vms-ink)]",
                  compactMobile &&
                    "min-[360px]:max-sm:text-[22px] min-[360px]:max-sm:leading-7",
                )}
              >
                {state === "loading" ? (
                  <>
                    <Skeleton className="h-8 w-24 max-w-full" />
                    <span className="sr-only">Loading {metric.label}</span>
                  </>
                ) : state === "error" ? (
                  <span className="text-lg tracking-normal">Unavailable</span>
                ) : (
                  metric.value
                )}
              </span>
              {state === "ready" && metric.sparkline ? (
                <Sparkline
                  sparkline={metric.sparkline}
                  tone={tone}
                  compact={compactMobile}
                />
              ) : null}
            </dd>
            <dd
              className={cn(
                "mt-1 text-xs leading-[18px]",
                compactMobile &&
                  "min-[360px]:max-sm:text-[11px] min-[360px]:max-sm:leading-4",
                state === "ready" && metric.attention
                  ? "text-[var(--vms-warning)]"
                  : "text-[var(--vms-ink-muted)]",
              )}
            >
              {state === "loading"
                ? "Loading current data…"
                : state === "error"
                  ? "Could not load this metric."
                  : metric.detail}
            </dd>
            {state === "ready" && progress ? (
              <dd className="mt-2">
                <span
                  role="img"
                  aria-label={progress.label}
                  className="block h-1 w-full overflow-hidden rounded-full bg-[var(--vms-surface-subtle)]"
                >
                  <span
                    className={cn(
                      "block h-full rounded-full",
                      toneStyles[tone].rail,
                    )}
                    style={{ width: `${progressPercent}%` }}
                  />
                </span>
              </dd>
            ) : null}
          </dl>
        );
        const lastOdd =
          mobileColumns === 2 &&
          metrics.length > 1 &&
          index === metrics.length - 1 &&
          metrics.length % 2 === 1;
        const classes = cn(
          "min-w-0 bg-[var(--vms-surface)] p-4 sm:p-5",
          compactMobile && "min-[360px]:max-sm:p-3",
          metrics.length === 5 && index === 4 && "sm:col-span-2 xl:col-span-1",
          lastOdd && "min-[360px]:max-sm:col-span-2",
        );
        return (
          <div
            key={metric.label}
            className={cn(
              classes,
              metric.href &&
                "relative transition-colors hover:bg-[var(--vms-surface-subtle)] motion-reduce:transition-none",
            )}
          >
            {content}
            {metric.href ? (
              // The link is an overlay rather than a wrapper: the hint is a
              // button, and a button inside an anchor is invalid and would
              // navigate when someone only wanted the explanation.
              <Link
                href={metric.href}
                className="absolute inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)]"
              >
                <span className="sr-only">{metric.label}</span>
              </Link>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}

export function MetricStrip({
  metrics,
  label = "Site operating metrics",
  mobileColumns = 1,
  collapsibleAfter,
  moreLabel = "More metrics",
}: {
  metrics: MetricDefinition[];
  label?: string;
  /** Use a two-column summary once mobile cards have enough room to breathe. */
  mobileColumns?: 1 | 2;
  /** Keep the first N metrics visible and fold the rest into a disclosure. */
  collapsibleAfter?: number;
  /** Label for the disclosure that reveals the remaining metrics. */
  moreLabel?: string;
}) {
  if (!metrics.length) return null;
  const splitAt =
    collapsibleAfter &&
    collapsibleAfter > 0 &&
    collapsibleAfter < metrics.length
      ? collapsibleAfter
      : metrics.length;
  const primary = metrics.slice(0, splitAt);
  const secondary = metrics.slice(splitAt);

  if (!secondary.length) {
    return (
      <MetricGrid
        metrics={metrics}
        label={label}
        mobileColumns={mobileColumns}
      />
    );
  }

  return (
    <div className="space-y-3">
      <MetricGrid
        metrics={primary}
        label={label}
        mobileColumns={mobileColumns}
      />
      <details className="group overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 text-sm font-semibold text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)] [&::-webkit-details-marker]:hidden">
          <span>{moreLabel}</span>
          <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-[var(--vms-ink-muted)]">
            {secondary.length} more
            <ChevronDown
              className="h-4 w-4 transition-transform group-open:rotate-180 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </span>
        </summary>
        <MetricGrid
          metrics={secondary}
          label={`${label} additional metrics`}
          mobileColumns={mobileColumns}
          className="rounded-none border-x-0 border-b-0 border-t"
        />
      </details>
    </div>
  );
}
