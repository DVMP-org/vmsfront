"use client";

import type { ReactNode } from "react";
import { Button } from "./Button";
import type { Column } from "./DataTable.types";
import { InlineAlert } from "./Display";
import {
  IconArrowDown,
  IconArrowUp,
  IconArrowUpDown,
  IconCheckSquare,
  IconInbox,
  IconSearchX,
  IconSquare,
} from "./icons";
import { cn } from "./utils";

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
    <div className="vms-ui-datatable-empty">
      {hasActiveFilters ? (
        <IconSearchX className="vms-ui-datatable-empty__icon" />
      ) : (
        <IconInbox className="vms-ui-datatable-empty__icon" />
      )}
      <p className="vms-ui-datatable-empty__message">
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
  const summaryColumns = columns
    .filter((column) => !column.mobileHide)
    .slice(0, 4);
  const actionColumns = columns.filter(
    (column) => column.mobileHide && column.accessor && column.mobileAction,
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
    <dl className="vms-ui-datatable-mobile-summary">
      {summaryColumns.map((column, index) => (
        <div
          key={column.key}
          className={cn(
            "vms-ui-datatable-mobile-summary__row",
            index === 0 && "vms-ui-datatable-mobile-summary__primary",
          )}
        >
          <dt
            className={cn(
              "vms-ui-datatable-mobile-summary__dt",
              index === 0 && "vms-ui-sr-only",
            )}
          >
            {column.header}
          </dt>
          <dd
            className={cn(
              "vms-ui-datatable-mobile-summary__dd",
              index === 0 && "vms-ui-datatable-mobile-summary__dd-primary",
            )}
          >
            {column.accessor
              ? column.accessor(row)
              : String(row[column.key] ?? "—")}
          </dd>
        </div>
      ))}
      {inferredActions.length ? (
        <div className="vms-ui-datatable-mobile-summary__actions">
          <dt className="vms-ui-datatable-mobile-summary__dt">Actions</dt>
          <dd className="vms-ui-datatable-mobile-summary__actions-dd">
            {inferredActions.map((column) => (
              <span
                className="vms-ui-datatable-mobile-summary__action"
                key={column.key}
              >
                {column.accessor?.(row)}
              </span>
            ))}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

function responsiveHideClass(column: {
  responsiveHide?: "sm" | "md" | "lg" | "xl";
}): string | undefined {
  switch (column.responsiveHide) {
    case "sm":
      return "vms-ui-datatable-cell--hide-sm";
    case "md":
      return "vms-ui-datatable-cell--hide-md";
    case "lg":
      return "vms-ui-datatable-cell--hide-lg";
    case "xl":
      return "vms-ui-datatable-cell--hide-xl";
    default:
      return undefined;
  }
}

export function DataTableResults<T extends Record<string, any>>({
  data,
  visibleColumns,
  isLoading,
  isRetrying,
  errorMessage,
  isStale,
  staleMessage,
  onRetry,
  tableLabel,
  stickyFirstColumn,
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
  rowClassName,
  enableRowStriping,
  mobileSummary,
  renderCard,
  onRowClick,
}: {
  data: T[];
  visibleColumns: Column<T>[];
  isLoading?: boolean | null;
  isRetrying?: boolean;
  errorMessage?: string | null;
  isStale: boolean;
  staleMessage: string;
  onRetry?: () => void;
  tableLabel: string;
  stickyFirstColumn?: boolean;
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
  rowClassName?: (row: T) => string;
  enableRowStriping: boolean;
  mobileSummary?: (row: T) => ReactNode;
  renderCard?: (row: T) => ReactNode;
  onRowClick?: (row: T) => void;
}) {
  const empty = (
    <EmptyState
      hasActiveFilters={Boolean(hasActiveFilters)}
      emptyMessage={emptyMessage}
      emptyAction={emptyAction}
      onClearAll={onClearAll}
    />
  );

  const desktopRegionClassName = cn(
    "vms-ui-datatable-table-region",
    viewMode === "cards" && "vms-ui-datatable-table-region--hidden",
  );
  const mobileListClassName = cn(
    "vms-ui-datatable-mobile-list",
    viewMode === "cards" && "vms-ui-datatable-mobile-list--hidden",
  );

  const alertTitle = errorMessage
    ? isStale
      ? "Refresh failed; showing last loaded results"
      : "Results could not be loaded"
    : "Showing last loaded results";
  const alertDescription =
    errorMessage && isStale
      ? `${errorMessage} ${staleMessage}`
      : errorMessage || staleMessage;
  const alertTone = isStale || !errorMessage ? "warning" : "danger";

  return (
    <div className="vms-ui-datatable-results">
      {isLoading && data.length === 0 ? (
        <div
          className="vms-ui-datatable-skeleton"
          role="status"
          aria-label="Loading collection"
        >
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="vms-ui-datatable-skeleton__row">
              <span className="vms-ui-datatable-skeleton__bar vms-ui-datatable-skeleton__bar--check" />
              <span className="vms-ui-datatable-skeleton__bar vms-ui-datatable-skeleton__bar--wide" />
              <span className="vms-ui-datatable-skeleton__bar vms-ui-datatable-skeleton__bar--mid" />
              <span className="vms-ui-datatable-skeleton__bar vms-ui-datatable-skeleton__bar--pill" />
            </div>
          ))}
        </div>
      ) : (
        <div className="vms-ui-datatable-results__body">
          {errorMessage || isStale ? (
            <InlineAlert
              className="vms-ui-datatable-results__alert"
              tone={alertTone}
              title={alertTitle}
              action={
                onRetry ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onRetry}
                    isLoading={isRetrying}
                    loadingLabel="Retrying…"
                  >
                    Retry
                  </Button>
                ) : null
              }
            >
              {alertDescription}
            </InlineAlert>
          ) : null}

          <div className={desktopRegionClassName}>
            <div
              className="vms-ui-datatable-table-region__scroll"
              role="region"
              aria-label={tableLabel}
              tabIndex={0}
            >
              {scrollHint ? (
                <p className="vms-ui-datatable-scroll-hint">{scrollHint}</p>
              ) : null}
              <div className="vms-ui-datatable-table-scroll">
                <table
                  aria-label={tableLabel}
                  className={cn(
                    "vms-ui-datatable-table",
                    density === "compact" && "vms-ui-datatable-table--compact",
                  )}
                >
                  <thead className="vms-ui-datatable-thead">
                    <tr>
                      {selectable ? (
                        <th className="vms-ui-datatable-th vms-ui-datatable-th--select">
                          <button
                            type="button"
                            onClick={onToggleSelectAll}
                            className="vms-ui-datatable-select-toggle"
                            aria-label={
                              allSelected ? "Deselect all" : "Select all"
                            }
                          >
                            {allSelected ? (
                              <IconCheckSquare className="vms-ui-icon" />
                            ) : someSelected ? (
                              <span className="vms-ui-datatable-select-toggle__some" />
                            ) : (
                              <IconSquare className="vms-ui-icon" />
                            )}
                          </button>
                        </th>
                      ) : null}
                      {visibleColumns.map((column, columnIndex) => (
                        <th
                          key={column.key}
                          className={cn(
                            "vms-ui-datatable-th",
                            column.className,
                            (column.sticky ||
                              (stickyFirstColumn && columnIndex === 0)) &&
                              "vms-ui-datatable-cell--sticky sticky left-0",
                            responsiveHideClass(column),
                          )}
                          style={
                            column.minWidth
                              ? { minWidth: column.minWidth }
                              : undefined
                          }
                          aria-sort={
                            sortState.column === column.key &&
                            sortState.direction
                              ? sortState.direction === "asc"
                                ? "ascending"
                                : "descending"
                              : column.sortable
                                ? "none"
                                : undefined
                          }
                        >
                          <div className="vms-ui-datatable-th__content">
                            <span className="vms-ui-datatable-th__label">
                              {column.header}
                            </span>
                            {column.sortable ? (
                              <button
                                type="button"
                                onClick={() => onSort(column.key)}
                                className="vms-ui-datatable-sort"
                                aria-label={`Sort by ${column.header}`}
                              >
                                {sortState.column === column.key ? (
                                  sortState.direction === "asc" ? (
                                    <IconArrowUp className="vms-ui-icon" />
                                  ) : (
                                    <IconArrowDown className="vms-ui-icon" />
                                  )
                                ) : (
                                  <IconArrowUpDown className="vms-ui-icon" />
                                )}
                              </button>
                            ) : null}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.length === 0 ? (
                      <tr>
                        <td
                          colSpan={visibleColumns.length + (selectable ? 1 : 0)}
                          className="vms-ui-datatable-td vms-ui-datatable-td--empty"
                        >
                          {empty}
                        </td>
                      </tr>
                    ) : (
                      data.map((row, index) => {
                        const rowId = rowIdOf(row);
                        const isSelected = selected.has(rowId);
                        return (
                          <tr
                            key={rowId || index}
                            onClick={
                              onRowClick
                                ? (event) => {
                                    if (
                                      (event.target as HTMLElement).closest(
                                        "button,a,input,select,textarea",
                                      )
                                    ) {
                                      return;
                                    }
                                    onRowClick(row);
                                  }
                                : undefined
                            }
                            onKeyDown={
                              onRowClick
                                ? (event) => {
                                    if (
                                      (event.target as HTMLElement).closest(
                                        "button,a,input,select,textarea",
                                      )
                                    ) {
                                      return;
                                    }
                                    if (
                                      event.key === "Enter" ||
                                      event.key === " "
                                    ) {
                                      event.preventDefault();
                                      onRowClick(row);
                                    }
                                  }
                                : undefined
                            }
                            tabIndex={onRowClick ? 0 : undefined}
                            className={cn(
                              "vms-ui-datatable-tr",
                              onRowClick &&
                                "vms-ui-datatable-tr--clickable",
                              enableRowStriping &&
                                index % 2 === 0 &&
                                "vms-ui-datatable-tr--striped",
                              rowClassName?.(row),
                              isSelected && "vms-ui-datatable-tr--selected",
                            )}
                          >
                            {selectable ? (
                              <td className="vms-ui-datatable-td">
                                <button
                                  type="button"
                                  onClick={() => onToggleRowSelection(rowId)}
                                  className="vms-ui-datatable-row-select"
                                  aria-label={
                                    isSelected
                                      ? "Deselect row"
                                      : "Select row"
                                  }
                                >
                                  {isSelected ? (
                                    <IconCheckSquare className="vms-ui-icon" />
                                  ) : (
                                    <IconSquare className="vms-ui-icon" />
                                  )}
                                </button>
                              </td>
                            ) : null}
                            {visibleColumns.map((column, columnIndex) => (
                              <td
                                key={column.key}
                                className={cn(
                                  "vms-ui-datatable-td",
                                  column.className,
                                  (column.sticky ||
                                    (stickyFirstColumn && columnIndex === 0)) &&
                                    "vms-ui-datatable-cell--sticky sticky left-0",
                                  responsiveHideClass(column),
                                )}
                                style={
                                  column.minWidth
                                    ? { minWidth: column.minWidth }
                                    : undefined
                                }
                              >
                                {column.accessor
                                  ? column.accessor(row)
                                  : String(row[column.key] ?? "-")}
                              </td>
                            ))}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <ul className={mobileListClassName} aria-label={`${tableLabel} row summaries`}>
            {data.length === 0 ? (
              <li className="vms-ui-datatable-mobile-item vms-ui-datatable-mobile-item--empty">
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
                      "vms-ui-datatable-mobile-item",
                      isSelected && "vms-ui-datatable-mobile-item--selected",
                    )}
                  >
                    {selectable ? (
                      <label className="vms-ui-datatable-mobile-select">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleRowSelection(rowId)}
                        />
                        Select row
                      </label>
                    ) : null}
                    {mobileSummary ? (
                      mobileSummary(row)
                    ) : (
                      <GeneratedMobileSummary
                        row={row}
                        columns={visibleColumns}
                      />
                    )}
                  </li>
                );
              })
            )}
          </ul>

          {viewMode === "cards" ? (
            <div
              role="list"
              aria-label={`${tableLabel} cards`}
              className="vms-ui-datatable-cards"
            >
              {data.length === 0 ? (
                <div className="vms-ui-datatable-card vms-ui-datatable-card--empty">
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
                        "vms-ui-datatable-card",
                        isSelected && "vms-ui-datatable-card--selected",
                      )}
                    >
                      {selectable ? (
                        <label className="vms-ui-datatable-mobile-select">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => onToggleRowSelection(rowId)}
                          />
                          Select row
                        </label>
                      ) : null}
                      {renderCard ? (
                        renderCard(row)
                      ) : mobileSummary ? (
                        mobileSummary(row)
                      ) : (
                        <GeneratedMobileSummary
                          row={row}
                          columns={visibleColumns}
                        />
                      )}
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
