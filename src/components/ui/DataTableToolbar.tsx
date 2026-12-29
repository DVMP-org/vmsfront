"use client";

import { useEffect, useState, type ReactNode, type RefObject } from "react";
import {
  Columns3,
  FilterX,
  LayoutGrid,
  List,
  Rows3,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import type { FilterDefinition } from "./DataTable";
import { DataTableMobileFilters } from "./DataTableMobileFilters";

export interface DataTableFilterChip {
  key: string;
  label: string;
  value: string;
  onRemove: () => void;
}

export function DataTableToolbar({
  tableLabel,
  searchable,
  searchPlaceholder,
  searchValue,
  searchInputRef,
  onSearchChange,
  availableFilters,
  activeFilterCount,
  filterChips,
  renderFilterControl,
  onClearAll,
  hasActiveFilters,
  displayTotal,
  enableViewControls,
  columnPickerRef,
  columns,
  visibleColumnKeys,
  onToggleColumn,
  onResetColumns,
  cardViewEnabled,
  viewMode,
  onViewModeChange,
  density,
  onDensityChange,
}: {
  tableLabel: string;
  searchable: boolean;
  searchPlaceholder: string;
  searchValue: string;
  searchInputRef: RefObject<HTMLInputElement>;
  onSearchChange: (value: string) => void;
  availableFilters: FilterDefinition[];
  activeFilterCount: number;
  filterChips: DataTableFilterChip[];
  renderFilterControl: (filter: FilterDefinition) => ReactNode;
  onClearAll: () => void;
  hasActiveFilters: boolean;
  displayTotal: number;
  enableViewControls: boolean;
  columnPickerRef: RefObject<HTMLDetailsElement>;
  columns: Array<{ key: string; header: string }>;
  visibleColumnKeys: Set<string>;
  onToggleColumn: (key: string) => void;
  onResetColumns: () => void;
  cardViewEnabled: boolean;
  viewMode: "table" | "cards";
  onViewModeChange: () => void;
  density: "compact" | "comfortable";
  onDensityChange: () => void;
}) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const isTabletOrLarger = useMediaQuery("(min-width: 768px)");

  useEffect(() => {
    if (isTabletOrLarger) setMobileFiltersOpen(false);
  }, [isTabletOrLarger]);

  // Filter definitions are ordered by importance: the first two are the
  // register's common filters; the rest stay one click away.
  const primaryFilters = availableFilters.slice(0, 2);
  const additionalFilters = availableFilters.slice(2);
  const activeAdditionalFilterCount = filterChips.filter((chip) =>
    additionalFilters.some((filter) => filter.field === chip.key),
  ).length;
  const renderFilters = (className?: string) => (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {primaryFilters.map(renderFilterControl)}
    </div>
  );

  return (
    <div className="space-y-3">
      {availableFilters.length > 0 ? (
        <DataTableMobileFilters
          isOpen={mobileFiltersOpen}
          onClose={() => setMobileFiltersOpen(false)}
          tableLabel={tableLabel}
          availableFilters={availableFilters}
          activeFilterCount={activeFilterCount}
          hasActiveFilters={hasActiveFilters}
          displayTotal={displayTotal}
          renderFilterControl={renderFilterControl}
          onClearAll={onClearAll}
        />
      ) : null}

      {(searchable || availableFilters.length > 0 || enableViewControls) && (
        <div className="flex flex-wrap items-center gap-2">
          {searchable ? (
            <div className="relative min-w-[min(100%,13rem)] flex-1 sm:max-w-[22rem]">
              <Search
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vms-ink-muted)]"
                aria-hidden="true"
              />
              <Input
                ref={searchInputRef}
                aria-label={searchPlaceholder}
                placeholder={searchPlaceholder}
                value={searchValue}
                onChange={(event) => onSearchChange(event.target.value)}
                className="h-11 pl-9 pr-10 text-base md:h-9 md:text-sm"
              />
              {searchValue ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => onSearchChange("")}
                  className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ) : null}

          {availableFilters.length > 0 ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 gap-2 md:hidden"
                onClick={() => setMobileFiltersOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={mobileFiltersOpen}
                aria-label={
                  activeFilterCount
                    ? `Open filters, ${activeFilterCount} applied`
                    : "Open filters"
                }
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                Filters
                {activeFilterCount ? (
                  <span
                    aria-hidden="true"
                    className="grid min-h-5 min-w-5 place-items-center rounded-full bg-[var(--vms-ink)] px-1 text-[10px] text-[var(--vms-surface)]"
                  >
                    {activeFilterCount}
                  </span>
                ) : null}
              </Button>
              {renderFilters("hidden md:flex")}
              {additionalFilters.length ? (
                <details className="relative hidden md:block">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-sm font-medium text-[var(--vms-ink)] hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] md:min-h-9 [&::-webkit-details-marker]:hidden">
                    <SlidersHorizontal
                      className="h-4 w-4 text-[var(--vms-ink-muted)]"
                      aria-hidden="true"
                    />
                    More filters
                    {activeAdditionalFilterCount ? (
                      <span
                        aria-label={`${activeAdditionalFilterCount} active additional filters`}
                        className="grid min-h-5 min-w-5 place-items-center rounded-full bg-[var(--vms-ink)] px-1 text-[10px] text-white"
                      >
                        {activeAdditionalFilterCount}
                      </span>
                    ) : null}
                  </summary>
                  <div className="absolute left-0 top-full z-30 mt-2 w-[min(36rem,calc(100vw-2rem))] rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 shadow-[var(--vms-shadow-overlay)]">
                    <div className="mb-4 flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-sm font-semibold">
                          Additional filters
                        </h3>
                        <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                          Narrow the results by less common criteria.
                        </p>
                      </div>
                      {activeAdditionalFilterCount ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="shrink-0"
                          onClick={() => {
                            filterChips
                              .filter((chip) =>
                                additionalFilters.some(
                                  (filter) => filter.field === chip.key,
                                ),
                              )
                              .forEach((chip) => chip.onRemove());
                          }}
                        >
                          Clear additional
                        </Button>
                      ) : null}
                    </div>
                    <div className="grid max-h-[60dvh] gap-3 overflow-y-auto sm:grid-cols-2">
                      {additionalFilters.map((filter) => (
                        <div key={filter.field}>
                          {renderFilterControl(filter)}
                        </div>
                      ))}
                    </div>
                  </div>
                </details>
              ) : null}
            </>
          ) : null}

          <div className="ml-auto flex items-center gap-1.5">
            <span
              className="whitespace-nowrap px-1 text-xs text-[var(--vms-ink-muted)]"
              aria-live="polite"
            >
              {displayTotal} result{displayTotal === 1 ? "" : "s"}
            </span>
            {hasActiveFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClearAll}
                aria-label="Clear search and filters"
                className="min-h-11 gap-1.5 px-2 md:min-h-9"
              >
                <FilterX className="h-4 w-4" aria-hidden="true" />
                <span>Clear all</span>
              </Button>
            ) : null}
            {enableViewControls ? (
              <>
                <details
                  ref={columnPickerRef}
                  className="relative"
                  onKeyDown={(event) => {
                    if (event.key !== "Escape" || !event.currentTarget.open)
                      return;
                    event.preventDefault();
                    event.stopPropagation();
                    event.currentTarget.open = false;
                    event.currentTarget.querySelector("summary")?.focus();
                  }}
                >
                  <summary
                    aria-label="Choose visible columns"
                    className="flex h-11 cursor-pointer list-none items-center gap-1.5 rounded-md border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-2.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] md:h-9 [&::-webkit-details-marker]:hidden"
                  >
                    <Columns3 className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">Columns</span>
                  </summary>
                  <fieldset className="absolute right-0 z-30 mt-2 w-60 rounded-md border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3 shadow-xl">
                    <legend className="mb-2 px-1 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
                      Visible columns
                    </legend>
                    <div className="grid max-h-64 gap-1 overflow-y-auto">
                      {columns.map((column) => (
                        <label
                          key={column.key}
                          className="flex min-h-11 cursor-pointer items-center gap-2 rounded px-1.5 text-sm hover:bg-[var(--vms-surface-subtle)] md:min-h-9"
                        >
                          <input
                            type="checkbox"
                            checked={visibleColumnKeys.has(column.key)}
                            onChange={() => onToggleColumn(column.key)}
                            className="h-4 w-4 rounded border-[var(--vms-line-strong)]"
                          />
                          {column.header}
                        </label>
                      ))}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={onResetColumns}
                      className="mt-2 h-8 w-full justify-start px-2 text-xs"
                    >
                      Reset columns
                    </Button>
                  </fieldset>
                </details>
                {cardViewEnabled ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onViewModeChange}
                    className="h-11 w-11 p-0 md:h-9 md:w-9"
                    aria-pressed={viewMode === "cards"}
                    aria-label="Card view"
                    tooltip={
                      viewMode === "table"
                        ? "Switch to card view"
                        : "Switch to list view"
                    }
                  >
                    {viewMode === "table" ? (
                      <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <List className="h-4 w-4" aria-hidden="true" />
                    )}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onDensityChange}
                  className="h-11 w-11 p-0 md:h-9 md:w-9"
                  aria-label={
                    density === "comfortable"
                      ? "Use compact row density"
                      : "Use comfortable row density"
                  }
                  tooltip={
                    density === "comfortable"
                      ? "Compact density"
                      : "Comfortable density"
                  }
                >
                  <Rows3 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </>
            ) : null}
          </div>
        </div>
      )}

      {filterChips.length > 0 ? (
        <div
          role="group"
          className="flex flex-wrap items-center gap-2"
          aria-label="Applied filters"
        >
          {filterChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex min-h-9 max-w-full items-center gap-1 rounded-full border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] pl-3 pr-1 text-xs text-[var(--vms-ink)]"
            >
              <span className="truncate">
                <span className="font-medium text-[var(--vms-ink-muted)]">
                  {chip.label}:
                </span>{" "}
                {chip.value}
              </span>
              <button
                type="button"
                aria-label={`Remove ${chip.label} filter`}
                onClick={chip.onRemove}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
