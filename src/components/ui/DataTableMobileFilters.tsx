"use client";

import type { ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import type { FilterDefinition } from "./DataTable";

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
      className="max-w-md"
      footer={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[var(--vms-ink-muted)]" aria-live="polite">
            {displayTotal} result{displayTotal === 1 ? "" : "s"} · changes apply
            immediately
          </p>
          <div className="flex items-center justify-between gap-3 sm:justify-end">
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
      <p className="mb-4 text-xs text-[var(--vms-ink-muted)]">
        {activeFilterCount
          ? `${activeFilterCount} filter${activeFilterCount === 1 ? "" : "s"} applied`
          : "No filters applied"}
      </p>
      <div className="grid gap-3">
        {availableFilters.map((filter) => (
          <div key={filter.field}>{renderFilterControl(filter)}</div>
        ))}
      </div>
    </Drawer>
  );
}
