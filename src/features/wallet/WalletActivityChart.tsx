"use client";

import { useId, useMemo, useState, type CSSProperties } from "react";

import { formatMoney } from "@/lib/currency";
import { cn } from "@/lib/utils";

import type { WalletActivityTrendDay } from "./api";
import {
  CATEGORY_SERIES,
  WALLET_SERIES,
  buildWalletSeries,
  compactAmount,
  formatDay,
  type WalletSeriesKey,
} from "./chart";

const WIDTH = 1000;
const HEIGHT = 320;
const LEFT = 66;
const RIGHT = 60;
const TOP = 20;
const BOTTOM = 38;
const CORAL = "#ff6b4a";

function paddedDomain(values: number[], includeZero: boolean) {
  if (!values.length) return [0, 100] as const;
  const min = includeZero ? Math.min(0, ...values) : Math.min(...values);
  const max = includeZero ? Math.max(0, ...values) : Math.max(...values);
  const span = Math.max(1, max - min);
  return [min - span * 0.08, max + span * 0.08] as const;
}

/**
 * Multi-series wallet activity chart.
 *
 * The balance line uses the left axis. Category lines are cumulative net flows
 * for the selected range and use the right axis, so all journal types can be
 * compared on one canvas without flattening the balance. Every legend entry is
 * a toggle; the trend controls pass the visible set down from the URL-free
 * component state.
 */
