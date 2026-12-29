"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ReceiptText,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { EmptyRow } from "@/features/place-workspace/ui";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { formatMoney } from "@/lib/currency";
import { formatDateTime } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import type { WalletJournalEntry } from "./api";
import { kindLabel, matchesSearch, toCsv } from "./lib";
import { useWalletActivity } from "./queries";
import { WalletReceiptDrawer } from "./WalletReceiptDrawer";

const PAGE_SIZE = 6;
function WalletActivitySkeleton() {
  return (
    <div
      className="mt-4 overflow-hidden rounded-md border border-[var(--vms-line)]"
      role="status"
      aria-label="Loading transactions"
      aria-busy="true"
    >
      <div className="hidden grid-cols-[19%_15%_13%_1fr_15%] gap-3 bg-[var(--vms-surface-subtle)] px-3 py-3 md:grid">
        {[0, 1, 2, 3, 4].map((item) => (
          <span
            key={item}
            className="h-3 w-16 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-line)]"
          />
        ))}
      </div>
      <div className="divide-y divide-[var(--vms-line)]">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <div
            key={item}
            className="grid gap-2 px-3 py-3 md:grid-cols-[19%_15%_13%_1fr_15%] md:items-center md:gap-3"
          >
            <div className="h-3 w-28 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
            <div className="h-3 w-24 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
            <div className="h-5 w-20 animate-pulse motion-reduce:animate-none rounded-full bg-[var(--vms-surface-subtle)]" />
            <div className="h-3 w-4/5 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
            <div className="ml-auto h-3 w-24 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)] md:ml-0 md:justify-self-end" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading posted wallet transaction rows</span>
    </div>
  );
}
const CATEGORIES = [
  { value: "all", label: "All Categories" },
  { value: "funding", label: "Top-ups" },
  { value: "settlement", label: "Payments" },
  { value: "refund", label: "Refunds" },
  { value: "adjustment", label: "Adjustments" },
];
const BADGE: Record<string, string> = {
  funding: "bg-[#e5f6e8] text-[#167c36]",
  settlement: "bg-[#ffebe3] text-[#d54321]",
  refund: "bg-[#e7f0ff] text-[#2866b0]",
  adjustment: "bg-[#f1e7ff] text-[#7440a7]",
};

