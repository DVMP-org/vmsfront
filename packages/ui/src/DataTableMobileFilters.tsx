"use client";

import type { ReactNode } from "react";
import { Button } from "./Button";
import { Drawer } from "./Overlay";
import type { FilterDefinition } from "./DataTable.types";

export function DataTableMobileFilters({
  isOpen,
  onClose,
  tableLabel,
  availableFilters,
  activeFilterCount,
  hasActiveFilters,
  displayTotal,
  renderFilterControl,
  onClearAll,
}: {
  isOpen: boolean;
  onClose: () => void;
  tableLabel: string;
  availableFilters: FilterDefinition[];
  activeFilterCount: number;
  hasActiveFilters: boolean;
  displayTotal: number;
  renderFilterControl: (filter: FilterDefinition) => ReactNode;
  onClearAll: () => void;
}) {
  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={`${tableLabel} filters`}
      description="Filter the records shown in this register. Changes apply immediately."
      footer={
        <div className="vms-ui-datatable-mobile-filters__footer">
          <p aria-live="polite">
            {displayTotal} result{displayTotal === 1 ? "" : "s"} · changes apply
            immediately
          </p>
          <div className="vms-ui-datatable-mobile-filters__actions">
            <Button
              type="button"
              variant="ghost"
              onClick={onClearAll}
              disabled={!hasActiveFilters}
            >
              Clear all
            </Button>
            <Button type="button" onClick={onClose}>
              Show results
            </Button>
          </div>
        </div>
      }
    >
      <p className="vms-ui-datatable-mobile-filters__status">
        {activeFilterCount
          ? `${activeFilterCount} filter${activeFilterCount === 1 ? "" : "s"} applied`
          : "No filters applied"}
      </p>
      <div className="vms-ui-datatable-mobile-filters__grid">
        {availableFilters.map((filter) => (
          <div key={filter.field}>{renderFilterControl(filter)}</div>
        ))}
      </div>
    </Drawer>
  );
}
