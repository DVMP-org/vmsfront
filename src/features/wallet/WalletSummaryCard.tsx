"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Info, Lock, Wallet } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { formatMoney } from "@/lib/currency";
import { formatTime } from "@/lib/datetime";
import {
  EmptyRow,
  IconTile,
  SectionCard,
  surfaceClass,
} from "@/features/place-workspace/ui";
import { cn } from "@/lib/utils";

import { FundWalletDialog } from "./FundWalletDialog";
import { WalletActivityTrend } from "./WalletActivityTrend";
import { useWallet, useWalletActivityTrend } from "./queries";

function asOf(value?: string | null) {
  if (!value) return null;
  return formatTime(value);
}

/**
 * The Party's wallet balance. This is core functionality, not part of any
 * plugin: electricity, charges and any other module render the same card.
 *
 * `compact` is the inline variant used inside a module page; `full` is the
 * workspace hero. Both read the same server-derived figures — nothing here
 * computes a balance.
 */
export function WalletSummaryCard({
  placeId,
  showFundAction = true,
  variant = "compact",
  className,
  timezone = "UTC",
  selectedDate,
  onSelectDate,
}: {
  placeId: string;
  showFundAction?: boolean;
  variant?: "compact" | "full";
  className?: string;
  timezone?: string | null;
  selectedDate?: string | null;
  onSelectDate?: (date: string) => void;
}) {
  const walletQuery = useWallet(placeId);
  const [fundOpen, setFundOpen] = useState(false);
  const [range, setRange] = useState(30);
  const trend = useWalletActivityTrend(
    variant === "full" ? placeId : null,
    range,
    timezone || "UTC",
  );
  const wallet = walletQuery.data;
  const frozen = wallet?.status === "frozen";
  const closed = wallet?.status === "closed";
  const canFund = Boolean(wallet) && !frozen && !closed;

  const dialog = showFundAction ? (
    <FundWalletDialog
      placeId={placeId}
      open={fundOpen}
      onOpenChange={setFundOpen}
    />
  ) : null;

  if (!wallet) {
    if (walletQuery.isLoading && variant === "full") {
      return (
        <section
          className={cn(surfaceClass, "overflow-hidden", className)}
          role="status"
          aria-label="Loading wallet"
          aria-busy="true"
        >
          <div className="space-y-6 p-4 sm:p-6">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
              <div className="space-y-3">
                <div className="h-5 w-32 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
                <div className="h-10 w-56 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
                <div className="h-3 w-48 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
              </div>
              <div className="flex gap-2">
                <div className="h-9 w-28 animate-pulse motion-reduce:animate-none rounded-md bg-[var(--vms-surface-subtle)]" />
                <div className="h-9 w-28 animate-pulse motion-reduce:animate-none rounded-md bg-[var(--vms-surface-subtle)]" />
              </div>
            </div>
            <div className="rounded-lg border border-[var(--vms-line)] p-4">
              <div className="flex justify-between gap-3">
                <div className="h-4 w-28 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
                <div className="h-8 w-36 animate-pulse motion-reduce:animate-none rounded-full bg-[var(--vms-surface-subtle)]" />
              </div>
              <div className="relative mt-4 h-44 overflow-hidden rounded-md bg-[var(--vms-surface-subtle)]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 640 150"
                  preserveAspectRatio="none"
                  className="absolute inset-0 h-full w-full opacity-60"
                >
                  <path
                    d="M0 118 C54 110 63 100 108 104 S179 65 224 78 S295 91 333 58 S410 82 448 54 S514 42 553 52 S604 20 640 27"
                    fill="none"
                    stroke="var(--vms-line-strong)"
                    strokeWidth="3"
                    strokeDasharray="7 7"
                  />
                </svg>
              </div>
            </div>
            <div className="border-t border-[var(--vms-line)] pt-4">
              <div className="h-3 w-64 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
            </div>
          </div>
          <span className="sr-only">
            Loading wallet balance and activity trend
          </span>
        </section>
      );
    }
    return (
      <SectionCard
        title="Wallet"
        description="Your wallet balance in this organization."
        className={className}
      >
        {walletQuery.isLoading ? (
          <div className="space-y-2" role="status" aria-label="Loading wallet">
            <div className="h-8 w-40 animate-pulse motion-reduce:animate-none rounded-md bg-[var(--vms-surface-subtle)]" />
            <div className="h-3 w-56 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
          </div>
        ) : walletQuery.isError ? (
          <EmptyRow
            icon={Wallet}
            title="Wallet unavailable"
            description="Your wallet could not be loaded. Try again in a moment."
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => walletQuery.refetch()}
              >
                Retry
              </Button>
            }
          />
        ) : (
          <EmptyRow
            icon={Wallet}
            title="No wallet yet"
            description="A wallet is created the first time you need one."
          />
        )}
      </SectionCard>
    );
  }

  const available = Number(wallet.available);
  const timestamp = asOf(wallet.as_of);
  const days = trend.data?.days ?? [];
  const firstBalance = days[0]?.opening_minor;
  const lastBalance = days.at(-1)?.closing_minor;
  const change =
    firstBalance != null && lastBalance != null
      ? lastBalance - firstBalance
      : null;
  const percent = firstBalance
    ? Math.abs((change ?? 0) / firstBalance) * 100
    : null;

  if (variant === "compact") {
    return (
      <SectionCard
        title="Wallet"
        description="Your wallet pays for electricity and other bills in this organization."
        className={className}
        action={
          showFundAction ? (
            <Button
              size="sm"
              variant="outline"
              disabled={!canFund}
              onClick={() => setFundOpen(true)}
            >
              {frozen ? "Wallet frozen" : "Fund wallet"}
            </Button>
          ) : undefined
        }
      >
        <div className="flex items-center gap-3">
          <IconTile icon={Wallet} tone={frozen ? "warning" : "coral"} />
          <div className="min-w-0">
            <p className="text-lg font-semibold tabular-nums">
              {formatMoney(available)} available
            </p>
            <p className="text-xs text-[var(--vms-ink-muted)]">
              {formatMoney(Number(wallet.held))} held ·{" "}
              {formatMoney(Number(wallet.posted))} posted · {wallet.currency}
            </p>
          </div>
        </div>
        {dialog}
      </SectionCard>
    );
  }

  return (
    <section
      className={cn(surfaceClass, "overflow-hidden", className)}
      aria-labelledby="wallet-balance-heading"
    >
      <div className="p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2
                id="wallet-balance-heading"
                className="text-base font-semibold text-[var(--vms-ink)]"
              >
                Wallet Balance
              </h2>
              <span
                title="Available balance is posted balance less funds held for in-flight purchases"
                aria-label="About wallet balance"
              >
                <Info
                  aria-hidden
                  className="size-4 text-[var(--vms-ink-muted)]"
                />
              </span>
            </div>
            <p className="mt-1 flex flex-wrap items-baseline gap-2 text-[34px] font-bold leading-tight tracking-[-0.035em] text-[var(--vms-ink)] tabular-nums sm:text-[38px]">
              {formatMoney(available)}
              <span className="text-sm font-semibold tracking-normal text-[var(--vms-ink-muted)]">
                {wallet.currency}
              </span>
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              {change != null ? (
                <span
                  className={`font-semibold tabular-nums ${change >= 0 ? "text-[var(--vms-success)]" : "text-[var(--vms-danger)]"}`}
                >
                  {change >= 0 ? "↗ +" : "↘ −"}
                  {formatMoney(Math.abs(change) / 100, wallet.currency)}
                  {percent != null ? ` (${percent.toFixed(1)}%)` : ""}
                </span>
              ) : null}
              <span className="text-[var(--vms-ink-muted)]">
                in last {range === 365 ? "year" : `${range} days`}
                {timestamp ? ` · updated ${timestamp}` : ""}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            {frozen ? (
              <Badge variant="warning">
                <Lock aria-hidden className="h-3 w-3" /> Frozen
              </Badge>
            ) : closed ? (
              <Badge variant="danger">Closed</Badge>
            ) : (
              <Badge variant="success">Active</Badge>
            )}
            {showFundAction ? (
              <Button
                size="sm"
                variant="outline"
                disabled={!canFund}
                onClick={() => setFundOpen(true)}
              >
                {frozen ? "Wallet frozen" : "Top Up Wallet"}
              </Button>
            ) : null}
            {canFund ? (
              <Button size="sm" asChild>
                <Link href={`/workspace/${placeId}/charges`}>Make Payment</Link>
              </Button>
            ) : (
              <Button size="sm" disabled>
                Make Payment
              </Button>
            )}
          </div>
        </div>

        <WalletActivityTrend
          trend={trend}
          range={range}
          onRangeChange={setRange}
          selectedDate={selectedDate}
          onSelectDate={onSelectDate}
        />

        {frozen ? (
          <p className="mt-4 rounded-md border border-[var(--vms-warning)]/30 bg-[var(--vms-warning-subtle)] px-3 py-2 text-xs leading-5 text-[var(--vms-ink)]">
            This wallet is frozen, so it cannot fund a purchase. Ask the
            organization administrator to review it.
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--vms-line)] pt-3 text-xs">
          <Link
            href={`/workspace/${placeId}/charges`}
            className="inline-flex min-h-9 items-center gap-1 font-semibold text-[var(--vms-ink)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            Pay a charge from this wallet{" "}
            <ArrowUpRight aria-hidden className="h-3.5 w-3.5" />
          </Link>
          <span className="text-[var(--vms-ink-muted)]">
            One wallet per Party and currency. It is never shared between
            organizations.
          </span>
        </div>
      </div>
      {dialog}
    </section>
  );
}
