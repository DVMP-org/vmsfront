import type { Column, FilterConfig, FilterDefinition } from "./DataTable.types";
export type TableSortDirection = "asc" | "desc" | null;
export type TableSortState = {
    column: string;
    direction: TableSortDirection;
};
type Options<T> = {
    tableKey: string | false | undefined;
    tableLabel: string;
    columns: Column<T>[];
    availableFilters: FilterDefinition[];
    initialFilters: FilterConfig[];
    initialSearch: string;
    initialSort: string | null;
    search: string;
    setSearch: (value: string) => void;
    filters: Record<string, string>;
    setFilters: (value: Record<string, string>) => void;
    sort: TableSortState;
    setSort: (value: TableSortState) => void;
    page: number;
    setPage: (value: number) => void;
    externalPage?: number;
    pageSize: number;
    pageSizeOptions: number[];
    initialPageSize: number;
    onPageSizeChange?: (value: number) => void;
    onSearchChange?: (value: string) => void;
    onSortChange?: (value: string | null) => void;
    canShowCards: boolean;
    viewMode: "table" | "cards";
    setViewMode: (value: "table" | "cards") => void;
};
export declare function useDataTableUrlState<T>({ tableKey, tableLabel, columns, availableFilters, initialFilters, initialSearch, initialSort, search, setSearch, filters, setFilters, sort, setSort, page, setPage, externalPage, pageSize, pageSizeOptions, initialPageSize, onPageSizeChange, onSearchChange, onSortChange, canShowCards, viewMode, setViewMode, }: Options<T>): {
    queryStateActive: boolean;
    queryStateReady: boolean;
};
export {};