export function WalletActivityChart({
  points,
  currency = "NGN",
  visible,
  onToggle,
  selectedDate,
  onSelectDate,
}: {
  points: WalletActivityTrendDay[];
  currency?: string;
  visible: Set<WalletSeriesKey>;
  onToggle: (key: WalletSeriesKey) => void;
  selectedDate?: string | null;
  onSelectDate?: (date: string) => void;
}) {
  const gradientId = useId().replaceAll(":", "");
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const series = useMemo(() => buildWalletSeries(points), [points]);
  const active =
    points.find((point) => point.date === hoveredDate) ??
    points.find((point) => point.date === selectedDate);
  const activeIndex = active
    ? points.findIndex((point) => point.date === active.date)
    : -1;
  const plotWidth = WIDTH - LEFT - RIGHT;
  const plotHeight = HEIGHT - TOP - BOTTOM;
  const x = (index: number) =>
    LEFT +
    (points.length < 2
      ? plotWidth / 2
      : (index * plotWidth) / (points.length - 1));

  const balanceVisible = visible.has("balance");
  const visibleCategories = CATEGORY_SERIES.filter((item) =>
    visible.has(item.key),
  );
  const flowVisible = visibleCategories.length > 0;
  const [balanceMin, balanceMax] = paddedDomain(
    series.balance.values,
    false,
  );
  const [flowMin, flowMax] = paddedDomain(
    visibleCategories.flatMap((item) => series[item.key].values),
    true,
  );
  const useBalanceAxis = balanceVisible;
  const primaryMin = useBalanceAxis ? balanceMin : flowMin;
  const primaryMax = useBalanceAxis ? balanceMax : flowMax;
  const primarySpan = primaryMax - primaryMin || 1;
  const flowSpan = flowMax - flowMin || 1;
  const yPrimary = (value: number) =>
    TOP + ((primaryMax - value) / primarySpan) * plotHeight;
  const yFlow = (value: number) => {
    if (!flowVisible) return TOP + plotHeight;
    if (!useBalanceAxis) return yPrimary(value);
    return TOP + ((flowMax - value) / flowSpan) * plotHeight;
  };
  const yFor = (key: WalletSeriesKey, value: number) =>
    key === "balance" ? yPrimary(value) : yFlow(value);

  const ticks =
    points.length <= 1
      ? [0]
      : [
          0,
          Math.round((points.length - 1) / 4),
          Math.round((points.length - 1) / 2),
          Math.round((3 * (points.length - 1)) / 4),
          points.length - 1,
        ].filter((index, position, list) => list.indexOf(index) === position);
  const gridFractions = [0, 0.25, 0.5, 0.75, 1];
  const activeCount =
    active?.categories.reduce(
      (sum, category) => sum + category.transaction_count,
      0,
    ) ?? 0;
  const activeNet = active
    ? (active.credits_minor - active.debits_minor) / 100
    : 0;
  const anyVisible = balanceVisible || flowVisible;

  if (!points.length) {
    return (
      <p className="mt-4 rounded-md bg-[var(--vms-surface-subtle)] px-4 py-8 text-center text-sm text-[var(--vms-ink-muted)]">
        Posted wallet history will appear here after a transaction is recorded.
      </p>
    );
  }

  return (
    <div className="mt-3">
      <div className="relative">
        <svg
          className="block h-60 w-full sm:h-72"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          role="group"
          aria-label="Wallet balance and category activity"
          onMouseLeave={() => setHoveredDate(null)}
        >
          <title>Wallet balance and category activity</title>
          <defs>
            <linearGradient
              id={`${gradientId}-area`}
              x1="0"
              x2="0"
              y1="0"
              y2="1"
            >
              <stop offset="0%" stopColor={CORAL} stopOpacity="0.18" />
              <stop offset="100%" stopColor={CORAL} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {gridFractions.map((fraction) => {
            const value = primaryMax - fraction * primarySpan;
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
                {useBalanceAxis && flowVisible ? (
                  <text
                    x={WIDTH - RIGHT + 10}
                    y={lineY + 4}
                    textAnchor="start"
                    fill="var(--vms-ink-muted)"
                    fontSize="11"
                  >
                    {compactAmount(flowMax - fraction * flowSpan)}
                  </text>
                ) : null}
              </g>
            );
          })}

          {flowVisible && useBalanceAxis ? (
            <line
              x1={LEFT}
              x2={WIDTH - RIGHT}
              y1={yFlow(0)}
              y2={yFlow(0)}
              stroke="var(--vms-line-strong)"
              strokeWidth="0.8"
              strokeDasharray="3 4"
            />
          ) : null}

          {ticks.map((index) => (
            <g key={points[index].date}>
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
                {formatDay(points[index].date)}
              </text>
            </g>
          ))}

          {anyVisible
            ? WALLET_SERIES.filter((item) => visible.has(item.key)).map((item) => {
                const data = series[item.key];
                const y = (value: number) => yFor(item.key, value);
                const path = data.values
                  .map(
                    (value, index) =>
                      `${index ? "L" : "M"} ${x(index)} ${y(value)}`,
                  )
                  .join(" ");
                const area =
                  item.key === "balance" && data.values.length
                    ? `${path} L ${x(data.values.length - 1)} ${TOP + plotHeight} L ${x(0)} ${TOP + plotHeight} Z`
                    : null;
                const showMarkers = points.length <= 62 || activeIndex >= 0;
                return (
                  <g key={item.key}>
                    {area ? (
                      <path d={area} fill={`url(#${gradientId}-area)`} />
                    ) : null}
                    <path
                      d={path}
                      fill="none"
                      stroke={item.color}
                      strokeWidth={item.key === "balance" ? 2.5 : 2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    {showMarkers
                      ? data.values.map((value, index) => (
                          <circle
                            key={`${item.key}-${points[index].date}`}
                            cx={x(index)}
                            cy={y(value)}
                            r={activeIndex === index ? 4.5 : 2.2}
                            fill={
                              item.key === "balance" ? "white" : item.color
                            }
                            stroke={item.color}
                            strokeWidth={item.key === "balance" ? 2 : 1}
                            vectorEffect="non-scaling-stroke"
                          />
                        ))
                      : null}
                  </g>
                );
              })
            : null}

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
            const left = index === 0 ? LEFT : (x(index - 1) + x(index)) / 2;
            const right =
              index === points.length - 1
                ? WIDTH - RIGHT
                : (x(index) + x(index + 1)) / 2;
            return (
              <rect
                key={`hit-${point.date}`}
                x={left}
                y={TOP}
                width={right - left}
                height={plotHeight}
                fill="transparent"
                role={onSelectDate ? "button" : undefined}
                tabIndex={onSelectDate ? 0 : undefined}
                aria-pressed={
                  onSelectDate ? selectedDate === point.date : undefined
                }
                aria-label={`${formatDay(point.date, { year: "numeric" })}, closing balance ${formatMoney(point.closing_minor / 100, currency)}, ${formatMoney(point.credits_minor / 100, currency)} in and ${formatMoney(point.debits_minor / 100, currency)} out`}
                onMouseEnter={() => setHoveredDate(point.date)}
                onFocus={() => setHoveredDate(point.date)}
                onBlur={() => setHoveredDate(null)}
                onClick={() => {
                  setHoveredDate(null);
                  onSelectDate?.(point.date);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelectDate?.(point.date);
                  }
                }}
                className="cursor-pointer outline-none focus-visible:stroke-[var(--vms-focus)] focus-visible:stroke-2"
              />
            );
          })}
        </svg>

        {active ? (
          <div
            className="pointer-events-none absolute left-0 top-1 z-10 w-full rounded-lg border border-[var(--vms-line)] bg-white p-3 text-xs shadow-lg sm:left-[var(--wallet-tooltip-x)] sm:w-64"
            style={
              {
                "--wallet-tooltip-x": `${Math.min(76, Math.max(7, (x(activeIndex) / WIDTH) * 100))}%`,
              } as CSSProperties
            }
            role="status"
          >
            <p className="text-sm font-semibold text-[var(--vms-ink)]">
              {formatDay(active.date, { year: "numeric" })}
            </p>
            <p className="mt-0.5 text-[var(--vms-ink-muted)]">
              {activeCount} transactions · Net{" "}
              {formatMoney(activeNet, currency)}
            </p>
            <div className="mt-2 space-y-1.5">
              {visibleCategories.map((item) => {
                const row = series[item.key].daily[activeIndex];
                const net = row.credits - row.debits;
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <i
                        className="size-2 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.shortLabel} · {row.count} tx
                    </span>
                    <span className="font-medium tabular-nums">
                      {formatMoney(net, currency)}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex justify-between border-t border-[var(--vms-line)] pt-2 font-semibold">
              <span>End-of-day balance</span>
              <span className="tabular-nums">
                {formatMoney(active.closing_minor / 100, currency)}
              </span>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--vms-line)] pt-3 text-xs">
        {WALLET_SERIES.map((item) => {
          const isVisible = visible.has(item.key);
          const data = series[item.key];
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={isVisible}
              onClick={() => onToggle(item.key)}
              className={cn(
                "inline-flex items-center gap-2 rounded-md px-1.5 py-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]",
                isVisible
                  ? "text-[var(--vms-ink)]"
                  : "text-[var(--vms-ink-muted)] opacity-50",
              )}
            >
              {item.key === "balance" ? (
                <i
                  className="h-0.5 w-4 rounded"
                  style={{ backgroundColor: item.color }}
                />
              ) : (
                <i
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
              )}
              <span>
                {item.label}
                {item.axis === "flow" ? (
                  <>
                    {": "}
                    {data.net >= 0 ? "+" : "−"}
                    {formatMoney(Math.abs(data.net), currency)} ({data.count} tx)
                  </>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      <details className="mt-3 text-xs text-[var(--vms-ink-muted)]">
        <summary className="cursor-pointer py-2">
          View daily wallet series data
        </summary>
        <div className="max-h-64 overflow-auto">
          <table className="w-full min-w-[36rem] text-left">
            <caption className="sr-only">
              Wallet daily activity and balances
            </caption>
            <thead>
              <tr>
                <th className="py-1">Date</th>
                <th className="text-right">Closing balance</th>
                <th className="text-right">Money in</th>
                <th className="text-right">Money out</th>
                {CATEGORY_SERIES.map((item) => (
                  <th key={item.key} className="text-right">
                    {item.shortLabel}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {points.map((point, index) => (
                <tr key={point.date} className="border-t border-[var(--vms-line)]">
                  <th className="py-1 font-medium">
                    {formatDay(point.date, { year: "numeric" })}
                  </th>
                  <td className="text-right tabular-nums">
                    {formatMoney(point.closing_minor / 100, currency)}
                  </td>
                  <td className="text-right tabular-nums">
                    {formatMoney(point.credits_minor / 100, currency)}
                  </td>
                  <td className="text-right tabular-nums">
                    {formatMoney(point.debits_minor / 100, currency)}
                  </td>
                  {CATEGORY_SERIES.map((item) => {
                    const row = series[item.key].daily[index];
                    return (
                      <td
                        key={item.key}
                        className="text-right tabular-nums"
                      >
                        {formatMoney(row.credits - row.debits, currency)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
