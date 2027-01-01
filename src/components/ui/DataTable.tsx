"use client";

// The DataTable register lives in @dvmp-org/ui so the VMS front app and the
// Work Management plugins share one engine. This file is a thin re-export so
// existing app imports keep working while callers migrate to the package.
export {
  DataTable,
  DataTableBulkActions,
  DataTableMobileFilters,
  DataTablePagination,
  DataTableResults,
  DataTableToolbar,
  useDataTableUrlState,
} from "@dvmp-org/ui";

export type {
  BulkAction,
  Column,
  DataTableFilterChip,
  DataTableHierarchy,
  DataTableProps,
  FilterConfig,
  FilterDefinition,
  FilterOperator,
  FilterOption,
} from "@dvmp-org/ui";
