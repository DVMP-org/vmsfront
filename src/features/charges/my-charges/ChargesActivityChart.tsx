"use client";

import { useId, useMemo, useState, type CSSProperties } from "react";

import { formatMoney } from "@/lib/currency";
import { formatCalendarMonthYear } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import type { PlaceCharge } from "@/features/place-workspace/api";

import {
  CHARGE_SERIES,
  buildChargeActivity,
  compactAmount,
  type ChargeSeriesKey,
} from "./chart";

const WIDTH = 1000;
const HEIGHT = 300;
const LEFT = 66;
const RIGHT = 20;
const TOP = 20;
const BOTTOM = 38;
const CORAL = "#ff6b4a";

function monthLabel(month: string) {
  return formatCalendarMonthYear(`${month}-01`);
}

/**
 * Monthly charge activity: what was billed, what was paid and what remains
 * outstanding. The three series share one amount axis so the relationship is
 * readable without a second scale. Every legend entry is a toggle.
 */
export function ChargesActivityChart({
  items,
  currency = "NGN",
  visible,
  onToggle,
  selectedMonth,
  onSelectMonth,
  title = "Charge activity",
  description = "Monthly billed, paid and outstanding balances. Toggle a series or focus a month to inspect its amounts.",
}: {
  items: PlaceCharge[];
  currency?: string;
  visible: Set<ChargeSeriesKey>;
  onToggle: (key: ChargeSeriesKey) => void;
  selectedMonth?: string | null;
  onSelectMonth?: (month: string) => void;
  title?: string;
  description?: string;
}) {
  const instanceId = useId().replaceAll(":", "");
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);
  const activity = useMemo(() => buildChargeActivity(items), [items]);
  const points = activity.points;
  const active =
    points.find((point) => point.month === hoveredMonth) ??
    points.find((point) => point.month === selectedMonth);
  const activeIndex = active
    ? points.findIndex((point) => point.month === active.month)
    : -1;
  const plotWidth = WIDTH - LEFT - RIGHT;
  const plotHeight = HEIGHT - TOP - BOTTOM;
  const x = (index: number) =>
    LEFT +
    (points.length < 2
      ? plotWidth / 2
      : (index * plotWidth) / (points.length - 1));
  const visibleSeries = CHARGE_SERIES.filter((series) =>
    visible.has(series.key),
  );
  const maximum = Math.max(
    0,
    ...visibleSeries.flatMap((series) =>
      points.map((point) => point[series.key]),
    ),
  );
  const domainMax = maximum > 0 ? maximum * 1.08 : 100;
  const y = (value: number) =>
    TOP + ((domainMax - value) / domainMax) * plotHeight;
  const ticks =
    points.length <= 1
      ? [0]
      : [
          0,
          Math.round((points.length - 1) / 5),
          Math.round((2 * (points.length - 1)) / 5),
          Math.round((3 * (points.length - 1)) / 5),
          Math.round((4 * (points.length - 1)) / 5),
          points.length - 1,
        ].filter((index, position, list) => list.indexOf(index) === position);
  const gridFractions = [0, 0.25, 0.5, 0.75, 1];
  const collected =
    active && active.billed > 0 ? (active.paid / active.billed) * 100 : null;

  return (
    <section
      aria-labelledby={`${instanceId}-heading`}
      className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id={`${instanceId}-heading`}
            className="text-base font-semibold text-[var(--vms-ink)]"
          >
            {title}
          </h2>
          <p className="mt-0.5 max-w-2xl text-xs leading-5 text-[var(--vms-ink-muted)]">
            {description}
          </p>
        </div>
        <p className="text-[11px] text-[var(--vms-ink-muted)]">
          All values in {currency}
        </p>
      </div>

      {!points.length ? (
        <p className="mt-4 rounded-md bg-[var(--vms-surface-subtle)] px-4 py-8 text-center text-sm text-[var(--vms-ink-muted)]">
          Scheduled charges will appear here once they are billed.
        </p>
      ) : (
        <>
          <div className="relative mt-3">
            <svg
              className="block h-56 w-full sm:h-72"
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              preserveAspectRatio="none"
              role="group"
              aria-label={title}
              onMouseLeave={() => setHoveredMonth(null)}
            >
              <title>{title}</title>
              <defs>
                <linearGradient
                  id={`${instanceId}-outstanding`}
                  x1="0"
                  x2="0"
                  y1="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={CORAL} stopOpacity="0.16" />
                  <stop offset="100%" stopColor={CORAL} stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {gridFractions.map((fraction) => {
                const value = domainMax - fraction * domainMax;
                const lineY = TOP + fraction * plotHeight;
                return (
                  <g key={fraction}>
                    <line
                      x1={LEFT}
                      x2={WIDTH - RIGHT}
                      y1={lineY}
                      y2={lineY}
                      stroke="var(--vms-line)"
                      strokeWidth="0.8"
                    />
                    <text
                      x={LEFT - 10}
                      y={lineY + 4}
                      textAnchor="end"
                      fill="var(--vms-ink-muted)"
                      fontSize="11"
                    >
                      {compactAmount(value)}
                    </text>
                  </g>
                );
              })}

              {ticks.map((index) => (
                <g key={points[index].month}>
                  <line
                    x1={x(index)}
                    x2={x(index)}
                    y1={TOP}
                    y2={TOP + plotHeight}
                    stroke="var(--vms-line)"
                    strokeWidth="0.7"
                  />
                  <text
                    x={x(index)}
                    y={HEIGHT - 7}
                    textAnchor={
                      index === 0
                        ? "start"
                        : index === points.length - 1
                          ? "end"
                          : "middle"
                    }
                    fill="var(--vms-ink-muted)"
                    fontSize="11"
                  >
                    {monthLabel(points[index].month)}
                  </text>
                </g>
              ))}

              {visibleSeries.map((series) => {
                const path = points
                  .map(
                    (point, index) =>
                      `${index ? "L" : "M"} ${x(index)} ${y(point[series.key])}`,
                  )
                  .join(" ");
                const area =
                  series.key === "outstanding"
                    ? `${path} L ${x(points.length - 1)} ${TOP + plotHeight} L ${x(0)} ${TOP + plotHeight} Z`
                    : null;
                return (
                  <g key={series.key}>
                    {area ? (
                      <path
                        d={area}
                        fill={`url(#${instanceId}-outstanding)`}
                      />
                    ) : null}
                    <path
                      d={path}
                      fill="none"
                      stroke={series.color}
                      strokeWidth={series.key === "outstanding" ? 2.5 : 2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    {points.length <= 24 || activeIndex >= 0
                      ? points.map((point, index) => (
                          <circle
                            key={`${series.key}-${point.month}`}
                            cx={x(index)}
                            cy={y(point[series.key])}
                            r={activeIndex === index ? 4.5 : 2.2}
                            fill={
                              series.key === "outstanding"
                                ? "white"
                                : series.color
                            }
                            stroke={series.color}
                            strokeWidth={
                              series.key === "outstanding" ? 2 : 1
                            }
                            vectorEffect="non-scaling-stroke"
                          />
                        ))
                      : null}
                  </g>
                );
              })}

              {activeIndex >= 0 ? (
                <line
                  x1={x(activeIndex)}
                  x2={x(activeIndex)}
                  y1={TOP}
                  y2={TOP + plotHeight}
                  stroke="var(--vms-ink-muted)"
                  strokeDasharray="4 4"
                />
              ) : null}

              {points.map((point, index) => {
                const left =
                  index === 0 ? LEFT : (x(index - 1) + x(index)) / 2;
                const right =
                  index === points.length - 1
                    ? WIDTH - RIGHT
                    : (x(index) + x(index + 1)) / 2;
                return (
                  <rect
                    key={`hit-${point.month}`}
                    x={left}
                    y={TOP}
                    width={right - left}
                    height={plotHeight}
                    fill="transparent"
                    role={onSelectMonth ? "button" : undefined}
                    tabIndex={onSelectMonth ? 0 : undefined}
                    aria-pressed={
                      onSelectMonth
                        ? selectedMonth === point.month
                        : undefined
                    }
                    aria-label={`${monthLabel(point.month)}, ${formatMoney(point.billed, currency)} billed, ${formatMoney(point.paid, currency)} paid, ${formatMoney(point.outstanding, currency)} outstanding, ${point.count} charges`}
                    onMouseEnter={() => setHoveredMonth(point.month)}
                    onFocus={() => setHoveredMonth(point.month)}
                    onBlur={() => setHoveredMonth(null)}
                    onClick={() => {
                      setHoveredMonth(null);
                      onSelectMonth?.(point.month);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelectMonth?.(point.month);
                      }
                    }}
                    className="cursor-pointer outline-none focus-visible:stroke-[var(--vms-focus)] focus-visible:stroke-2"
                  />
                );
              })}
            </svg>

            {active ? (
              <div
                className="pointer-events-none absolute left-0 top-1 z-10 w-full rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3 text-xs shadow-lg sm:left-[var(--charge-tooltip-x)] sm:w-64"
                style={
                  {
                    "--charge-tooltip-x": `${Math.min(72, Math.max(7, (x(activeIndex) / WIDTH) * 100))}%`,
                  } as CSSProperties
                }
                role="status"
              >
                <p className="text-sm font-semibold text-[var(--vms-ink)]">
                  {monthLabel(active.month)}
                </p>
                <p className="mt-0.5 text-[var(--vms-ink-muted)]">
                  {active.count} charge{active.count === 1 ? "" : "s"}
                  {collected != null ? ` · ${collected.toFixed(0)}% collected` : ""}
                </p>
                <div className="mt-2 space-y-1.5">
                  {visibleSeries.map((series) => (
                    <div
                      key={series.key}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <i
                          className="size-2 rounded-full"
                          style={{ backgroundColor: series.color }}
                        />
                        {series.label}
                      </span>
                      <span className="font-medium tabular-nums">
                        {formatMoney(active[series.key], currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--vms-line)] pt-3 text-xs">
            {CHARGE_SERIES.map((series) => {
              const isVisible = visible.has(series.key);
              return (
                <button
                  key={series.key}
                  type="button"
                  aria-pressed={isVisible}
                  onClick={() => onToggle(series.key)}
                  className={cn(
                    "inline-flex min-h-8 items-center gap-2 rounded-md px-1.5 py-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]",
                    isVisible
                      ? "text-[var(--vms-ink)]"
                      : "text-[var(--vms-ink-muted)] opacity-50",
                  )}
                >
                  <i
                    className="h-0.5 w-4 rounded"
                    style={{ backgroundColor: series.color }}
                  />
                  <span>
                    {series.label}: {formatMoney(activity.totals[series.key], currency)}
                  </span>
                </button>
              );
            })}
          </div>

          <details className="mt-3 text-xs text-[var(--vms-ink-muted)]">
            <summary className="min-h-9 cursor-pointer content-center font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]">
              View monthly charge data
            </summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[30rem] text-left">
                <caption className="sr-only">
                  Monthly billed, paid and outstanding charge totals
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className="py-1 font-medium">
                      Month
                    </th>
                    <th scope="col" className="py-1 text-right font-medium">
                      Billed
                    </th>
                    <th scope="col" className="py-1 text-right font-medium">
                      Paid
                    </th>
                    <th scope="col" className="py-1 text-right font-medium">
                      Outstanding
                    </th>
                    <th scope="col" className="py-1 text-right font-medium">
                      Charges
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {points.map((point) => (
                    <tr
                      key={point.month}
                      className="border-t border-[var(--vms-line)]"
                    >
                      <th scope="row" className="py-1 font-medium">
                        {monthLabel(point.month)}
                      </th>
                      <td className="py-1 text-right tabular-nums">
                        {formatMoney(point.billed, currency)}
                      </td>
                      <td className="py-1 text-right tabular-nums">
                        {formatMoney(point.paid, currency)}
                      </td>
                      <td className="py-1 text-right tabular-nums">
                        {formatMoney(point.outstanding, currency)}
                      </td>
                      <td className="py-1 text-right tabular-nums">
                        {point.count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
