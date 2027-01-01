import type { ReactNode } from "react";
import type { FilterDefinition } from "./DataTable.types";
export declare function DataTableMobileFilters({ isOpen, onClose, tableLabel, availableFilters, activeFilterCount, hasActiveFilters, displayTotal, renderFilterControl, onClearAll, }: {
    isOpen: boolean;
    onClose: () => void;
    tableLabel: string;
    availableFilters: FilterDefinition[];
    activeFilterCount: number;
    hasActiveFilters: boolean;
    displayTotal: number;
    renderFilterControl: (filter: FilterDefinition) => ReactNode;
    onClearAll: () => void;
}): import("react/jsx-runtime").JSX.Element;
