import type { ComponentType, ReactNode } from "react";
export interface Column<T> {
    key: string;
    header: string;
    accessor?: (row: T) => ReactNode;
    /** Canonical value for sorting and search when the accessor renders formatted text. */
    sortValue?: (row: T) => string | number;
    sortable?: boolean;
    className?: string;
    /** Hide column at this breakpoint and below: 'sm' = <640px, 'md' = <768px, 'lg' = <1024px, 'xl' = <1280px */
    responsiveHide?: "sm" | "md" | "lg" | "xl";
    /** Minimum width for this column (prevents squishing) */
    minWidth?: number;
    /** Keep this column visible while the comparison table scrolls horizontally. */
    sticky?: boolean;
    /** Keep utility/action columns out of the generated mobile summary. */
    mobileHide?: boolean;
    /** Render this hidden column in the mobile summary's Actions row. */
    mobileAction?: boolean;
    /** Start hidden in the column chooser; users can opt back in. */
    hiddenByDefault?: boolean;
}
export type FilterOperator = "eq" | "ne" | "gt" | "gte" | "lt" | "lte" | "like" | "ilike" | "in" | "not_in";
export interface FilterConfig {
    field: string;
    operator: FilterOperator;
    value: string | number | boolean | string[];
}
export interface FilterOption {
    value: string;
    label: string;
}
export interface FilterDefinition {
    /** Order by importance: the first two stay inline; remaining filters go in More filters. */
    field: string;
    label: string;
    type: "select" | "date" | "date-range";
    options?: FilterOption[];
    operator?: FilterOperator;
    isSearchable?: boolean;
    /** Short explanation shown beside the filter label. */
    hint?: string;
}
export interface BulkAction {
    label: string;
    icon?: ComponentType<{
        className?: string;
    }>;
    onClick: (selectedIds: string[]) => void;
    variant?: "primary" | "destructive" | "outline" | "secondary" | "ghost";
    requiresConfirmation?: boolean;
    confirmationMessage?: string;
}
export interface DataTableFilterChip {
    key: string;
    label: string;
    value: string;
    onRemove: () => void;
}
export interface DataTableHierarchy<T> {
    parentId: (row: T) => string | null | undefined;
    isExpanded: (id: string) => boolean;
}
export interface DataTableProps<T> {
    data: T[];
    columns: Column<T>[];
    searchable?: boolean;
    searchPlaceholder?: string;
    pageSize?: number;
    pageSizeOptions?: number[];
    onPageSizeChange?: (pageSize: number) => void;
    showPagination?: boolean;
    emptyMessage?: string;
    /** Valid create/setup action shown only when the unfiltered collection is empty. */
    emptyAction?: ReactNode;
    className?: string;
    selectable?: boolean;
    getRowId?: (row: T) => string;
    selectedRows?: Set<string>;
    onSelectionChange?: (selected: Set<string>) => void;
    serverSide?: boolean;
    total?: number;
    currentPage?: number;
    onPageChange?: (page: number) => void;
    initialSearch?: string;
    onSearchChange?: (search: string) => void;
    availableFilters?: FilterDefinition[];
    initialFilters?: FilterConfig[];
    onFiltersChange?: (filters: FilterConfig[]) => void;
    initialSort?: string | null;
    onSortChange?: (sort: string | null) => void;
    disableClientSideFiltering?: boolean;
    disableClientSideSorting?: boolean;
    bulkActions?: BulkAction[];
    isLoading?: boolean | null;
    /** Disable pagination controls while the active page request is in flight. */
    isFetching?: boolean;
    /** Optional mobile representation. When provided, the desktop table becomes a labelled row-summary list below md. */
    mobileSummary?: (row: T) => ReactNode;
    /** Optional card content for the card view. Falls back to the row summary. */
    renderCard?: (row: T) => ReactNode;
    /** Activate a row without making it a second interactive element. */
    onRowClick?: (row: T) => void;
    /** Show the table/card view toggle beside the column chooser. Defaults to true; pass false for table-only registers. */
    enableCardView?: boolean;
    /** Keep the first visible data column sticky while the table scrolls horizontally. */
    stickyFirstColumn?: boolean;
    /** Accessible name for the desktop comparison region. */
    tableLabel?: string;
    /** Stable URL namespace for this register. Set false when the page already owns URL state. */
    urlStateKey?: string | false;
    scrollHint?: string;
    /** Existing data can remain visible while a failed refresh is retried. */
    isStale?: boolean;
    staleMessage?: string;
    onRetry?: () => void;
    /** Error copy for a failed collection load. Data may still be visible when stale. */
    errorMessage?: string | null;
    rowClassName?: (row: T) => string;
    enableRowStriping?: boolean;
    /** Show the shared columns and density controls. */
    enableViewControls?: boolean;
    /** Set the initial density for registers that need a tighter default. */
    initialDensity?: "compact" | "comfortable";
    hierarchy?: DataTableHierarchy<T>;
}