export function WalletActivityList({
  placeId,
  selectedDate,
  timezone = "UTC",
  onClearSelectedDate,
}: {
  placeId: string;
  selectedDate?: string | null;
  timezone?: string;
  onClearSelectedDate?: () => void;
}) {
  const queryConfig = useMemo(
    () => ({
      page: { defaultValue: 1 },
      kind: { defaultValue: "all" },
      search: { defaultValue: "" },
    }),
    [],
  );
  const { initializeFromUrl, syncToUrl } = useUrlQuerySync({
    config: queryConfig,
    skipInitialSync: true,
  });
  const [page, setPage] = useState(() => initializeFromUrl("page"));
  const [kind, setKind] = useState(() => initializeFromUrl("kind") || "all");
  const [search, setSearch] = useState(() => initializeFromUrl("search") || "");
  const [selected, setSelected] = useState<WalletJournalEntry | null>(null);
  useEffect(() => {
    syncToUrl({ page, kind, search });
  }, [kind, page, search, syncToUrl]);
  useEffect(() => {
    setPage(1);
  }, [selectedDate]);

  const activity = useWalletActivity(placeId, page, PAGE_SIZE, {
    kind: kind === "all" ? undefined : kind,
    createdOn: selectedDate || undefined,
    timezone,
  });
  const items = useMemo(() => activity.data?.items ?? [], [activity.data]);
  const visible = useMemo(
    () => items.filter((item) => matchesSearch(item, search)),
    [items, search],
  );
  const total = activity.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const firstPage = Math.max(1, Math.min(page - 2, pageCount - 4));
  const pageNumbers = Array.from(
    { length: Math.min(5, pageCount) },
    (_, index) => firstPage + index,
  );

  const exportCsv = () => {
    const url = URL.createObjectURL(
      new Blob([toCsv(visible)], { type: "text/csv;charset=utf-8;" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `wallet-transactions-page-${page}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const badge = (entry: WalletJournalEntry) => (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${BADGE[entry.kind] ?? "bg-[var(--vms-surface-subtle)] text-[var(--vms-ink)]"}`}
    >
      {kindLabel(entry.kind)}
    </span>
  );
  const amount = (entry: WalletJournalEntry) => (
    <span
      className={`font-semibold tabular-nums ${entry.direction === "credit" ? "text-[#178c3e]" : "text-[#d74321]"}`}
    >
      {entry.direction === "credit" ? "+" : "−"}
      {formatMoney(Number(entry.amount), entry.currency)}
    </span>
  );

  return (
    <section
      aria-labelledby="wallet-transactions-heading"
      className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 shadow-sm sm:p-6"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2
            id="wallet-transactions-heading"
            className="text-lg font-semibold text-[var(--vms-ink)]"
          >
            Transactions
          </h2>
          {selectedDate ? (
            <p className="text-xs text-[var(--vms-ink-muted)]">
              Posted journals for {selectedDate}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="relative block sm:w-80">
            <span className="sr-only">Search transactions on this page</span>
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--vms-ink-muted)]"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search this page by reference, amount, or note..."
              className="h-9 w-full rounded-md border border-[var(--vms-line)] bg-white pl-9 pr-3 text-sm text-[var(--vms-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
            />
          </label>
          <label>
            <span className="sr-only">Filter transaction category</span>
            <select
              value={kind}
              onChange={(event) => {
                setKind(event.target.value);
                setPage(1);
              }}
              className="h-9 w-full rounded-md border border-[var(--vms-line)] bg-white px-3 text-sm text-[var(--vms-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] sm:w-auto"
            >
              {CATEGORIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      {selectedDate ? (
        <div className="mt-3">
          <Button size="sm" variant="outline" onClick={onClearSelectedDate}>
            Clear date
          </Button>
        </div>
      ) : null}
      {activity.isError && activity.data ? (
        <div className="mt-3">
          <InlineAlert tone="warning" title="Transactions may be out of date">
            {parseApiError(activity.error).message}
          </InlineAlert>
        </div>
      ) : null}
      {activity.isLoading && !activity.data ? (
        <WalletActivitySkeleton />
      ) : activity.isError && !activity.data ? (
        <EmptyRow
          icon={ReceiptText}
          title="Transactions could not be loaded"
          description={parseApiError(activity.error).message}
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => void activity.refetch()}
            >
              Retry
            </Button>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyRow
          icon={ReceiptText}
          title={
            total
              ? "No transactions match this page search"
              : "No transactions yet"
          }
          description={
            total
              ? "Try another search, category, or page."
              : "Top-ups, payments, refunds and adjustments appear here when posted."
          }
        />
      ) : (
        <>
          <div className="mt-4 hidden overflow-hidden rounded-md border border-[var(--vms-line)] md:block">
            <table className="w-full table-fixed text-left text-sm">
              <caption className="sr-only">Posted wallet transactions</caption>
              <thead className="bg-[var(--vms-surface-subtle)] text-xs font-semibold text-[var(--vms-ink)]">
                <tr>
                  <th scope="col" className="w-[19%] px-3 py-2">
                    Date &amp; Time
                  </th>
                  <th scope="col" className="w-[15%] px-3 py-2">
                    Reference
                  </th>
                  <th scope="col" className="w-[13%] px-3 py-2">
                    Category
                  </th>
                  <th scope="col" className="px-3 py-2">
                    Description
                  </th>
                  <th scope="col" className="w-[15%] px-3 py-2 text-right">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((entry) => (
                  <tr
                    key={entry.id}
                    className="border-t border-[var(--vms-line)] hover:bg-[var(--vms-surface-subtle)]"
                  >
                    <td className="px-3 py-2 text-xs text-[var(--vms-ink)]">
                      {formatDateTime(entry.created_at, timezone)}
                    </td>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => setSelected(entry)}
                        className="font-medium text-[var(--vms-ink)] underline-offset-2 hover:text-[#d74321] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                      >
                        {entry.reference}
                      </button>
                    </td>
                    <td className="px-3 py-2">{badge(entry)}</td>
                    <td
                      className="truncate px-3 py-2 text-[var(--vms-ink)]"
                      title={entry.description ?? undefined}
                    >
                      {entry.description || kindLabel(entry.kind)}
                    </td>
                    <td className="px-3 py-2 text-right">{amount(entry)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="mt-4 divide-y divide-[var(--vms-line)] rounded-md border border-[var(--vms-line)] md:hidden">
            {visible.map((entry) => (
              <li key={entry.id} className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <button
                      type="button"
                      onClick={() => setSelected(entry)}
                      className="text-sm font-semibold text-[var(--vms-ink)] underline-offset-2 hover:underline"
                    >
                      {entry.reference}
                    </button>
                    <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                      {formatDateTime(entry.created_at, timezone)}
                    </p>
                  </div>
                  {amount(entry)}
                </div>
                <p className="mt-2 text-sm text-[var(--vms-ink)]">
                  {entry.description || kindLabel(entry.kind)}
                </p>
                <div className="mt-2">{badge(entry)}</div>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--vms-ink-muted)]">
        <div className="flex items-center gap-3">
          <span>
            Showing {visible.length} of {total} transactions
          </span>
          {visible.length ? (
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1 hover:text-[var(--vms-ink)]"
            >
              <Download aria-hidden className="size-3" /> Export page
            </button>
          ) : null}
        </div>
        {pageCount > 1 ? (
          <nav
            aria-label="Transaction pages"
            className="flex items-center gap-1"
          >
            <button
              type="button"
              aria-label="Previous page"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
              className="grid size-8 place-items-center rounded border border-[var(--vms-line)] disabled:opacity-40"
            >
              <ChevronLeft aria-hidden className="size-4" />
            </button>
            {pageNumbers.map((number) => (
              <button
                key={number}
                type="button"
                aria-label={`Page ${number}`}
                aria-current={page === number ? "page" : undefined}
                onClick={() => setPage(number)}
                className={`size-8 rounded border ${page === number ? "border-[#ff6b4a] bg-[#ff6b4a] text-white" : "border-[var(--vms-line)] text-[var(--vms-ink)]"}`}
              >
                {number}
              </button>
            ))}
            <button
              type="button"
              aria-label="Next page"
              disabled={page >= pageCount}
              onClick={() => setPage(page + 1)}
              className="grid size-8 place-items-center rounded border border-[var(--vms-line)] disabled:opacity-40"
            >
              <ChevronRight aria-hidden className="size-4" />
            </button>
          </nav>
        ) : null}
      </div>
      <WalletReceiptDrawer entry={selected} onClose={() => setSelected(null)} />
    </section>
  );
}
