"use client";

import { useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { InlineAlert } from "@/components/ui/InlineAlert";
import { parseApiError } from "@/lib/error-utils";
import type { WalletActivityTrend as TrendData } from "./api";
import {
  ALL_SERIES_KEYS,
  CATEGORY_SERIES,
  type WalletSeriesKey,
} from "./chart";
import { WalletActivityChart } from "./WalletActivityChart";

const ranges = [
  { days: 7, label: "7D" },
  { days: 30, label: "30D" },
  { days: 90, label: "90D" },
  { days: 365, label: "1Y" },
] as const;

export function WalletActivityTrend({
  trend,
  range,
  onRangeChange,
  selectedDate,
  onSelectDate,
}: {
  trend: UseQueryResult<TrendData>;
  range: number;
  onRangeChange: (days: number) => void;
  selectedDate?: string | null;
  onSelectDate?: (date: string) => void;
}) {
  const [visible, setVisible] = useState<Set<WalletSeriesKey>>(
    () => new Set(ALL_SERIES_KEYS),
  );
  const toggle = (key: WalletSeriesKey) =>
    setVisible((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const allVisible =
    visible.has("balance") &&
    CATEGORY_SERIES.every((series) => visible.has(series.key));
  const showAll = () => setVisible(new Set(ALL_SERIES_KEYS));

  return (
    <section
      aria-labelledby="wallet-activity-trend-heading"
      className="mt-5 border-t border-[var(--vms-line)] pt-4"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Toggle wallet chart series"
        >
          <button
            type="button"
            aria-pressed={allVisible}
            onClick={showAll}
            className={`min-h-8 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] ${
              allVisible
                ? "border-[#ff6b4a] bg-[#fff0ea] text-[#d9411b]"
                : "border-[var(--vms-line)] text-[var(--vms-ink)] hover:bg-[var(--vms-surface-subtle)]"
            }`}
          >
            All
          </button>
          {CATEGORY_SERIES.map((item) => {
            const isVisible = visible.has(item.key);
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={isVisible}
                onClick={() => toggle(item.key)}
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] ${
                  isVisible
                    ? "border-[#ff6b4a] bg-[#fff0ea] text-[#d9411b]"
                    : "border-[var(--vms-line)] text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)]"
                }`}
              >
                <i
                  className="size-2 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                {item.shortLabel}
              </button>
            );
          })}
        </div>
        <div
          className="flex flex-wrap gap-1.5"
          aria-label="Wallet chart date range"
        >
          {ranges.map((option) => (
            <button
              key={option.days}
              type="button"
              aria-pressed={range === option.days}
              onClick={() => onRangeChange(option.days)}
              className={`min-h-8 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] ${
                range === option.days
                  ? "border-[#ff6b4a] bg-[#fff0ea] text-[#d9411b]"
                  : "border-[var(--vms-line)] text-[var(--vms-ink)] hover:bg-[var(--vms-surface-subtle)]"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3
            id="wallet-activity-trend-heading"
            className="text-base font-semibold text-[var(--vms-ink)]"
          >
            Wallet Activity
          </h3>
          <p className="text-xs text-[var(--vms-ink-muted)]">
            Daily wallet balance and transactions by category. Toggle a series
            or select a date to inspect its journals.
          </p>
        </div>
        <p className="text-[11px] text-[var(--vms-ink-muted)]">
          Left axis: wallet balance · Right axis: category net
        </p>
      </div>

      {trend.isLoading && !trend.data ? (
        <div
          className="mt-4 h-64 animate-pulse motion-reduce:animate-none rounded-md bg-[var(--vms-surface-subtle)]"
          role="status"
          aria-label="Loading wallet balance chart"
        />
      ) : trend.isError && !trend.data ? (
        <div className="mt-4">
          <InlineAlert tone="warning" title="Wallet balance chart unavailable">
            {parseApiError(trend.error).message}
          </InlineAlert>
        </div>
      ) : (
        <WalletActivityChart
          points={trend.data?.days ?? []}
          currency={trend.data?.currency}
          visible={visible}
          onToggle={toggle}
          selectedDate={selectedDate}
          onSelectDate={onSelectDate}
        />
      )}
    </section>
  );
}
