"use client";

import {
  useState,
  useMemo,
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { Button } from "./Button";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Calendar as CalendarIcon,
} from "lucide-react";
import DatePicker from "react-datepicker";
import { format } from "date-fns/format";
import { parseISO } from "date-fns/parseISO";
import { isValid } from "date-fns/isValid";
import { cn } from "@/lib/utils";
import { SearchableSelect } from "./SearchableSelect";
import { useConfirmAction } from "./useConfirmAction";
import { useMediaQuery } from "@/hooks/use-media-query";
import { DataTableToolbar, type DataTableFilterChip } from "./DataTableToolbar";
import { DataTableResults } from "./DataTableResults";
import { DataTableBulkActions } from "./DataTableBulkActions";
import { DataTablePagination } from "./DataTablePagination";
import { useDataTableUrlState } from "./useDataTableUrlState";

/**
 * A React key must be a primitive. Tables whose rows carry no `id` used to fall
 * back to `String(row)`, which is `"[object Object]"` for every row: React then
 * reported duplicate keys and could duplicate or drop rows. Identities are
 * therefore normalized, with a per-object fallback that is stable for the life
 * of the row object.
 */
const rowIdCache = new WeakMap<object, string>();
let rowIdSequence = 0;

function toRowId(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "bigint") {
    return String(value);
  }
  return "";
}

function stableRowId(row: unknown, explicit: unknown): string {
  const direct = toRowId(explicit);
  if (direct) return direct;
  if (row && typeof row === "object") {
    const cached = rowIdCache.get(row as object);
    if (cached) return cached;
    const generated = `row-${++rowIdSequence}`;
    rowIdCache.set(row as object, generated);
    return generated;
  }
  return toRowId(row);
}

export interface Column<T> {
  key: string;
  header: string;
  accessor?: (row: T) => ReactNode;
  /** Canonical value for sorting and search when the accessor renders formatted text. */
  sortValue?: (row: T) => string | number;
  sortable?: boolean;
  className?: string;
  /** Hide column at this breakpoint and below: 'sm' = <640px, 'md' = <768px, 'lg' = <1024px */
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

export interface FilterConfig {
  field: string;
  operator:
    | "eq"
    | "ne"
    | "gt"
    | "gte"
    | "lt"
    | "lte"
    | "like"
    | "ilike"
    | "in"
    | "not_in";
  value: string | number | boolean | string[];
}

export interface FilterDefinition {
  /** Order by frequency: first two stay inline; remaining filters go in More filters. */
  field: string;
  label: string;
  type: "select" | "date" | "date-range";
  options?: Array<{ value: string; label: string }>;
  operator?: FilterConfig["operator"];
  isSearchable?: boolean;
}

export interface BulkAction {
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  onClick: (selectedIds: string[]) => void;
  variant?: "primary" | "destructive" | "outline" | "secondary" | "ghost";
  requiresConfirmation?: boolean;
  confirmationMessage?: string;
}

interface DataTableProps<T> {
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
  // Multi-select support
  selectable?: boolean;
  getRowId?: (row: T) => string;
  selectedRows?: Set<string>;
  onSelectionChange?: (selected: Set<string>) => void;
  // Server-side pagination support
  serverSide?: boolean;
  total?: number;
  currentPage?: number;
  onPageChange?: (page: number) => void;
  // Search - now fully managed internally
  initialSearch?: string;
  onSearchChange?: (search: string) => void;
  // Filters - now fully managed internally
  availableFilters?: FilterDefinition[];
  initialFilters?: FilterConfig[];
  onFiltersChange?: (filters: FilterConfig[]) => void;
  // Sort - now fully managed internally
  initialSort?: string | null;
  onSortChange?: (sort: string | null) => void;
  disableClientSideFiltering?: boolean;
  disableClientSideSorting?: boolean;
  // Bulk actions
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
  // Row styling
  rowClassName?: (row: T) => string;
  enableRowStriping?: boolean;
  /** Show the shared columns and density controls. */
  enableViewControls?: boolean;
  /** Set the initial density for registers that need a tighter default. */
  initialDensity?: "compact" | "comfortable";
  /**
   * @deprecated Registers use the full page content column. Kept for caller
   * compatibility while older feature wrappers are migrated.
   */
  card?: boolean;
  /**
   * Optional tree rendering. `data` must already be in depth-first tree order.
   * Descendants of collapsed rows are hidden; a search or a filter keeps its
   * matches together with the ancestor rows that give them context, so a match
   * is never lost behind a collapsed parent. Client-side sorting is skipped
   * while a hierarchy is supplied, because reordering would break the tree.
   */
  hierarchy?: {
    parentId: (row: T) => string | null | undefined;
    isExpanded: (id: string) => boolean;
  };
}

type SortDirection = "asc" | "desc" | null;
type SortState = {
  column: string;
  direction: SortDirection;
};

const EMPTY_FILTER_DEFINITIONS: FilterDefinition[] = [];
const EMPTY_FILTER_CONFIG: FilterConfig[] = [];
const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 30, 50, 100];

