"use client";
import { useCallback, useEffect, useRef, useState } from "react";
function namespaceFor(key, label) {
    const slug = (key || label)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    return "list." + (slug || "table") + ".";
}
export function useDataTableUrlState({ tableKey, tableLabel, columns, availableFilters, initialFilters, initialSearch, initialSort, search, setSearch, filters, setFilters, sort, setSort, page, setPage, externalPage, pageSize, pageSizeOptions, initialPageSize, onPageSizeChange, onSearchChange, onSortChange, canShowCards, viewMode, setViewMode, }) {
    const prefix = tableKey === false ? null : namespaceFor(tableKey, tableLabel);
    const [ready, setReady] = useState(false);
    const [queryStateActive, setQueryStateActive] = useState(false);
    const skipNextWriteRef = useRef(false);
    const hadQueryStateRef = useRef(false);
    const initialPageSizeRef = useRef(initialPageSize);
    const getInitialFilterValues = useCallback(() => {
        const values = {};
        initialFilters.forEach((filter) => {
            if (filter.value === undefined ||
                filter.value === null ||
                filter.value === "") {
                return;
            }
            const definition = availableFilters.find((candidate) => candidate.field === filter.field);
            if (definition?.type === "date-range") {
                if (filter.operator === "gte") {
                    values[filter.field + "_from"] = String(filter.value);
                }
                else if (filter.operator === "lte") {
                    values[filter.field + "_to"] = String(filter.value);
                }
            }
            else {
                values[filter.field] = String(filter.value);
            }
        });
        return values;
    }, [availableFilters, initialFilters]);
    const readQueryState = useCallback(() => {
        if (!prefix || typeof window === "undefined")
            return null;
        const params = new URLSearchParams(window.location.search);
        if (params.get(prefix + "v") !== "1")
            return null;
        const filterValues = {};
        availableFilters.forEach((definition) => {
            const fieldKey = prefix + "filter." + definition.field;
            if (definition.type === "date-range") {
                const from = params.get(fieldKey + ".from");
                const to = params.get(fieldKey + ".to");
                if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
                    filterValues[definition.field + "_from"] = from;
                }
                if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
                    filterValues[definition.field + "_to"] = to;
                }
                return;
            }
            const value = params.get(fieldKey);
            if (!value)
                return;
            if (definition.type === "select" &&
                definition.options &&
                !definition.options.some((option) => option.value === value)) {
                return;
            }
            if (definition.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
                return;
            }
            filterValues[definition.field] = value;
        });
        const sortValue = params.get(prefix + "sort");
        const sortMatch = sortValue?.match(/^([^:]+):(asc|desc)$/);
        const safeSort = sortMatch &&
            columns.some((column) => column.key === sortMatch[1] && column.sortable)
            ? sortMatch
            : null;
        const requestedPage = Number(params.get(prefix + "page") || 1);
        const requestedPageSize = Number(params.get(prefix + "size"));
        return {
            search: params.get(prefix + "q") || "",
            filters: filterValues,
            sort: safeSort
                ? {
                    column: safeSort[1],
                    direction: safeSort[2],
                }
                : { column: "", direction: null },
            page: Number.isInteger(requestedPage) && requestedPage > 0
                ? requestedPage
                : 1,
            pageSize: Number.isInteger(requestedPageSize) &&
                pageSizeOptions.includes(requestedPageSize)
                ? requestedPageSize
                : pageSize,
            view: params.get(prefix + "view") === "cards" && canShowCards
                ? "cards"
                : "table",
        };
    }, [
        availableFilters,
        canShowCards,
        columns,
        pageSize,
        pageSizeOptions,
        prefix,
    ]);
    const refs = useRef({
        setSearch,
        setFilters,
        setSort,
        setPage,
        setViewMode,
        initialSearch,
        initialSort,
        externalPage,
        pageSize,
        initialPageSize: initialPageSizeRef.current,
        onPageSizeChange,
        onSearchChange,
        onSortChange,
        readQueryState,
        getInitialFilterValues,
    });
    refs.current = {
        setSearch,
        setFilters,
        setSort,
        setPage,
        setViewMode,
        initialSearch,
        initialSort,
        externalPage,
        pageSize,
        initialPageSize: initialPageSizeRef.current,
        onPageSizeChange,
        onSearchChange,
        onSortChange,
        readQueryState,
        getInitialFilterValues,
    };
    useEffect(() => {
        if (!prefix) {
            setReady(true);
            return;
        }
        const applyQueryState = () => {
            const current = refs.current;
            const queryState = current.readQueryState();
            if (queryState) {
                hadQueryStateRef.current = true;
                setQueryStateActive(true);
                skipNextWriteRef.current = true;
                current.setSearch(queryState.search);
                current.setFilters(queryState.filters);
                current.setSort(queryState.sort);
                current.setPage(queryState.page);
                current.setViewMode(queryState.view);
                if (queryState.search !== current.initialSearch) {
                    current.onSearchChange?.(queryState.search);
                }
                const querySort = queryState.sort.column && queryState.sort.direction
                    ? queryState.sort.column + ":" + queryState.sort.direction
                    : null;
                if (querySort !== current.initialSort) {
                    current.onSortChange?.(querySort);
                }
                if (current.onPageSizeChange &&
                    queryState.pageSize !== current.pageSize) {
                    current.onPageSizeChange(queryState.pageSize);
                }
            }
            else {
                const wasActive = hadQueryStateRef.current;
                hadQueryStateRef.current = false;
                setQueryStateActive(false);
                current.setSearch(wasActive ? "" : current.initialSearch);
                current.setFilters(wasActive ? {} : current.getInitialFilterValues());
                if (!wasActive && current.initialSort) {
                    const [column, direction] = current.initialSort.split(":");
                    current.setSort({
                        column: column || "",
                        direction: direction === "asc" || direction === "desc" ? direction : null,
                    });
                }
                else {
                    current.setSort({ column: "", direction: null });
                }
                current.setPage(1);
                current.setViewMode("table");
                if (wasActive) {
                    current.onSearchChange?.("");
                    current.onSortChange?.(null);
                    if (current.externalPage !== undefined)
                        current.setPage(1);
                    if (current.onPageSizeChange &&
                        current.pageSize !== current.initialPageSize) {
                        current.onPageSizeChange(current.initialPageSize);
                    }
                }
            }
            setReady(true);
        };
        applyQueryState();
        window.addEventListener("popstate", applyQueryState);
        return () => window.removeEventListener("popstate", applyQueryState);
    }, [prefix]);
    useEffect(() => {
        if (!prefix || !ready || typeof window === "undefined")
            return;
        if (skipNextWriteRef.current) {
            skipNextWriteRef.current = false;
            return;
        }
        const params = new URLSearchParams(window.location.search);
        for (const key of Array.from(params.keys())) {
            if (key.startsWith(prefix))
                params.delete(key);
        }
        const activeSort = sort.column && sort.direction ? sort.column + ":" + sort.direction : null;
        const hasState = Boolean(search) ||
            Object.keys(filters).length > 0 ||
            Boolean(activeSort) ||
            page !== 1 ||
            (onPageSizeChange && pageSize !== initialPageSizeRef.current) ||
            viewMode !== "table";
        if (hasState) {
            params.set(prefix + "v", "1");
            if (search)
                params.set(prefix + "q", search);
            if (activeSort)
                params.set(prefix + "sort", activeSort);
            if (page > 1)
                params.set(prefix + "page", String(page));
            if (onPageSizeChange && pageSize !== initialPageSizeRef.current) {
                params.set(prefix + "size", String(pageSize));
            }
            if (viewMode === "cards")
                params.set(prefix + "view", "cards");
            availableFilters.forEach((definition) => {
                const fieldKey = prefix + "filter." + definition.field;
                if (definition.type === "date-range") {
                    const from = filters[definition.field + "_from"];
                    const to = filters[definition.field + "_to"];
                    if (from)
                        params.set(fieldKey + ".from", from);
                    if (to)
                        params.set(fieldKey + ".to", to);
                    return;
                }
                const value = filters[definition.field];
                if (value)
                    params.set(fieldKey, value);
            });
        }
        const query = params.toString();
        const nextUrl = window.location.pathname +
            (query ? "?" + query : "") +
            window.location.hash;
        const currentUrl = window.location.pathname + window.location.search + window.location.hash;
        if (nextUrl !== currentUrl) {
            // Passing null lets the host framework copy its internal history entry
            // onto the new record and sync its router search params.
            window.history.replaceState(null, "", nextUrl);
        }
    }, [
        availableFilters,
        filters,
        onPageSizeChange,
        page,
        pageSize,
        prefix,
        ready,
        search,
        sort,
        viewMode,
    ]);
    return { queryStateActive, queryStateReady: ready };
}
//# sourceMappingURL=useDataTableUrlState.js.map