"use client";

import { useEffect, useState, type ReactNode, type RefObject } from "react";

import { Button } from "./Button";
import type { DataTableFilterChip, FilterDefinition } from "./DataTable.types";
import { DataTableMobileFilters } from "./DataTableMobileFilters";
import {
  IconColumns3,
  IconFilterX,
  IconLayoutGrid,
  IconList,
  IconRows3,
  IconSearch,
  IconSlidersHorizontal,
  IconX,
} from "./icons";
import { useMediaQuery } from "./useMediaQuery";
import { cn } from "./utils";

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
    <div className={cn("vms-ui-datatable-toolbar__filters", className)}>
      {primaryFilters.map(renderFilterControl)}
    </div>
  );

  return (
    <div className="vms-ui-datatable-toolbar">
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
        <div className="vms-ui-datatable-toolbar__row">
          {searchable ? (
            <div className="vms-ui-datatable-toolbar__search">
              <IconSearch className="vms-ui-datatable-toolbar__search-icon" />
              <input
                ref={searchInputRef}
                aria-label={searchPlaceholder}
                placeholder={searchPlaceholder}
                value={searchValue}
                onChange={(event) => onSearchChange(event.target.value)}
                className="vms-ui-datatable-toolbar__search-input"
              />
              {searchValue ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => onSearchChange("")}
                  className="vms-ui-datatable-toolbar__search-clear"
                >
                  <IconX className="vms-ui-icon" />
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
                className="vms-ui-datatable-toolbar__filters-toggle"
                onClick={() => setMobileFiltersOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={mobileFiltersOpen}
                aria-label={
                  activeFilterCount
                    ? `Open filters, ${activeFilterCount} applied`
                    : "Open filters"
                }
              >
                <IconSlidersHorizontal className="vms-ui-icon" />
                Filters
                {activeFilterCount ? (
                  <span
                    aria-hidden="true"
                    className="vms-ui-datatable-toolbar__badge"
                  >
                    {activeFilterCount}
                  </span>
                ) : null}
              </Button>
              {renderFilters("vms-ui-datatable-toolbar__filters--inline")}
              {additionalFilters.length ? (
                <details className="vms-ui-datatable-toolbar__more">
                  <summary className="vms-ui-datatable-toolbar__more-summary">
                    <IconSlidersHorizontal className="vms-ui-icon" />
                    More filters
                    {activeAdditionalFilterCount ? (
                      <span
                        aria-label={`${activeAdditionalFilterCount} active additional filters`}
                        className="vms-ui-datatable-toolbar__badge"
                      >
                        {activeAdditionalFilterCount}
                      </span>
                    ) : null}
                  </summary>
                  <div className="vms-ui-datatable-toolbar__more-panel">
                    <div className="vms-ui-datatable-toolbar__more-heading">
                      <div>
                        <h3>Additional filters</h3>
                        <p>Narrow the results by less common criteria.</p>
                      </div>
                      {activeAdditionalFilterCount ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="vms-ui-datatable-toolbar__more-clear"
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
                    <div className="vms-ui-datatable-toolbar__more-grid">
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

          <div className="vms-ui-datatable-toolbar__actions">
            <span
              className="vms-ui-datatable-toolbar__count"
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
                className="vms-ui-datatable-toolbar__clear"
              >
                <IconFilterX className="vms-ui-icon" />
                <span>Clear all</span>
              </Button>
            ) : null}
            {enableViewControls ? (
              <>
                <details
                  ref={columnPickerRef}
                  className="vms-ui-datatable-toolbar__columns"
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
                    className="vms-ui-datatable-toolbar__columns-summary"
                  >
                    <IconColumns3 className="vms-ui-icon" />
                    <span className="vms-ui-datatable-toolbar__columns-label">
                      Columns
                    </span>
                  </summary>
                  <fieldset className="vms-ui-datatable-toolbar__columns-panel">
                    <legend className="vms-ui-datatable-toolbar__columns-legend">
                      Visible columns
                    </legend>
                    <div className="vms-ui-datatable-toolbar__columns-list">
                      {columns.map((column) => (
                        <label
                          key={column.key}
                          className="vms-ui-datatable-toolbar__column-option"
                        >
                          <input
                            type="checkbox"
                            checked={visibleColumnKeys.has(column.key)}
                            onChange={() => onToggleColumn(column.key)}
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
                      className="vms-ui-datatable-toolbar__columns-reset"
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
                    className="vms-ui-datatable-toolbar__toggle"
                    aria-pressed={viewMode === "cards"}
                    aria-label="Card view"
                    tooltip={
                      viewMode === "table"
                        ? "Switch to card view"
                        : "Switch to list view"
                    }
                  >
                    {viewMode === "table" ? (
                      <IconLayoutGrid className="vms-ui-icon" />
                    ) : (
                      <IconList className="vms-ui-icon" />
                    )}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onDensityChange}
                  className="vms-ui-datatable-toolbar__toggle"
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
                  <IconRows3 className="vms-ui-icon" />
                </Button>
              </>
            ) : null}
          </div>
        </div>
      )}

      {filterChips.length > 0 ? (
        <div
          role="group"
          className="vms-ui-datatable-toolbar__chips"
          aria-label="Applied filters"
        >
          {filterChips.map((chip) => (
            <span key={chip.key} className="vms-ui-datatable-toolbar__chip">
              <span className="vms-ui-datatable-toolbar__chip-label">
                <span className="vms-ui-datatable-toolbar__chip-key">
                  {chip.label}:
                </span>{" "}
                {chip.value}
              </span>
              <button
                type="button"
                aria-label={`Remove ${chip.label} filter`}
                onClick={chip.onRemove}
                className="vms-ui-datatable-toolbar__chip-remove"
              >
                <IconX className="vms-ui-icon-sm" />
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
