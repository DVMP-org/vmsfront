"use client";

import type { ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckSquare,
  Inbox,
  SearchX,
  Square,
  TriangleAlert,
  RefreshCw,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./Table";
import type { Column } from "./DataTable";

type SortDirection = "asc" | "desc" | null;
type SortState = { column: string; direction: SortDirection };

function EmptyState({
  hasActiveFilters,
  emptyMessage,
  emptyAction,
  onClearAll,
}: {
  hasActiveFilters: boolean;
  emptyMessage: string;
  emptyAction?: ReactNode;
  onClearAll: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-10 text-center text-sm text-[var(--vms-ink-muted)]">
      {hasActiveFilters ? (
        <SearchX className="h-6 w-6" aria-hidden="true" />
      ) : (
        <Inbox className="h-6 w-6" aria-hidden="true" />
      )}
      <p className="font-medium text-[var(--vms-ink)]">
        {hasActiveFilters
          ? "Nothing matches the current search and filters."
          : emptyMessage}
      </p>
      {hasActiveFilters ? (
        <Button variant="outline" size="sm" onClick={onClearAll}>
          Clear search and filters
        </Button>
      ) : (
        emptyAction
      )}
    </div>
  );
}

function GeneratedMobileSummary<T extends Record<string, any>>({
  row,
  columns,
}: {
  row: T;
  columns: Column<T>[];
}) {
  const summaryColumns = columns.filter((column) => !column.mobileHide).slice(0, 4);
  const actionColumns = columns.filter(
    (column) =>
      column.mobileHide &&
      column.accessor &&
      column.mobileAction,
  );
  const inferredActions =
    actionColumns.length > 0
      ? actionColumns
      : columns.filter(
          (column) =>
            column.mobileHide &&
            column.accessor &&
            /actions?/i.test(`${column.key} ${column.header}`),
        );

  return (
    <dl className="grid gap-3">
      {summaryColumns.map((column, index) => (
        <div
          key={column.key}
          className={cn(
            "grid min-w-0 gap-1",
            index === 0
              ? "border-b border-[var(--vms-line)] pb-3"
              : "grid-cols-[minmax(5.5rem,0.8fr)_minmax(0,1.2fr)] items-start gap-3",
          )}
        >
          <dt
            className={cn(
              "text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]",
              index === 0 && "sr-only",
            )}
          >
            {column.header}
          </dt>
          <dd
            className={cn(
              "min-w-0 text-sm text-[var(--vms-ink)]",
              index === 0 && "text-base font-semibold leading-6",
            )}
          >
            {column.accessor
              ? column.accessor(row)
              : String(row[column.key] ?? "—")}
          </dd>
        </div>
      ))}
      {inferredActions.length ? (
        <div className="grid min-w-0 grid-cols-[minmax(5.5rem,0.8fr)_minmax(0,1.2fr)] items-center gap-3 border-t border-[var(--vms-line)] pt-3">
          <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
            Actions
          </dt>
          <dd className="flex min-w-0 flex-wrap items-center gap-2 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_button]:min-h-11">
            {inferredActions.map((column) => (
              <span className="contents" key={column.key}>
                {column.accessor?.(row)}
              </span>
            ))}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

export function DataTableResults<T extends Record<string, any>>({
  data,
  visibleColumns,
  isLoading,
  errorMessage,
  isStale,
  staleMessage,
  onRetry,
  tableLabel,
  scrollHint,
  viewMode,
  selectable,
  selected,
  onToggleRowSelection,
  onToggleSelectAll,
  allSelected,
  someSelected,
  density,
  sortState,
  onSort,
  emptyMessage,
  emptyAction,
  hasActiveFilters,
  onClearAll,
  rowIdOf,
  selectedCountOnPage,
  rowClassName,
  enableRowStriping,
  mobileSummary,
  renderCard,
}: {
  data: T[];
  visibleColumns: Column<T>[];
  isLoading?: boolean | null;
  errorMessage?: string | null;
  isStale: boolean;
  staleMessage: string;
  onRetry?: () => void;
  tableLabel: string;
  scrollHint?: string;
  viewMode: "table" | "cards";
  selectable: boolean;
  selected: Set<string>;
  onToggleRowSelection: (id: string) => void;
  onToggleSelectAll: () => void;
  allSelected: boolean;
  someSelected: boolean;
  density: "compact" | "comfortable";
  sortState: SortState;
  onSort: (columnKey: string) => void;
  emptyMessage: string;
  emptyAction?: ReactNode;
  hasActiveFilters: boolean;
  onClearAll: () => void;
  rowIdOf: (row: T) => string;
  selectedCountOnPage: number;
  rowClassName?: (row: T) => string;
  enableRowStriping: boolean;
  mobileSummary?: (row: T) => ReactNode;
  renderCard?: (row: T) => ReactNode;
}) {
  const empty = (
    <EmptyState
      hasActiveFilters={Boolean(hasActiveFilters)}
      emptyMessage={emptyMessage}
      emptyAction={emptyAction}
      onClearAll={onClearAll}
    />
  );

  return (
    <div className="w-full overflow-hidden">
      {isLoading ? (
        <div
          className="space-y-px rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-line)]"
          role="status"
          aria-label="Loading collection"
        >
          {Array.from({ length: 5 }, (_, index) => (
            <div
              key={index}
              className="grid grid-cols-[2rem_minmax(0,2fr)_minmax(0,1fr)_6rem] items-center gap-3 bg-[var(--vms-surface)] px-4 py-3"
            >
              <span className="h-4 w-4 animate-pulse rounded bg-[var(--vms-surface-subtle)] motion-reduce:animate-none" />
              <span className="h-4 max-w-64 animate-pulse rounded bg-[var(--vms-surface-subtle)] motion-reduce:animate-none" />
              <span className="h-4 max-w-36 animate-pulse rounded bg-[var(--vms-surface-subtle)] motion-reduce:animate-none" />
              <span className="h-6 animate-pulse rounded-full bg-[var(--vms-surface-subtle)] motion-reduce:animate-none" />
            </div>
          ))}
        </div>
      ) : (
        <div className="relative">
          {errorMessage ? (
            <div
              className="mb-3 flex flex-col gap-2 rounded-md border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] px-3 py-2 text-sm text-[var(--vms-ink)] sm:flex-row sm:items-center sm:justify-between"
              role="alert"
            >
              <span className="flex items-center gap-2">
                <TriangleAlert className="h-4 w-4 flex-none" aria-hidden="true" />
                {errorMessage}
              </span>
              {onRetry ? (
                <Button variant="outline" size="sm" onClick={onRetry}>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Retry
                </Button>
              ) : null}
            </div>
          ) : null}
          {isStale ? (
            <div
              className="mb-3 flex flex-col gap-2 rounded-md border border-[var(--vms-warning)] bg-[var(--vms-warning-subtle)] px-3 py-2 text-sm text-[var(--vms-ink)] sm:flex-row sm:items-center sm:justify-between"
              role="status"
            >
              <span className="flex items-center gap-2">
                <TriangleAlert className="h-4 w-4 flex-none" aria-hidden="true" />
                {staleMessage}
              </span>
              {onRetry ? (
                <Button variant="outline" size="sm" onClick={onRetry}>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Retry
                </Button>
              ) : null}
            </div>
          ) : null}

          {selectable && data.length > 0 ? (
            <div
              className={cn(
                "mb-3 flex min-h-11 items-center justify-between gap-3 rounded-md border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 py-2",
                viewMode === "cards" ? "flex" : "md:hidden",
              )}
            >
              <span className="text-xs text-[var(--vms-ink-muted)] sm:text-sm">
                {selectedCountOnPage} of {data.length} rows selected on this page
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onToggleSelectAll}
                aria-pressed={allSelected}
                aria-label={`${allSelected ? "Deselect" : "Select"} all ${data.length} rows on this page`}
                className="min-h-11 shrink-0 gap-2"
              >
                {allSelected ? (
                  <CheckSquare className="h-4 w-4" aria-hidden="true" />
                ) : someSelected ? (
                  <span
                    className="grid h-4 w-4 place-items-center rounded-sm border border-current"
                    aria-hidden="true"
                  >
                    <span className="h-0.5 w-2 bg-current" />
                  </span>
                ) : (
                  <Square className="h-4 w-4" aria-hidden="true" />
                )}
                {allSelected ? "Deselect page" : "Select page"}
              </Button>
            </div>
          ) : null}

          <div className={viewMode === "cards" ? "hidden" : "hidden md:block"}>
            <Table
              aria-label={tableLabel}
              className="min-w-full text-xs sm:text-sm"
              scrollLabel={tableLabel}
              scrollHint={scrollHint}
            >
              <TableHeader>
                <TableRow>
                  {selectable ? (
                    <TableHead className="w-12">
                      <button
                        type="button"
                        onClick={onToggleSelectAll}
                        className="flex min-h-11 min-w-11 items-center justify-center rounded p-1 transition-colors hover:bg-[var(--vms-surface-subtle)]"
                        aria-label={allSelected ? "Deselect all" : "Select all"}
                      >
                        {allSelected ? (
                          <CheckSquare className="h-4 w-4 text-[var(--vms-action)]" />
                        ) : someSelected ? (
                          <span className="h-4 w-4 rounded border-2 border-[var(--vms-action)] bg-[color-mix(in_srgb,var(--vms-action)_20%,transparent)]" />
                        ) : (
                          <Square className="h-4 w-4 text-[var(--vms-ink-muted)]" />
                        )}
                      </button>
                    </TableHead>
                  ) : null}
                  {visibleColumns.map((column) => (
                    <TableHead
                      key={column.key}
                      className={cn(
                        column.className,
                        column.responsiveHide === "sm" && "hidden sm:table-cell",
                        column.responsiveHide === "md" && "hidden md:table-cell",
                        column.responsiveHide === "lg" && "hidden lg:table-cell",
                        column.responsiveHide === "xl" && "hidden xl:table-cell",
                      )}
                      style={column.minWidth ? { minWidth: column.minWidth } : undefined}
                      aria-sort={
                        sortState.column === column.key && sortState.direction
                          ? sortState.direction === "asc" ? "ascending" : "descending"
                          : column.sortable ? "none" : undefined
                      }
                    >
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <span className="whitespace-nowrap">{column.header}</span>
                        {column.sortable ? (
                          <button
                            type="button"
                            onClick={() => onSort(column.key)}
                            className="flex min-h-11 min-w-11 items-center justify-center rounded transition-colors hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] md:min-h-8 md:min-w-8"
                            aria-label={`Sort by ${column.header}`}
                          >
                            {sortState.column === column.key ? (
                              sortState.direction === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />
                            ) : (
                              <ArrowUpDown className="h-4 w-4 text-[var(--vms-ink-muted)]" />
                            )}
                          </button>
                        ) : null}
                      </div>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={visibleColumns.length + (selectable ? 1 : 0)} className="text-center">
                      {empty}
                    </TableCell>
                  </TableRow>
                ) : (
                  data.map((row, index) => {
                    const rowId = rowIdOf(row);
                    const isSelected = selected.has(rowId);
                    return (
                      <TableRow
                        key={rowId || index}
                        className={cn(
                          "transition-colors hover:bg-[color-mix(in_srgb,var(--vms-surface-subtle)_50%,transparent)]",
                          enableRowStriping && index % 2 === 0 && "bg-[color-mix(in_srgb,var(--vms-surface-subtle)_30%,transparent)]",
                          rowClassName?.(row),
                          isSelected && "bg-[color-mix(in_srgb,var(--vms-action)_8%,transparent)]",
                        )}
                      >
                        {selectable ? (
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => onToggleRowSelection(rowId)}
                              className="flex min-h-9 min-w-9 items-center justify-center rounded p-1 transition-colors hover:bg-[var(--vms-surface-subtle)]"
                              aria-label={isSelected ? "Deselect row" : "Select row"}
                            >
                              {isSelected ? <CheckSquare className="h-4 w-4 text-[var(--vms-action)]" /> : <Square className="h-4 w-4 text-[var(--vms-ink-muted)]" />}
                            </button>
                          </TableCell>
                        ) : null}
                        {visibleColumns.map((column) => (
                          <TableCell
                            key={column.key}
                            className={cn(
                              column.className,
                              density === "compact" && "py-1.5",
                              column.responsiveHide === "sm" && "hidden sm:table-cell",
                              column.responsiveHide === "md" && "hidden md:table-cell",
                              column.responsiveHide === "lg" && "hidden lg:table-cell",
                              column.responsiveHide === "xl" && "hidden xl:table-cell",
                            )}
                            style={column.minWidth ? { minWidth: column.minWidth } : undefined}
                          >
                            {column.accessor ? column.accessor(row) : String(row[column.key] ?? "-")}
                          </TableCell>
                        ))}
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          <ul
            className={cn("grid gap-3 md:hidden", viewMode === "cards" && "hidden")}
            aria-label={`${tableLabel} row summaries`}
          >
            {data.length === 0 ? (
              <li className="rounded-[var(--vms-radius-surface)] border border-dashed border-[var(--vms-line-strong)] bg-[var(--vms-surface)]">
                {empty}
              </li>
            ) : (
              data.map((row, index) => {
                const rowId = rowIdOf(row);
                const isSelected = selected.has(rowId);
                return (
                  <li
                    key={rowId || index}
                    className={cn(
                      "rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4",
                      isSelected && "border-[var(--vms-ink)] bg-[var(--vms-surface-subtle)]",
                    )}
                  >
                    {selectable ? (
                      <label className="mb-3 flex min-h-11 items-center gap-2 text-xs font-medium">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleRowSelection(rowId)}
                          className="h-5 w-5 rounded border-[var(--vms-line-strong)]"
                        />
                        Select row
                      </label>
                    ) : null}
                    {mobileSummary ? mobileSummary(row) : <GeneratedMobileSummary row={row} columns={visibleColumns} />}
                  </li>
                );
              })
            )}
          </ul>

          {viewMode === "cards" ? (
            <div role="list" aria-label={`${tableLabel} cards`} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {data.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--vms-line)] bg-[var(--vms-surface)] sm:col-span-2 xl:col-span-3">
                  {empty}
                </div>
              ) : (
                data.map((row, index) => {
                  const rowId = rowIdOf(row);
                  const isSelected = selected.has(rowId);
                  return (
                    <article
                      role="listitem"
                      key={rowId || index}
                      className={cn(
                        "rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4",
                        isSelected && "border-[var(--vms-ink)] bg-[var(--vms-surface-subtle)]",
                      )}
                    >
                      {selectable ? (
                        <label className="mb-3 flex min-h-11 items-center gap-2 text-xs font-medium">
                          <input type="checkbox" checked={isSelected} onChange={() => onToggleRowSelection(rowId)} className="h-5 w-5 rounded border-[var(--vms-line-strong)]" />
                          Select row
                        </label>
                      ) : null}
                      {renderCard ? renderCard(row) : mobileSummary ? mobileSummary(row) : <GeneratedMobileSummary row={row} columns={visibleColumns} />}
                    </article>
                  );
                })
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
