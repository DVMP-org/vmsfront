import { useId, useMemo, useState } from "react";

import { formatCompactAmount, formatMoney } from "@/lib/currency";

export interface FinancialAreaPoint {
  label: string;
  currency: string;
  primary: number;
  secondary?: number;
}

const WIDTH = 720;
const HEIGHT = 280;
const LEFT = 56;
const RIGHT = 16;
const TOP = 18;
const BOTTOM = 34;
const PLOT_WIDTH = WIDTH - LEFT - RIGHT;
const PLOT_HEIGHT = HEIGHT - TOP - BOTTOM;
const BASELINE = TOP + PLOT_HEIGHT;
const CORAL = "#ff6b4a";
const GRID_FRACTIONS = [0, 0.25, 0.5, 0.75, 1];
const MAX_X_TICKS = 6;

/** Round the axis ceiling up to a 1 / 2 / 2.5 / 5 step so gridlines read cleanly. */
function niceMax(value: number) {
  if (!Number.isFinite(value) || value <= 0) return 100;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 2.5, 5, 10]) {
    if (value <= step * magnitude) return step * magnitude;
  }
  return 10 * magnitude;
}

function clamped(value: number, limit: number) {
  return Math.sign(value) * Math.min(Math.abs(value), limit);
}

/**
 * Monotone cubic interpolation: smooth monthly totals without the overshoot
 * that a plain spline produces below zero.
 */
function curvePath(nodes: Array<{ x: number; y: number }>) {
  if (!nodes.length) return "";
  if (nodes.length === 1) return `M ${nodes[0].x} ${nodes[0].y}`;
  const spans = nodes.map((node, index) =>
    index ? node.x - nodes[index - 1].x : 0,
  );
  const slopes = spans.map((span, index) =>
    index ? (nodes[index].y - nodes[index - 1].y) / (span || 1) : 0,
  );
  const tangents = nodes.map((_, index) => {
    if (index === 0) return slopes[1];
    if (index === nodes.length - 1) return slopes[index];
    return slopes[index] * slopes[index + 1] <= 0
      ? 0
      : (slopes[index] + slopes[index + 1]) / 2;
  });
  for (let index = 1; index < nodes.length; index += 1) {
    const limit = 3 * Math.abs(slopes[index]);
    tangents[index - 1] = clamped(tangents[index - 1], limit);
    tangents[index] = clamped(tangents[index], limit);
  }
  return nodes.reduce((path, node, index) => {
    if (!index) return `M ${node.x} ${node.y}`;
    const previous = nodes[index - 1];
    const third = spans[index] / 3;
    return `${path} C ${previous.x + third} ${previous.y + tangents[index - 1] * third} ${node.x - third} ${node.y - tangents[index] * third} ${node.x} ${node.y}`;
  }, "");
}

function axisTickIndices(count: number) {
  if (count <= MAX_X_TICKS) {
    return Array.from({ length: count }, (_, index) => index);
  }
  const step = Math.ceil((count - 1) / (MAX_X_TICKS - 1));
  const indices: number[] = [];
  for (let index = 0; index < count; index += step) indices.push(index);
  if (indices[indices.length - 1] !== count - 1) {
    if (indices.length > 1 && count - 1 - indices[indices.length - 1] < step / 2) {
      indices.pop();
    }
    indices.push(count - 1);
  }
  return indices;
}

/**
 * Coral area chart for a month-by-month money series, with an optional second
 * series drawn as a reference line. Values are display summaries of canonical
 * records supplied by the owning feature; the data table repeats every figure
 * for keyboard and assistive-technology users.
 */
