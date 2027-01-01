"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useMemo, useCallback, useEffect, useRef, } from "react";
import { DataTableBulkActions } from "./DataTableBulkActions";
import { DataTablePagination } from "./DataTablePagination";
import { DataTableResults } from "./DataTableResults";
import { DataTableToolbar } from "./DataTableToolbar";
import { InfoHint } from "./Form";
import { useConfirmAction } from "./Overlay";
import { useDataTableUrlState } from "./useDataTableUrlState";
import { useMediaQuery } from "./useMediaQuery";
import { cn } from "./utils";
/**
 * A React key must be a primitive. Tables whose rows carry no `id` used to fall
 * back to `String(row)`, which is `"[object Object]"` for every row: React then
 * reported duplicate keys and could duplicate or drop rows. Identities are
 * therefore normalized, with a per-object fallback that is stable for the life
 * of the row object.
 */
const rowIdCache = new WeakMap();
let rowIdSequence = 0;
function toRowId(value) {
    if (typeof value === "string")
        return value;
    if (typeof value === "number" || typeof value === "bigint") {
        return String(value);
    }
    return "";
}
function stableRowId(row, explicit) {
    const direct = toRowId(explicit);
    if (direct)
        return direct;
    if (row && typeof row === "object") {
        const cached = rowIdCache.get(row);
        if (cached)
            return cached;
        const generated = `row-${++rowIdSequence}`;
        rowIdCache.set(row, generated);
        return generated;
    }
    return toRowId(row);
}
const EMPTY_FILTER_DEFINITIONS = [];
const EMPTY_FILTER_CONFIG = [];
const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 30, 50, 100];
export function DataTable({ data, columns, searchable = true, searchPlaceholder = "Search...", pageSize = 10, pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS, onPageSizeChange, showPagination = true, emptyMessage = "No records yet.", emptyAction, className, selectable = false, getRowId = (row) => toRowId(row?.id), selectedRows, onSelectionChange, serverSide = false, total, currentPage: externalPage, onPageChange, initialSearch: propInitialSearch = "", onSearchChange, availableFilters = EMPTY_FILTER_DEFINITIONS, initialFilters: propInitialFilters = EMPTY_FILTER_CONFIG, onFiltersChange, initialSort: propInitialSort = null, onSortChange, disableClientSideFiltering = false, disableClientSideSorting = false, bulkActions = [], isLoading = false, isFetching = false, mobileSummary, renderCard, onRowClick, enableCardView = true, tableLabel = "Data table", stickyFirstColumn = false, scrollHint, isStale = false, staleMessage = "Showing the last available data.", onRetry, errorMessage = null, rowClassName, enableRowStriping = false, enableViewControls = true, initialDensity = "comfortable", urlStateKey, hierarchy, }) {
    const useCompactPagination = useMediaQuery("(max-width: 479px)");
    // Validate and normalize inputs to prevent runtime errors
    const safeData = useMemo(() => (Array.isArray(data) ? data : []), [data]);
    const safeColumns = useMemo(() => (Array.isArray(columns) ? columns : []), [columns]);
    // One identity function for keys, selection and hierarchy lookups, so a row
    // is the same child everywhere it appears.
    const rowIdOf = useCallback((row) => stableRowId(row, getRowId(row)), [getRowId]);
    const effectiveInitialSearch = propInitialSearch || "";
    const effectiveInitialFilters = propInitialFilters;
    const initialVisibleColumnKeys = useMemo(() => safeColumns
        .filter((column) => !column.hiddenByDefault)
        .map((column) => column.key), [safeColumns]);
    const [localSearchTerm, setLocalSearchTerm] = useState(effectiveInitialSearch);
    const { confirmAction, confirmationDialog } = useConfirmAction();
    const searchInputRef = useRef(null);
    const columnPickerRef = useRef(null);
    useEffect(() => {
        if (!enableViewControls)
            return;
        const dismissColumnPicker = (event) => {
            const picker = columnPickerRef.current;
            if (picker?.open && !picker.contains(event.target)) {
                picker.open = false;
            }
        };
        document.addEventListener("pointerdown", dismissColumnPicker);
        return () => document.removeEventListener("pointerdown", dismissColumnPicker);
    }, [enableViewControls]);
    const isUserTypingRef = useRef(false);
    const lastLocalValueRef = useRef(effectiveInitialSearch);
    const searchDebounceRef = useRef(null);
    const [visibleColumnKeys, setVisibleColumnKeys] = useState(() => new Set(initialVisibleColumnKeys));
    const [density, setDensity] = useState(initialDensity);
    // Table is the canonical register view; cards are an optional alternate view.
    // A hierarchy keeps the table because card order would lose parent context.
    const [viewMode, setViewMode] = useState("table");
    const cardViewEnabled = enableCardView && !hierarchy;
    // Internal state for filters - map field to value
    const [filterValues, setFilterValues] = useState(() => {
        const initial = {};
        effectiveInitialFilters.forEach((filter) => {
            if (filter.value !== undefined &&
                filter.value !== null &&
                filter.value !== "") {
                const filterDef = availableFilters.find((f) => f.field === filter.field);
                if (filterDef?.type === "date-range") {
                    if (filter.operator === "gte") {
                        initial[`${filter.field}_from`] = String(filter.value);
                    }
                    else if (filter.operator === "lte") {
                        initial[`${filter.field}_to`] = String(filter.value);
                    }
                }
                else {
                    initial[filter.field] = String(filter.value);
                }
            }
        });
        return initial;
    });
    // Internal state for sort
    const [sortState, setSortState] = useState(() => {
        if (propInitialSort) {
            const [column, direction] = propInitialSort.split(":");
            return {
                column: column || "",
                direction: (direction === "asc" || direction === "desc"
                    ? direction
                    : null),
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
        if (effectiveInitialSearch !== undefined &&
            effectiveInitialSearch !== lastLocalValueRef.current &&
            !isUserTypingRef.current &&
            queryStateReady &&
            !queryStateActive) {
            setLocalSearchTerm(effectiveInitialSearch);
            lastLocalValueRef.current = effectiveInitialSearch;
        }
    }, [effectiveInitialSearch, queryStateActive, queryStateReady]);
    useEffect(() => {
        setVisibleColumnKeys((current) => {
            const next = new Set(Array.from(current).filter((key) => safeColumns.some((column) => column.key === key)));
            initialVisibleColumnKeys.forEach((key) => {
                if (!safeColumns.some((column) => column.key === key))
                    return;
                const wasPresent = current.has(key);
                if (wasPresent || current.size === 0)
                    next.add(key);
            });
            return next;
        });
    }, [initialVisibleColumnKeys, safeColumns]);
    useEffect(() => () => {
        if (searchDebounceRef.current) {
            clearTimeout(searchDebounceRef.current);
        }
    }, []);
    const visibleColumns = useMemo(() => safeColumns.filter((column) => visibleColumnKeys.has(column.key)), [safeColumns, visibleColumnKeys]);
    // Sync filter values with external initialFilters
    // Use ref to avoid circular dependency that causes infinite loops
    const prevInitialFiltersStringRef = useRef(JSON.stringify(effectiveInitialFilters));
    const lastNotifiedFiltersStringRef = useRef(null);
    useEffect(() => {
        // Serialize to check for actual changes
        const currentFiltersString = JSON.stringify(effectiveInitialFilters);
        // Skip if filters haven't actually changed
        if (currentFiltersString === prevInitialFiltersStringRef.current)
            return;
        prevInitialFiltersStringRef.current = currentFiltersString;
        // The parent echoing filters this table just emitted must not overwrite
        // newer local edits; otherwise the two copies can ping-pong.
        if (currentFiltersString === lastNotifiedFiltersStringRef.current)
            return;
        const newFilterValues = {};
        effectiveInitialFilters.forEach((filter) => {
            if (filter.value !== undefined &&
                filter.value !== null &&
                filter.value !== "") {
                const filterDef = availableFilters.find((f) => f.field === filter.field);
                if (filterDef?.type === "date-range") {
                    if (filter.operator === "gte") {
                        newFilterValues[`${filter.field}_from`] = String(filter.value);
                    }
                    else if (filter.operator === "lte") {
                        newFilterValues[`${filter.field}_to`] = String(filter.value);
                    }
                }
                else {
                    newFilterValues[filter.field] = String(filter.value);
                }
            }
        });
        setFilterValues(newFilterValues);
    }, [effectiveInitialFilters, availableFilters]);
    // Sync sort state only when the external default changes after mount.
    const previousInitialSortRef = useRef(propInitialSort);
    useEffect(() => {
        if (previousInitialSortRef.current === propInitialSort)
            return;
        previousInitialSortRef.current = propInitialSort;
        if (propInitialSort) {
            const [column, direction] = propInitialSort.split(":");
            setSortState({
                column: column || "",
                direction: (direction === "asc" || direction === "desc"
                    ? direction
                    : null),
            });
        }
        else {
            setSortState({ column: "", direction: null });
        }
    }, [propInitialSort]);
    // Build filters from internal filterValues
    const currentFilters = useMemo(() => {
        // Keep mandatory server scope filters even when they have no editable control.
        const filters = effectiveInitialFilters.filter((filter) => !availableFilters.some((definition) => definition.field === filter.field));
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
            }
            else {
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
    const prevFiltersRef = useRef([]);
    // Notify parent when filters change (only if they actually changed)
    useEffect(() => {
        // Deep compare to check if filters actually changed
        const filtersChanged = currentFilters.length !== prevFiltersRef.current.length ||
            currentFilters.some((filter, idx) => {
                const prevFilter = prevFiltersRef.current[idx];
                return (!prevFilter ||
                    filter.field !== prevFilter.field ||
                    filter.operator !== prevFilter.operator ||
                    filter.value !== prevFilter.value);
            });
        if (filtersChanged && onFiltersChangeRef.current) {
            lastNotifiedFiltersStringRef.current = JSON.stringify(currentFilters);
            onFiltersChangeRef.current(currentFilters);
            prevFiltersRef.current = currentFilters;
        }
    }, [currentFilters]);
    // Internal selection state if not controlled
    const [internalSelected, setInternalSelected] = useState(new Set());
    const selected = selectedRows !== undefined ? selectedRows : internalSelected;
    const setSelected = onSelectionChange || setInternalSelected;
    const getComparableValue = useCallback((row, column) => {
        if (column.sortValue)
            return String(column.sortValue(row));
        const rawValue = row[column.key];
        if (rawValue !== undefined && rawValue !== null) {
            return String(rawValue);
        }
        if (column.accessor) {
            const accessorValue = column.accessor(row);
            if (typeof accessorValue === "string" ||
                typeof accessorValue === "number" ||
                typeof accessorValue === "boolean") {
                return String(accessorValue);
            }
            return "";
        }
        return "";
    }, []);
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
                const comparableValue = Number.isFinite(numericValue) && Number.isFinite(numericFilter)
                    ? numericValue
                    : String(value ?? "");
                const comparableFilter = Number.isFinite(numericValue) && Number.isFinite(numericFilter)
                    ? numericFilter
                    : String(filter.value);
                if (filter.operator === "gt")
                    return comparableValue > comparableFilter;
                if (filter.operator === "gte")
                    return comparableValue >= comparableFilter;
                if (filter.operator === "lt")
                    return comparableValue < comparableFilter;
                if (filter.operator === "lte")
                    return comparableValue <= comparableFilter;
                return true;
            });
        }
        // Apply search
        if (localSearchTerm) {
            const searchLower = localSearchTerm.toLowerCase();
            result = result.filter((row) => safeColumns.some((col) => {
                const value = getComparableValue(row, col);
                return value.toLowerCase().includes(searchLower);
            }));
        }
        if (hierarchy) {
            const byId = new Map();
            safeData.forEach((row) => byId.set(rowIdOf(row), row));
            const matched = new Set(result.map((row) => rowIdOf(row)));
            const isNarrowed = Boolean(localSearchTerm) || currentFilters.length > 0;
            if (isNarrowed) {
                // Keep every match reachable: a match with a collapsed parent brings
                // its ancestors along so the row still reads in context.
                const keep = new Set(matched);
                matched.forEach((id) => {
                    let parent = hierarchy.parentId(byId.get(id));
                    while (parent && byId.has(parent) && !keep.has(parent)) {
                        keep.add(parent);
                        const parentRow = byId.get(parent);
                        parent = parentRow ? hierarchy.parentId(parentRow) : null;
                    }
                });
                result = safeData.filter((row) => keep.has(rowIdOf(row)));
            }
            else {
                result = safeData.filter((row) => {
                    if (!matched.has(rowIdOf(row)))
                        return false;
                    let parent = hierarchy.parentId(row);
                    while (parent && byId.has(parent)) {
                        if (!hierarchy.isExpanded(parent))
                            return false;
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
        if (!column)
            return filteredData;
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
        if (serverSide || !showPagination)
            return sortedData;
        const startIndex = (currentPage - 1) * pageSize;
        const endIndex = startIndex + pageSize;
        return sortedData.slice(startIndex, endIndex);
    }, [sortedData, currentPage, pageSize, showPagination, serverSide]);
    const totalPages = serverSide && total !== undefined
        ? Math.ceil(total / pageSize)
        : Math.ceil(sortedData.length / pageSize);
    const displayTotal = serverSide && total !== undefined ? total : sortedData.length;
    const pageRowIds = paginatedData.map((row) => rowIdOf(row));
    const selectedOnPage = pageRowIds.filter((rowId) => selected.has(rowId)).length;
    const allSelected = pageRowIds.length > 0 && selectedOnPage === pageRowIds.length;
    const someSelected = selectedOnPage > 0 && !allSelected;
    // Handle sorting
    const handleSort = (columnKey) => {
        setSortState((prev) => {
            let newState;
            if (prev.column === columnKey) {
                if (prev.direction === "asc") {
                    newState = { column: columnKey, direction: "desc" };
                }
                else if (prev.direction === "desc") {
                    newState = { column: "", direction: null };
                }
                else {
                    newState = { column: columnKey, direction: "asc" };
                }
            }
            else {
                newState = { column: columnKey, direction: "asc" };
            }
            // If API-level sorting is enabled, notify parent
            if (onSortChange) {
                if (newState.column && newState.direction) {
                    const sortString = `${newState.column}:${newState.direction}`;
                    onSortChange(sortString);
                }
                else {
                    onSortChange(null);
                }
            }
            return newState;
        });
        setCurrentPage(1);
    };
    // Handle search change - update local state immediately, then update parent
    const handleSearchChange = useCallback((value) => {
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
    }, [onSearchChange, setCurrentPage]);
    // Handle filter change - memoized to prevent re-renders
    const handleFilterChange = useCallback((field, value) => {
        setFilterValues((prev) => {
            const newValues = { ...prev };
            if (value === "" || value === undefined) {
                delete newValues[field];
            }
            else {
                newValues[field] = value;
            }
            return newValues;
        });
        setCurrentPage(1);
    }, [setCurrentPage]);
    // Selection handlers
    const toggleRowSelection = (rowId) => {
        const newSelected = new Set(selected);
        if (newSelected.has(rowId)) {
            newSelected.delete(rowId);
        }
        else {
            newSelected.add(rowId);
        }
        setSelected(newSelected);
    };
    const toggleSelectAll = () => {
        const nextSelected = new Set(selected);
        pageRowIds.forEach((rowId) => {
            if (allSelected)
                nextSelected.delete(rowId);
            else
                nextSelected.add(rowId);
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
    const hasActiveFilters = currentFilters.length > 0 || localSearchTerm;
    const activeFilterChips = availableFilters.flatMap((filter) => {
        if (filter.type === "date-range") {
            const from = filterValues[`${filter.field}_from`];
            const to = filterValues[`${filter.field}_to`];
            if (!from && !to)
                return [];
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
        if (!value)
            return [];
        const selectedOption = filter.options?.find((option) => option.value === value);
        return [
            {
                key: filter.field,
                label: filter.label,
                value: selectedOption?.label ?? value,
                onRemove: () => handleFilterChange(filter.field, ""),
            },
        ];
    });
    const handleBulkAction = (action) => {
        const selectedIds = Array.from(selected);
        if (action.requiresConfirmation ||
            action.variant === "destructive" ||
            /\b(delete|remove|archive|revoke)\b/i.test(action.label)) {
            confirmAction({
                title: `${action.label}?`,
                description: action.confirmationMessage ||
                    `Apply “${action.label}” to ${selectedIds.length} selected item${selectedIds.length === 1 ? "" : "s"}?`,
                confirmLabel: action.label,
                onConfirm: () => action.onClick(selectedIds),
            });
            return;
        }
        action.onClick(selectedIds);
    };
    const toggleColumn = (columnKey) => {
        setVisibleColumnKeys((current) => {
            const next = new Set(current);
            if (next.has(columnKey)) {
                if (next.size === 1)
                    return current;
                next.delete(columnKey);
            }
            else {
                next.add(columnKey);
            }
            return next;
        });
    };
    const resetVisibleColumns = () => {
        setVisibleColumnKeys(new Set(initialVisibleColumnKeys));
    };
    const renderFilterControl = (filterDef) => {
        const hint = filterDef.hint ? (_jsx(InfoHint, { content: filterDef.hint, label: `About ${filterDef.label}` })) : null;
        if (filterDef.type === "select") {
            return (_jsxs("div", { className: "vms-ui-datatable-filter", children: [_jsxs("select", { "aria-label": `Filter by ${filterDef.label}`, value: filterValues[filterDef.field] || "", onChange: (event) => handleFilterChange(filterDef.field, event.target.value), className: "vms-ui-datatable-filter__select", children: [_jsxs("option", { value: "", children: ["All ", filterDef.label.toLowerCase()] }), filterDef.options?.map((option) => (_jsx("option", { value: option.value, children: option.label }, option.value)))] }), hint] }, filterDef.field));
        }
        if (filterDef.type === "date") {
            return (_jsxs("div", { className: "vms-ui-datatable-filter vms-ui-datatable-filter--date", children: [_jsx("input", { type: "date", "aria-label": `Filter by ${filterDef.label}`, value: filterValues[filterDef.field] || "", onChange: (event) => handleFilterChange(filterDef.field, event.target.value), className: "vms-ui-datatable-filter__date" }), hint] }, filterDef.field));
        }
        return (_jsxs("fieldset", { className: "vms-ui-datatable-filter vms-ui-datatable-filter--date-range", "aria-label": `Filter by ${filterDef.label} range`, children: [_jsx("input", { type: "date", "aria-label": `${filterDef.label} from`, value: filterValues[`${filterDef.field}_from`] || "", onChange: (event) => handleFilterChange(`${filterDef.field}_from`, event.target.value), className: "vms-ui-datatable-filter__date" }), _jsx("span", { "aria-hidden": "true", className: "vms-ui-datatable-filter__date-separator", children: "\u2013" }), _jsx("input", { type: "date", "aria-label": `${filterDef.label} to`, value: filterValues[`${filterDef.field}_to`] || "", onChange: (event) => handleFilterChange(`${filterDef.field}_to`, event.target.value), className: "vms-ui-datatable-filter__date" }), hint] }, filterDef.field));
    };
    return (_jsxs("div", { className: cn("vms-ui-datatable", className), children: [confirmationDialog, _jsx(DataTableToolbar, { tableLabel: tableLabel, searchable: searchable, searchPlaceholder: searchPlaceholder, searchValue: localSearchTerm, searchInputRef: searchInputRef, onSearchChange: handleSearchChange, availableFilters: availableFilters, activeFilterCount: activeFilterChips.length, filterChips: activeFilterChips, renderFilterControl: renderFilterControl, onClearAll: clearAllFilters, hasActiveFilters: Boolean(hasActiveFilters), displayTotal: displayTotal, enableViewControls: enableViewControls, columnPickerRef: columnPickerRef, columns: safeColumns, visibleColumnKeys: visibleColumnKeys, onToggleColumn: toggleColumn, onResetColumns: resetVisibleColumns, cardViewEnabled: cardViewEnabled, viewMode: viewMode, onViewModeChange: () => setViewMode((current) => (current === "table" ? "cards" : "table")), density: density, onDensityChange: () => setDensity((current) => current === "comfortable" ? "compact" : "comfortable") }), _jsx(DataTableBulkActions, { selectedCount: selectable ? selected.size : 0, actions: bulkActions, onAction: handleBulkAction, onClear: () => setSelected(new Set()) }), _jsx(DataTableResults, { data: paginatedData, visibleColumns: visibleColumns, isLoading: isLoading, isRetrying: isFetching, errorMessage: errorMessage, isStale: isStale, staleMessage: staleMessage, onRetry: onRetry, tableLabel: tableLabel, stickyFirstColumn: stickyFirstColumn, scrollHint: scrollHint, viewMode: viewMode, selectable: selectable, selected: selected, onToggleRowSelection: toggleRowSelection, onToggleSelectAll: toggleSelectAll, allSelected: allSelected, someSelected: someSelected, density: density, sortState: sortState, onSort: handleSort, emptyMessage: emptyMessage, emptyAction: emptyAction, hasActiveFilters: Boolean(hasActiveFilters), onClearAll: clearAllFilters, rowIdOf: rowIdOf, rowClassName: rowClassName, enableRowStriping: enableRowStriping, mobileSummary: mobileSummary, renderCard: renderCard, onRowClick: onRowClick }), _jsx(DataTablePagination, { page: currentPage, pageSize: pageSize, pageSizeOptions: pageSizeOptions, onPageSizeChange: onPageSizeChange, showPagination: showPagination, total: displayTotal, totalPages: totalPages, compact: useCompactPagination, onPageChange: setCurrentPage, isFetching: isFetching }), selectable && selected.size > 0 ? (_jsxs("p", { className: "vms-ui-datatable__selection-count", "aria-live": "polite", children: [selected.size, " row", selected.size !== 1 ? "s" : "", " selected"] })) : null] }));
}
//# sourceMappingURL=DataTable.js.map