export function DataTable<T extends Record<string, any>>({
  data,
  columns,
  searchable = true,
  searchPlaceholder = "Search...",
  pageSize = 10,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  onPageSizeChange,
  showPagination = true,
  emptyMessage = "No records yet.",
  emptyAction,
  className,
  selectable = false,
  getRowId = (row: T) => toRowId((row as any)?.id),
  selectedRows,
  onSelectionChange,
  serverSide = false,
  total,
  currentPage: externalPage,
  onPageChange,
  initialSearch: propInitialSearch = "",
  onSearchChange,
  availableFilters = EMPTY_FILTER_DEFINITIONS,
  initialFilters: propInitialFilters = EMPTY_FILTER_CONFIG,
  onFiltersChange,
  initialSort: propInitialSort = null,
  onSortChange,
  disableClientSideFiltering = false,
  disableClientSideSorting = false,
  bulkActions = [],
  isLoading = false,
  isFetching = false,
  mobileSummary,
  renderCard,
  onRowClick,
  enableCardView = true,
  tableLabel = "Data table",
  stickyFirstColumn = false,
  scrollHint,
  isStale = false,
  staleMessage = "Showing the last available data.",
  onRetry,
  errorMessage = null,
  rowClassName,
  enableRowStriping = false,
  enableViewControls = true,
  initialDensity = "comfortable",
  urlStateKey,
  hierarchy,
}: DataTableProps<T>) {
  const useCompactPagination = useMediaQuery("(max-width: 479px)");
  // Validate and normalize inputs to prevent runtime errors
  const safeData = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const safeColumns = useMemo(
    () => (Array.isArray(columns) ? columns : []),
    [columns],
  );

  // One identity function for keys, selection and hierarchy lookups, so a row
  // is the same child everywhere it appears.
  const rowIdOf = useCallback(
    (row: T) => stableRowId(row, getRowId(row)),
    [getRowId],
  );

  // Use new props if provided, fall back to legacy props for backward compatibility
  const effectiveInitialSearch = propInitialSearch || "";
  const effectiveInitialFilters = propInitialFilters;
  const initialVisibleColumnKeys = useMemo(
    () =>
      safeColumns
        .filter((column) => !column.hiddenByDefault)
        .map((column) => column.key),
    [safeColumns],
  );

  // Internal state for search
  const [localSearchTerm, setLocalSearchTerm] = useState(
    effectiveInitialSearch,
  );
  const { confirmAction, confirmationDialog } = useConfirmAction();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const columnPickerRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (!enableViewControls) return;
    const dismissColumnPicker = (event: PointerEvent) => {
      const picker = columnPickerRef.current;
      if (picker?.open && !picker.contains(event.target as Node)) {
        picker.open = false;
      }
    };
    document.addEventListener("pointerdown", dismissColumnPicker);
    return () =>
      document.removeEventListener("pointerdown", dismissColumnPicker);
  }, [enableViewControls]);

  const isUserTypingRef = useRef(false);
  const lastLocalValueRef = useRef(effectiveInitialSearch);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [visibleColumnKeys, setVisibleColumnKeys] = useState<Set<string>>(
    () => new Set(initialVisibleColumnKeys),
  );
  const [density, setDensity] = useState<"compact" | "comfortable">(
    initialDensity,
  );
  // Table is the canonical register view; cards are an optional alternate view.
  // A hierarchy keeps the table because card order would lose parent context.
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const cardViewEnabled = enableCardView && !hierarchy;

  // Internal state for filters - map field to value
  const [filterValues, setFilterValues] = useState<Record<string, string>>(
    () => {
      const initial: Record<string, string> = {};
      effectiveInitialFilters.forEach((filter) => {
        if (
          filter.value !== undefined &&
          filter.value !== null &&
          filter.value !== ""
        ) {
          const filterDef = availableFilters.find(
            (f) => f.field === filter.field,
          );
          if (filterDef?.type === "date-range") {
            if (filter.operator === "gte") {
              initial[`${filter.field}_from`] = String(filter.value);
            } else if (filter.operator === "lte") {
              initial[`${filter.field}_to`] = String(filter.value);
            }
          } else {
            initial[filter.field] = String(filter.value);
          }
        }
      });
      return initial;
    },
  );

  // Internal state for sort
  const [sortState, setSortState] = useState<SortState>(() => {
    if (propInitialSort) {
      const [column, direction] = propInitialSort.split(":");
      return {
        column: column || "",
        direction: (direction === "asc" || direction === "desc"
          ? direction
          : null) as SortDirection,
      };
    }
    return { column: "", direction: null };
  });

  const [internalPage, setInternalPage] = useState(1);
  // Use external page when the caller owns server-side pagination.
  const currentPage = externalPage !== undefined ? externalPage : internalPage;
  const setCurrentPage = onPageChange || setInternalPage;

  const { queryStateActive, queryStateReady } = useDataTableUrlState({
    tableKey: urlStateKey,
    tableLabel,
    columns: safeColumns,
    availableFilters,
    initialFilters: effectiveInitialFilters,
    initialSearch: effectiveInitialSearch,
    initialSort: propInitialSort,
    search: localSearchTerm,
    setSearch: (value) => {
      setLocalSearchTerm(value);
      lastLocalValueRef.current = value;
    },
    filters: filterValues,
    setFilters: setFilterValues,
    sort: sortState,
    setSort: setSortState,
    page: currentPage,
    setPage: setCurrentPage,
    externalPage,
    pageSize,
    pageSizeOptions,
    initialPageSize: pageSize,
    onPageSizeChange,
    onSearchChange,
    onSortChange,
    canShowCards: cardViewEnabled,
    viewMode,
    setViewMode,
  });

  // Sync local search with external initialSearch
  useEffect(() => {
    if (
      effectiveInitialSearch !== undefined &&
      effectiveInitialSearch !== lastLocalValueRef.current &&
      !isUserTypingRef.current &&
      queryStateReady &&
      !queryStateActive
    ) {
      setLocalSearchTerm(effectiveInitialSearch);
      lastLocalValueRef.current = effectiveInitialSearch;
    }
  }, [effectiveInitialSearch, queryStateActive, queryStateReady]);

  useEffect(() => {
    setVisibleColumnKeys((current) => {
      const next = new Set(
        Array.from(current).filter((key) =>
          safeColumns.some((column) => column.key === key),
        ),
      );
      initialVisibleColumnKeys.forEach((key) => {
        if (!safeColumns.some((column) => column.key === key)) return;
        const wasPresent = current.has(key);
        if (wasPresent || current.size === 0) next.add(key);
      });
      return next;
    });
  }, [initialVisibleColumnKeys, safeColumns]);

  useEffect(
    () => () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    },
    [],
  );

  const visibleColumns = useMemo(
    () => safeColumns.filter((column) => visibleColumnKeys.has(column.key)),
    [safeColumns, visibleColumnKeys],
  );

  // Sync filter values with external initialFilters
  // Use ref to avoid circular dependency that causes infinite loops
  const prevInitialFiltersStringRef = useRef<string>(
    JSON.stringify(effectiveInitialFilters),
  );
  const lastNotifiedFiltersStringRef = useRef<string | null>(null);

  useEffect(() => {
    // Serialize to check for actual changes
    const currentFiltersString = JSON.stringify(effectiveInitialFilters);

    // Skip if filters haven't actually changed
    if (currentFiltersString === prevInitialFiltersStringRef.current) return;

    prevInitialFiltersStringRef.current = currentFiltersString;

    // The parent echoing filters this table just emitted must not overwrite
    // newer local edits; otherwise the two copies can ping-pong.
    if (currentFiltersString === lastNotifiedFiltersStringRef.current) return;

    const newFilterValues: Record<string, string> = {};
    effectiveInitialFilters.forEach((filter) => {
      if (
        filter.value !== undefined &&
        filter.value !== null &&
        filter.value !== ""
      ) {
        const filterDef = availableFilters.find(
          (f) => f.field === filter.field,
        );
        if (filterDef?.type === "date-range") {
          if (filter.operator === "gte") {
            newFilterValues[`${filter.field}_from`] = String(filter.value);
          } else if (filter.operator === "lte") {
            newFilterValues[`${filter.field}_to`] = String(filter.value);
          }
        } else {
          newFilterValues[filter.field] = String(filter.value);
        }
      }
    });

    setFilterValues(newFilterValues);
  }, [effectiveInitialFilters, availableFilters]);

  // Sync sort state only when the external default changes after mount.
  const previousInitialSortRef = useRef(propInitialSort);
  useEffect(() => {
    if (previousInitialSortRef.current === propInitialSort) return;
    previousInitialSortRef.current = propInitialSort;
    if (propInitialSort) {
      const [column, direction] = propInitialSort.split(":");
      setSortState({
        column: column || "",
        direction: (direction === "asc" || direction === "desc"
          ? direction
          : null) as SortDirection,
      });
    } else {
      setSortState({ column: "", direction: null });
    }
  }, [propInitialSort]);

  // Build filters from internal filterValues
  const currentFilters = useMemo(() => {
    // Keep mandatory server scope filters even when they have no editable control.
    const filters: FilterConfig[] = effectiveInitialFilters.filter(
      (filter) =>
        !availableFilters.some(
          (definition) => definition.field === filter.field,
        ),
    );

    availableFilters.forEach((filterDef) => {
      if (filterDef.type === "date-range") {
        const fromValue = filterValues[`${filterDef.field}_from`];
        const toValue = filterValues[`${filterDef.field}_to`];

        if (fromValue) {
          filters.push({
            field: filterDef.field,
            operator: "gte",
            value: fromValue,
          });
        }

        if (toValue) {
          filters.push({
            field: filterDef.field,
            operator: "lte",
            value: toValue,
          });
        }
      } else {
        const value = filterValues[filterDef.field];
        if (value !== undefined && value !== null && value !== "") {
          filters.push({
            field: filterDef.field,
            operator: filterDef.operator || "eq",
            value: value,
          });
        }
      }
    });

    return filters;
  }, [availableFilters, filterValues, effectiveInitialFilters]);

  // Use ref to store the latest onFiltersChange callback to avoid re-renders
  const onFiltersChangeRef = useRef(onFiltersChange);
  useEffect(() => {
    onFiltersChangeRef.current = onFiltersChange;
  }, [onFiltersChange]);

  // Use ref to track previous filters to avoid infinite loops
  const prevFiltersRef = useRef<FilterConfig[]>([]);

  // Notify parent when filters change (only if they actually changed)
  useEffect(() => {
    // Deep compare to check if filters actually changed
    const filtersChanged =
      currentFilters.length !== prevFiltersRef.current.length ||
      currentFilters.some((filter, idx) => {
        const prevFilter = prevFiltersRef.current[idx];
        return (
          !prevFilter ||
          filter.field !== prevFilter.field ||
          filter.operator !== prevFilter.operator ||
          filter.value !== prevFilter.value
        );
      });

    if (filtersChanged && onFiltersChangeRef.current) {
      lastNotifiedFiltersStringRef.current = JSON.stringify(currentFilters);
      onFiltersChangeRef.current(currentFilters);
      prevFiltersRef.current = currentFilters;
    }
  }, [currentFilters]);

  // Internal selection state if not controlled
  const [internalSelected, setInternalSelected] = useState<Set<string>>(
    new Set(),
  );
  const selected = selectedRows !== undefined ? selectedRows : internalSelected;
  const setSelected = onSelectionChange || setInternalSelected;

  const getComparableValue = useCallback(
    (row: T, column: Column<T>): string => {
      if (column.sortValue) return String(column.sortValue(row));

      const rawValue = row[column.key];

      if (rawValue !== undefined && rawValue !== null) {
        return String(rawValue);
      }

      if (column.accessor) {
        const accessorValue = column.accessor(row);

        if (
          typeof accessorValue === "string" ||
          typeof accessorValue === "number" ||
          typeof accessorValue === "boolean"
        ) {
          return String(accessorValue);
        }

        return "";
      }

      return "";
    },
    [],
  );

  // Filter data (only for client-side filtering)
  const filteredData = useMemo(() => {
    if (serverSide || disableClientSideFiltering) {
      // Server-side: return data as-is, filtering is done on server
      return safeData;
    }

    let result = [...safeData];

    for (const filter of currentFilters) {
      result = result.filter((row) => {
        const value = row[filter.field];
        if (filter.operator === "eq")
          return String(value) === String(filter.value);
        if (filter.operator === "ne")
          return String(value) !== String(filter.value);
        if (filter.operator === "in") {
          return Array.isArray(filter.value)
            ? filter.value.map(String).includes(String(value))
            : false;
        }
        if (filter.operator === "not_in") {
          return Array.isArray(filter.value)
            ? !filter.value.map(String).includes(String(value))
            : true;
        }
        if (filter.operator === "like" || filter.operator === "ilike") {
          return String(value ?? "")
            .toLowerCase()
            .includes(String(filter.value).toLowerCase());
        }
        const numericValue = Number(value);
        const numericFilter = Number(filter.value);
        const comparableValue =
          Number.isFinite(numericValue) && Number.isFinite(numericFilter)
            ? numericValue
            : String(value ?? "");
        const comparableFilter =
          Number.isFinite(numericValue) && Number.isFinite(numericFilter)
            ? numericFilter
            : String(filter.value);
        if (filter.operator === "gt") return comparableValue > comparableFilter;
        if (filter.operator === "gte")
          return comparableValue >= comparableFilter;
        if (filter.operator === "lt") return comparableValue < comparableFilter;
        if (filter.operator === "lte")
          return comparableValue <= comparableFilter;
        return true;
      });
    }

    // Apply search
    if (localSearchTerm) {
      const searchLower = localSearchTerm.toLowerCase();
      result = result.filter((row) =>
        safeColumns.some((col) => {
          const value = getComparableValue(row, col);
          return value.toLowerCase().includes(searchLower);
        }),
      );
    }

    if (hierarchy) {
      const byId = new Map<string, T>();
      safeData.forEach((row) => byId.set(rowIdOf(row), row));
      const matched = new Set(result.map((row) => rowIdOf(row)));
      const isNarrowed = Boolean(localSearchTerm) || currentFilters.length > 0;

      if (isNarrowed) {
        // Keep every match reachable: a match with a collapsed parent brings
        // its ancestors along so the row still reads in context.
        const keep = new Set(matched);
        matched.forEach((id) => {
          let parent = hierarchy.parentId(byId.get(id)!);
          while (parent && byId.has(parent) && !keep.has(parent)) {
            keep.add(parent);
            const parentRow = byId.get(parent);
            parent = parentRow ? hierarchy.parentId(parentRow) : null;
          }
        });
        result = safeData.filter((row) => keep.has(rowIdOf(row)));
      } else {
        result = safeData.filter((row) => {
          if (!matched.has(rowIdOf(row))) return false;
          let parent = hierarchy.parentId(row);
          while (parent && byId.has(parent)) {
            if (!hierarchy.isExpanded(parent)) return false;
            const parentRow = byId.get(parent);
            parent = parentRow ? hierarchy.parentId(parentRow) : null;
          }
          return true;
        });
      }
    }

    return result;
  }, [
    safeData,
    currentFilters,
    localSearchTerm,
    safeColumns,
    getComparableValue,
    serverSide,
    disableClientSideFiltering,
    hierarchy,
    rowIdOf,
  ]);

  // Sort data
  const sortedData = useMemo(() => {
    if (disableClientSideSorting || hierarchy) {
      // Server-side sorting, or a tree that must keep its depth-first order.
      return filteredData;
    }

    if (!sortState.column || !sortState.direction) {
      return filteredData;
    }

    const column = safeColumns.find((col) => col.key === sortState.column);
    if (!column) return filteredData;

    return [...filteredData].sort((a, b) => {
      const aValue = getComparableValue(a, column);
      const bValue = getComparableValue(b, column);

      const comparison = aValue.localeCompare(bValue, undefined, {
        numeric: true,
        sensitivity: "base",
      });

      return sortState.direction === "asc" ? comparison : -comparison;
    });
  }, [
    filteredData,
    sortState,
    safeColumns,
    getComparableValue,
    disableClientSideSorting,
    hierarchy,
  ]);

  // Paginate data (only for client-side pagination)
  const paginatedData = useMemo(() => {
    if (serverSide || !showPagination) return sortedData;
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    return sortedData.slice(startIndex, endIndex);
  }, [sortedData, currentPage, pageSize, showPagination, serverSide]);

  const totalPages =
    serverSide && total !== undefined
      ? Math.ceil(total / pageSize)
      : Math.ceil(sortedData.length / pageSize);
  const displayTotal =
    serverSide && total !== undefined ? total : sortedData.length;

  const pageRowIds = paginatedData.map((row) => rowIdOf(row));
  const selectedOnPage = pageRowIds.filter((rowId) =>
    selected.has(rowId),
  ).length;
  const allSelected =
    pageRowIds.length > 0 && selectedOnPage === pageRowIds.length;
  const someSelected = selectedOnPage > 0 && !allSelected;

  // Handle sorting
  const handleSort = (columnKey: string) => {
    setSortState((prev) => {
      let newState: SortState;
      if (prev.column === columnKey) {
        if (prev.direction === "asc") {
          newState = { column: columnKey, direction: "desc" };
        } else if (prev.direction === "desc") {
          newState = { column: "", direction: null };
        } else {
          newState = { column: columnKey, direction: "asc" };
        }
      } else {
        newState = { column: columnKey, direction: "asc" };
      }

      // If API-level sorting is enabled, notify parent
      if (onSortChange) {
        if (newState.column && newState.direction) {
          const sortString = `${newState.column}:${newState.direction}`;
          onSortChange(sortString);
        } else {
          onSortChange(null);
        }
      }

      return newState;
    });
    setCurrentPage(1);
  };

  // Handle search change - update local state immediately, then update parent
  const handleSearchChange = useCallback(
    (value: string) => {
      isUserTypingRef.current = true;
      setLocalSearchTerm(value);
      lastLocalValueRef.current = value;
      if (onSearchChange) {
        if (searchDebounceRef.current) {
          clearTimeout(searchDebounceRef.current);
        }
        searchDebounceRef.current = setTimeout(() => {
          onSearchChange(value);
        }, 300);
      }
      setCurrentPage(1);
      setTimeout(() => {
        isUserTypingRef.current = false;
      }, 350);
    },
    [onSearchChange, setCurrentPage],
  );

  // Handle filter change - memoized to prevent re-renders
  const handleFilterChange = useCallback(
    (field: string, value: string) => {
      setFilterValues((prev) => {
        const newValues = { ...prev };
        if (value === "" || value === undefined) {
          delete newValues[field];
        } else {
          newValues[field] = value;
        }
        return newValues;
      });
      setCurrentPage(1);
    },
    [setCurrentPage],
  );

  // Selection handlers
  const toggleRowSelection = (rowId: string) => {
    const newSelected = new Set(selected);
    if (newSelected.has(rowId)) {
      newSelected.delete(rowId);
    } else {
      newSelected.add(rowId);
    }
    setSelected(newSelected);
  };

  const toggleSelectAll = () => {
    const nextSelected = new Set(selected);
    pageRowIds.forEach((rowId) => {
      if (allSelected) nextSelected.delete(rowId);
      else nextSelected.add(rowId);
    });
    setSelected(nextSelected);
  };

  // Clear all filters
  const clearAllFilters = () => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = null;
    }
    setLocalSearchTerm("");
    lastLocalValueRef.current = "";
    if (onSearchChange) {
      onSearchChange("");
    }
    setFilterValues({});
    setCurrentPage(1);
  };
  const clearFilters = () => {
    setFilterValues({});
    setCurrentPage(1);
  };

  const hasActiveFilters = currentFilters.length > 0 || localSearchTerm;
  const hasSelectedRows = selected.size > 0;

  const activeFilterChips: DataTableFilterChip[] = availableFilters.flatMap(
    (filter) => {
      if (filter.type === "date-range") {
        const from = filterValues[`${filter.field}_from`];
        const to = filterValues[`${filter.field}_to`];
        if (!from && !to) return [];
        return [
          {
            key: filter.field,
            label: filter.label,
            value: [from, to].filter(Boolean).join(" – "),
            onRemove: () => {
              handleFilterChange(`${filter.field}_from`, "");
              handleFilterChange(`${filter.field}_to`, "");
            },
          },
        ];
      }

      const value = filterValues[filter.field];
      if (!value) return [];
      const selectedOption = filter.options?.find(
        (option) => option.value === value,
      );
      return [
        {
          key: filter.field,
          label: filter.label,
          value: selectedOption?.label ?? value,
          onRemove: () => handleFilterChange(filter.field, ""),
        },
      ];
    },
  );

  const handleBulkAction = (action: BulkAction) => {
    const selectedIds = Array.from(selected);

    if (
      action.requiresConfirmation ||
      action.variant === "destructive" ||
      /\b(delete|remove|archive|revoke)\b/i.test(action.label)
    ) {
      confirmAction({
        title: `${action.label}?`,
        description:
          action.confirmationMessage ||
          `Apply “${action.label}” to ${selectedIds.length} selected item${selectedIds.length === 1 ? "" : "s"}?`,
        confirmLabel: action.label,
        onConfirm: () => action.onClick(selectedIds),
      });
      return;
    }

    action.onClick(selectedIds);
  };

  const toggleColumn = (columnKey: string) => {
    setVisibleColumnKeys((current) => {
      const next = new Set(current);
      if (next.has(columnKey)) {
        if (next.size === 1) return current;
        next.delete(columnKey);
      } else {
        next.add(columnKey);
      }
      return next;
    });
  };

  const resetVisibleColumns = () => {
    setVisibleColumnKeys(new Set(initialVisibleColumnKeys));
  };

  const renderFilterControl = (filterDef: FilterDefinition) => {
    if (filterDef.type === "select") {
      return filterDef.isSearchable ? (
        <SearchableSelect
          key={filterDef.field}
          aria-label={`Filter by ${filterDef.label}`}
          options={filterDef.options || []}
          value={filterValues[filterDef.field] || ""}
          onChange={(value) => handleFilterChange(filterDef.field, value || "")}
          placeholder={`All ${filterDef.label}`}
          className="w-full md:w-[180px]"
        />
      ) : (
        <select
          key={filterDef.field}
          aria-label={`Filter by ${filterDef.label}`}
          value={filterValues[filterDef.field] || ""}
          onChange={(event) =>
            handleFilterChange(filterDef.field, event.target.value)
          }
          className="h-11 w-full rounded-md border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] md:h-9 md:w-[150px]"
        >
          <option value="">All {filterDef.label.toLowerCase()}</option>
          {filterDef.options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      );
    }

    if (filterDef.type === "date") {
      return (
        <div className="relative w-full md:w-[170px]" key={filterDef.field}>
          <DatePicker
            selected={
              filterValues[filterDef.field]
                ? parseISO(filterValues[filterDef.field])
                : null
            }
            onChange={(date: Date | null) => {
              handleFilterChange(
                filterDef.field,
                date && isValid(date) ? format(date, "yyyy-MM-dd") : "",
              );
            }}
            dateFormat="yyyy-MM-dd"
            isClearable
            portalId="root"
            aria-label={`Filter by ${filterDef.label}`}
            placeholderText={filterDef.label}
            className="h-11 w-full rounded-md border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 pr-9 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] md:h-9"
          />
          <CalendarIcon
            className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--vms-ink-muted)]"
            aria-hidden="true"
          />
        </div>
      );
    }

    return (
      <div className="relative w-full md:w-[260px]" key={filterDef.field}>
        <DatePicker
          selectsRange
          startDate={
            filterValues[`${filterDef.field}_from`]
              ? parseISO(filterValues[`${filterDef.field}_from`])
              : undefined
          }
          endDate={
            filterValues[`${filterDef.field}_to`]
              ? parseISO(filterValues[`${filterDef.field}_to`])
              : undefined
          }
          onChange={(update: [Date | null, Date | null]) => {
            const [start, end] = update;
            handleFilterChange(
              `${filterDef.field}_from`,
              start && isValid(start) ? format(start, "yyyy-MM-dd") : "",
            );
            handleFilterChange(
              `${filterDef.field}_to`,
              end && isValid(end) ? format(end, "yyyy-MM-dd") : "",
            );
          }}
          isClearable
          portalId="root"
          aria-label={`Filter by ${filterDef.label} range`}
          dateFormat="MMM d, yyyy"
          placeholderText={filterDef.label}
          className="h-11 w-full rounded-md border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 pr-9 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] md:h-9"
        />
        <CalendarIcon
          className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--vms-ink-muted)]"
          aria-hidden="true"
        />
      </div>
    );
  };

  return (
    <div className={cn("w-full space-y-4", className)}>
      {confirmationDialog}
      <DataTableToolbar
        tableLabel={tableLabel}
        searchable={searchable}
        searchPlaceholder={searchPlaceholder}
        searchValue={localSearchTerm}
        searchInputRef={searchInputRef}
        onSearchChange={handleSearchChange}
        availableFilters={availableFilters}
        activeFilterCount={activeFilterChips.length}
        filterChips={activeFilterChips}
        renderFilterControl={renderFilterControl}
        onClearAll={clearAllFilters}
        hasActiveFilters={Boolean(hasActiveFilters)}
        displayTotal={displayTotal}
        enableViewControls={enableViewControls}
        columnPickerRef={columnPickerRef}
        columns={safeColumns}
        visibleColumnKeys={visibleColumnKeys}
        onToggleColumn={toggleColumn}
        onResetColumns={resetVisibleColumns}
        cardViewEnabled={cardViewEnabled}
        viewMode={viewMode}
        onViewModeChange={() =>
          setViewMode((current) => (current === "table" ? "cards" : "table"))
        }
        density={density}
        onDensityChange={() =>
          setDensity((current) =>
            current === "comfortable" ? "compact" : "comfortable",
          )
        }
      />

      <DataTableBulkActions
        selectedCount={selectable ? selected.size : 0}
        actions={bulkActions}
        onAction={handleBulkAction}
        onClear={() => setSelected(new Set())}
      />

      <DataTableResults
        data={paginatedData}
        visibleColumns={visibleColumns}
        isLoading={isLoading}
        isRetrying={isFetching}
        errorMessage={errorMessage}
        isStale={isStale}
        staleMessage={staleMessage}
        onRetry={onRetry}
        tableLabel={tableLabel}
        stickyFirstColumn={stickyFirstColumn}
        scrollHint={scrollHint}
        viewMode={viewMode}
        selectable={selectable}
        selected={selected}
        onToggleRowSelection={toggleRowSelection}
        onToggleSelectAll={toggleSelectAll}
        allSelected={allSelected}
        someSelected={someSelected}
        density={density}
        sortState={sortState}
        onSort={handleSort}
        emptyMessage={emptyMessage}
        emptyAction={emptyAction}
        hasActiveFilters={Boolean(hasActiveFilters)}
        onClearAll={clearAllFilters}
        rowIdOf={rowIdOf}
        rowClassName={rowClassName}
        enableRowStriping={enableRowStriping}
        mobileSummary={mobileSummary}
        renderCard={renderCard}
        onRowClick={onRowClick}
      />

      <DataTablePagination
        page={currentPage}
        pageSize={pageSize}
        pageSizeOptions={pageSizeOptions}
        onPageSizeChange={onPageSizeChange}
        showPagination={showPagination}
        total={displayTotal}
        totalPages={totalPages}
        compact={useCompactPagination}
        onPageChange={setCurrentPage}
        isFetching={isFetching}
      />

      {selectable && selected.size > 0 ? (
        <p
          className="border-t border-[var(--vms-line)] pt-3 text-xs text-[var(--vms-ink-muted)]"
          aria-live="polite"
        >
          {selected.size} row{selected.size !== 1 ? "s" : ""} selected
        </p>
      ) : null}
    </div>
  );
}