export function FinancialAreaChart({
  title,
  description,
  points,
  primaryLabel,
  secondaryLabel,
  emptyMessage = "No chartable amounts in the selected records.",
}: {
  title: string;
  description: string;
  points: FinancialAreaPoint[];
  primaryLabel: string;
  secondaryLabel?: string;
  emptyMessage?: string;
}) {
  const instanceId = useId().replaceAll(":", "");
  const [active, setActive] = useState<number | null>(null);
  const hasSecondary =
    Boolean(secondaryLabel) && points.some((point) => point.secondary != null);
  const currency =
    points.length && new Set(points.map((point) => point.currency)).size === 1
      ? points[0].currency
      : null;
  const { peak, domainMax } = useMemo(() => {
    const maximum = Math.max(
      0,
      ...points.flatMap((point) => [
        point.primary,
        hasSecondary ? (point.secondary ?? 0) : 0,
      ]),
    );
    return { peak: maximum, domainMax: niceMax(maximum) };
  }, [points, hasSecondary]);
  const x = (index: number) =>
    LEFT +
    (points.length < 2
      ? PLOT_WIDTH / 2
      : (index * PLOT_WIDTH) / (points.length - 1));
  const y = (value: number) =>
    TOP + ((domainMax - Math.max(0, value)) / domainMax) * PLOT_HEIGHT;
  const tickIndices = axisTickIndices(points.length);
  const primaryPath = curvePath(
    points.map((point, index) => ({ x: x(index), y: y(point.primary) })),
  );
  const singlePoint = points.length === 1;
  const areaPath = singlePoint
    ? `M ${LEFT} ${y(points[0].primary)} L ${WIDTH - RIGHT} ${y(points[0].primary)} L ${WIDTH - RIGHT} ${BASELINE} L ${LEFT} ${BASELINE} Z`
    : `${primaryPath} L ${x(points.length - 1)} ${BASELINE} L ${x(0)} ${BASELINE} Z`;
  const secondaryPath = hasSecondary
    ? curvePath(
        points.map((point, index) => ({
          x: x(index),
          y: y(point.secondary ?? 0),
        })),
      )
    : "";
  const activePoint = active === null ? null : points[active];
  const activeLeft = active === null ? 0 : (x(active) / WIDTH) * 100;
  const activeTop = activePoint ? (y(activePoint.primary) / HEIGHT) * 100 : 0;

  if (!points.length || peak <= 0) {
    return (
      <figure className="rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] p-3 sm:p-4">
        <figcaption>
          <h3 className="text-sm font-semibold text-[var(--vms-ink)]">
            {title}
          </h3>
          <p className="mt-0.5 text-xs leading-5 text-[var(--vms-ink-muted)]">
            {description}
          </p>
        </figcaption>
        <p className="mt-3 rounded-md bg-[var(--vms-surface)] px-3 py-6 text-center text-xs text-[var(--vms-ink-muted)]">
          {emptyMessage}
        </p>
      </figure>
    );
  }

  return (
    <figure
      aria-labelledby={`${instanceId}-heading`}
      className="rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] p-3 sm:p-4"
    >
      <figcaption className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3
            id={`${instanceId}-heading`}
            className="text-sm font-semibold text-[var(--vms-ink)]"
          >
            {title}
          </h3>
          <p className="mt-0.5 max-w-2xl text-xs leading-5 text-[var(--vms-ink-muted)]">
            {description}
          </p>
        </div>
        {currency ? (
          <p className="shrink-0 text-[11px] text-[var(--vms-ink-muted)]">
            All values in {currency}
          </p>
        ) : null}
      </figcaption>

      <div className="relative mt-3">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="block h-auto w-full"
          aria-hidden="true"
          focusable="false"
          onPointerLeave={() => setActive(null)}
        >
          <defs>
            <linearGradient
              id={`${instanceId}-remaining`}
              x1="0"
              x2="0"
              y1="0"
              y2="1"
            >
              <stop offset="0%" stopColor={CORAL} stopOpacity="0.26" />
              <stop offset="65%" stopColor={CORAL} stopOpacity="0.07" />
              <stop offset="100%" stopColor={CORAL} stopOpacity="0" />
            </linearGradient>
          </defs>

          {GRID_FRACTIONS.map((fraction) => {
            const lineY = TOP + fraction * PLOT_HEIGHT;
            return (
              <g key={fraction}>
                <line
                  x1={LEFT}
                  x2={WIDTH - RIGHT}
                  y1={lineY}
                  y2={lineY}
                  stroke="var(--vms-line)"
                  strokeWidth="1"
                />
                <text
                  x={LEFT - 10}
                  y={lineY + 4}
                  textAnchor="end"
                  fill="var(--vms-ink-muted)"
                  fontSize="11"
                >
                  {formatCompactAmount(domainMax * (1 - fraction))}
                </text>
              </g>
            );
          })}

          {tickIndices.map((index) => (
            <text
              key={`tick-${points[index].label}`}
              x={x(index)}
              y={HEIGHT - 10}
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
              {points[index].label}
            </text>
          ))}

          <path d={areaPath} fill={`url(#${instanceId}-remaining)`} />

          {hasSecondary ? (
            <path
              d={secondaryPath}
              fill="none"
              stroke="var(--vms-data-secondary)"
              strokeWidth="2"
              strokeDasharray="5 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          <path
            d={primaryPath}
            fill="none"
            stroke={CORAL}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {singlePoint ? (
            <line
              x1={LEFT}
              x2={WIDTH - RIGHT}
              y1={y(points[0].primary)}
              y2={y(points[0].primary)}
              stroke={CORAL}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          ) : null}

          {active !== null ? (
            <line
              x1={x(active)}
              x2={x(active)}
              y1={TOP}
              y2={BASELINE}
              stroke="var(--vms-line-strong)"
              strokeDasharray="3 4"
            />
          ) : null}

          {points.map((point, index) => {
            const emphasised = active === index;
            return (
              <circle
                key={`point-${point.label}`}
                cx={x(index)}
                cy={y(point.primary)}
                r={emphasised ? 5 : 3}
                fill={emphasised ? CORAL : "var(--vms-surface)"}
                stroke={CORAL}
                strokeWidth="2"
              />
            );
          })}

          {points.map((point, index) => {
            const from =
              index === 0 ? LEFT : (x(index - 1) + x(index)) / 2;
            const to =
              index === points.length - 1
                ? WIDTH - RIGHT
                : (x(index) + x(index + 1)) / 2;
            return (
              <rect
                key={`hit-${point.label}`}
                x={from}
                y={TOP}
                width={Math.max(to - from, 1)}
                height={PLOT_HEIGHT}
                fill="transparent"
                onPointerEnter={() => setActive(index)}
              />
            );
          })}
        </svg>

        {activePoint ? (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-[var(--vms-line)] bg-[var(--vms-surface)] px-2.5 py-1.5 shadow-sm"
            style={{
              left: `${Math.min(Math.max(activeLeft, 12), 88)}%`,
              top: `${activeTop}%`,
              marginTop: -10,
            }}
          >
            <p className="text-[11px] font-semibold text-[var(--vms-ink)]">
              {activePoint.label}
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--vms-ink-muted)]">
              <span
                aria-hidden
                className="size-1.5 rounded-full"
                style={{ backgroundColor: CORAL }}
              />
              {primaryLabel}: {formatMoney(activePoint.primary, activePoint.currency)}
            </p>
            {hasSecondary ? (
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--vms-ink-muted)]">
                <span
                  aria-hidden
                  className="h-0 w-2.5 border-t-2 border-dashed border-[var(--vms-data-secondary)]"
                />
                {secondaryLabel}: {formatMoney(activePoint.secondary ?? 0, activePoint.currency)}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--vms-line)] pt-2 text-xs text-[var(--vms-ink-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className="h-1.5 w-4 rounded-full"
            style={{ backgroundColor: CORAL }}
          />
          {primaryLabel}
        </span>
        {hasSecondary ? (
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className="h-0 w-4 border-t-2 border-dashed border-[var(--vms-data-secondary)]"
            />
            {secondaryLabel}
          </span>
        ) : null}
      </div>

      <details className="mt-2 text-xs">
        <summary className="min-h-9 cursor-pointer content-center font-medium text-[var(--vms-ink-muted)] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]">
          View chart data
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left">
            <caption className="sr-only">{title} values</caption>
            <thead>
              <tr className="border-b border-[var(--vms-line)] text-[var(--vms-ink-muted)]">
                <th scope="col" className="py-1 pr-3 font-medium">
                  Period
                </th>
                <th scope="col" className="py-1 pr-3 text-right font-medium">
                  {primaryLabel}
                </th>
                {hasSecondary ? (
                  <th scope="col" className="py-1 text-right font-medium">
                    {secondaryLabel}
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr
                  key={`row-${point.label}`}
                  className="border-b border-[var(--vms-line)] last:border-0"
                >
                  <th scope="row" className="py-1 pr-3 font-medium">
                    {point.label}
                  </th>
                  <td className="py-1 pr-3 text-right tabular-nums">
                    {formatMoney(point.primary, point.currency)}
                  </td>
                  {hasSecondary ? (
                    <td className="py-1 text-right tabular-nums">
                      {formatMoney(point.secondary ?? 0, point.currency)}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
