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
import { Drawer } from "@/components/ui/Drawer";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import type { FilterDefinition } from "./DataTable";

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
  const [isTabletOrLarger, setIsTabletOrLarger] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    const syncViewport = () => setIsTabletOrLarger(query.matches);
    syncViewport();
    query.addEventListener("change", syncViewport);
    return () => query.removeEventListener("change", syncViewport);
  }, []);

  useEffect(() => {
    if (isTabletOrLarger) setMobileFiltersOpen(false);
  }, [isTabletOrLarger]);

  const denseFilterLayout = availableFilters.length >= 3;
  const renderFilters = (className?: string) => (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {availableFilters.map(renderFilterControl)}
    </div>
  );

  return (
    <div className="space-y-3">
      {availableFilters.length > 0 ? (
        <Drawer
          isOpen={mobileFiltersOpen}
          onClose={() => setMobileFiltersOpen(false)}
          title={`${tableLabel} filters`}
          description="Filter the records shown in this register. Changes apply immediately."
          className="max-w-md"
          footer={
            <div className="flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="ghost"
                onClick={onClearAll}
                disabled={activeFilterCount === 0}
              >
                Clear filters
              </Button>
              <Button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
              >
                Done
              </Button>
            </div>
          }
        >
          <div className="grid gap-3">
            {availableFilters.map((filter) => (
              <div key={filter.field}>{renderFilterControl(filter)}</div>
            ))}
          </div>
        </Drawer>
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
                className="h-11 pl-9 pr-10 text-sm md:h-9"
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
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                Filters
                {activeFilterCount ? (
                  <span className="rounded-full bg-[var(--vms-ink)] px-1.5 text-[10px] text-[var(--vms-surface)]">
                    {activeFilterCount}
                  </span>
                ) : null}
              </Button>
              {renderFilters(
                cn(
                  "hidden",
                  denseFilterLayout ? "xl:flex" : "md:flex",
                ),
              )}
              <details
                className={cn(
                  "order-last hidden w-full",
                  denseFilterLayout && "md:block xl:hidden",
                )}
              >
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] md:min-h-9 [&::-webkit-details-marker]:hidden">
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  Filters
                  {activeFilterCount ? (
                    <span className="rounded-full bg-[var(--vms-ink)] px-1.5 text-[10px] text-[var(--vms-surface)]">
                      {activeFilterCount}
                    </span>
                  ) : null}
                </summary>
                <div className="mt-2 grid max-h-[60dvh] gap-3 overflow-y-auto rounded-md border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3 md:grid-cols-2">
                  {availableFilters.map((filter) => (
                    <div key={filter.field}>{renderFilterControl(filter)}</div>
                  ))}
                </div>
              </details>
            </>
          ) : null}

          <div className="ml-auto flex items-center gap-1.5">
            <span
              className="hidden whitespace-nowrap px-1 text-xs text-[var(--vms-ink-muted)] sm:inline"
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
                <span className="hidden lg:inline">Clear</span>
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
              className="inline-flex min-h-9 max-w-full items-center gap-1 rounded-full border border-[var(--vms-line)] bg-[var(--vms-surface)] pl-3 pr-1 text-xs text-[var(--vms-ink)]"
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
