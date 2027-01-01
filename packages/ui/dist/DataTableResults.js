"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Button } from "./Button";
import { InlineAlert } from "./Display";
import { IconArrowDown, IconArrowUp, IconArrowUpDown, IconCheckSquare, IconInbox, IconSearchX, IconSquare, } from "./icons";
import { cn } from "./utils";
function EmptyState({ hasActiveFilters, emptyMessage, emptyAction, onClearAll, }) {
    return (_jsxs("div", { className: "vms-ui-datatable-empty", children: [hasActiveFilters ? (_jsx(IconSearchX, { className: "vms-ui-datatable-empty__icon" })) : (_jsx(IconInbox, { className: "vms-ui-datatable-empty__icon" })), _jsx("p", { className: "vms-ui-datatable-empty__message", children: hasActiveFilters
                    ? "Nothing matches the current search and filters."
                    : emptyMessage }), hasActiveFilters ? (_jsx(Button, { variant: "outline", size: "sm", onClick: onClearAll, children: "Clear search and filters" })) : (emptyAction)] }));
}
function GeneratedMobileSummary({ row, columns, }) {
    const summaryColumns = columns
        .filter((column) => !column.mobileHide)
        .slice(0, 4);
    const actionColumns = columns.filter((column) => column.mobileHide && column.accessor && column.mobileAction);
    const inferredActions = actionColumns.length > 0
        ? actionColumns
        : columns.filter((column) => column.mobileHide &&
            column.accessor &&
            /actions?/i.test(`${column.key} ${column.header}`));
    return (_jsxs("dl", { className: "vms-ui-datatable-mobile-summary", children: [summaryColumns.map((column, index) => (_jsxs("div", { className: cn("vms-ui-datatable-mobile-summary__row", index === 0 && "vms-ui-datatable-mobile-summary__primary"), children: [_jsx("dt", { className: cn("vms-ui-datatable-mobile-summary__dt", index === 0 && "vms-ui-sr-only"), children: column.header }), _jsx("dd", { className: cn("vms-ui-datatable-mobile-summary__dd", index === 0 && "vms-ui-datatable-mobile-summary__dd-primary"), children: column.accessor
                            ? column.accessor(row)
                            : String(row[column.key] ?? "—") })] }, column.key))), inferredActions.length ? (_jsxs("div", { className: "vms-ui-datatable-mobile-summary__actions", children: [_jsx("dt", { className: "vms-ui-datatable-mobile-summary__dt", children: "Actions" }), _jsx("dd", { className: "vms-ui-datatable-mobile-summary__actions-dd", children: inferredActions.map((column) => (_jsx("span", { className: "vms-ui-datatable-mobile-summary__action", children: column.accessor?.(row) }, column.key))) })] })) : null] }));
}
function responsiveHideClass(column) {
    switch (column.responsiveHide) {
        case "sm":
            return "vms-ui-datatable-cell--hide-sm";
        case "md":
            return "vms-ui-datatable-cell--hide-md";
        case "lg":
            return "vms-ui-datatable-cell--hide-lg";
        case "xl":
            return "vms-ui-datatable-cell--hide-xl";
        default:
            return undefined;
    }
}
export function DataTableResults({ data, visibleColumns, isLoading, isRetrying, errorMessage, isStale, staleMessage, onRetry, tableLabel, stickyFirstColumn, scrollHint, viewMode, selectable, selected, onToggleRowSelection, onToggleSelectAll, allSelected, someSelected, density, sortState, onSort, emptyMessage, emptyAction, hasActiveFilters, onClearAll, rowIdOf, rowClassName, enableRowStriping, mobileSummary, renderCard, onRowClick, }) {
    const empty = (_jsx(EmptyState, { hasActiveFilters: Boolean(hasActiveFilters), emptyMessage: emptyMessage, emptyAction: emptyAction, onClearAll: onClearAll }));
    const desktopRegionClassName = cn("vms-ui-datatable-table-region", viewMode === "cards" && "vms-ui-datatable-table-region--hidden");
    const mobileListClassName = cn("vms-ui-datatable-mobile-list", viewMode === "cards" && "vms-ui-datatable-mobile-list--hidden");
    const alertTitle = errorMessage
        ? isStale
            ? "Refresh failed; showing last loaded results"
            : "Results could not be loaded"
        : "Showing last loaded results";
    const alertDescription = errorMessage && isStale
        ? `${errorMessage} ${staleMessage}`
        : errorMessage || staleMessage;
    const alertTone = isStale || !errorMessage ? "warning" : "danger";
    return (_jsx("div", { className: "vms-ui-datatable-results", children: isLoading && data.length === 0 ? (_jsx("div", { className: "vms-ui-datatable-skeleton", role: "status", "aria-label": "Loading collection", children: Array.from({ length: 5 }, (_, index) => (_jsxs("div", { className: "vms-ui-datatable-skeleton__row", children: [_jsx("span", { className: "vms-ui-datatable-skeleton__bar vms-ui-datatable-skeleton__bar--check" }), _jsx("span", { className: "vms-ui-datatable-skeleton__bar vms-ui-datatable-skeleton__bar--wide" }), _jsx("span", { className: "vms-ui-datatable-skeleton__bar vms-ui-datatable-skeleton__bar--mid" }), _jsx("span", { className: "vms-ui-datatable-skeleton__bar vms-ui-datatable-skeleton__bar--pill" })] }, index))) })) : (_jsxs("div", { className: "vms-ui-datatable-results__body", children: [errorMessage || isStale ? (_jsx(InlineAlert, { className: "vms-ui-datatable-results__alert", tone: alertTone, title: alertTitle, action: onRetry ? (_jsx(Button, { variant: "outline", size: "sm", onClick: onRetry, isLoading: isRetrying, loadingLabel: "Retrying\u2026", children: "Retry" })) : null, children: alertDescription })) : null, _jsx("div", { className: desktopRegionClassName, children: _jsxs("div", { className: "vms-ui-datatable-table-region__scroll", role: "region", "aria-label": tableLabel, tabIndex: 0, children: [scrollHint ? (_jsx("p", { className: "vms-ui-datatable-scroll-hint", children: scrollHint })) : null, _jsx("div", { className: "vms-ui-datatable-table-scroll", children: _jsxs("table", { "aria-label": tableLabel, className: cn("vms-ui-datatable-table", density === "compact" && "vms-ui-datatable-table--compact"), children: [_jsx("thead", { className: "vms-ui-datatable-thead", children: _jsxs("tr", { children: [selectable ? (_jsx("th", { className: "vms-ui-datatable-th vms-ui-datatable-th--select", children: _jsx("button", { type: "button", onClick: onToggleSelectAll, className: "vms-ui-datatable-select-toggle", "aria-label": allSelected ? "Deselect all" : "Select all", children: allSelected ? (_jsx(IconCheckSquare, { className: "vms-ui-icon" })) : someSelected ? (_jsx("span", { className: "vms-ui-datatable-select-toggle__some" })) : (_jsx(IconSquare, { className: "vms-ui-icon" })) }) })) : null, visibleColumns.map((column, columnIndex) => (_jsx("th", { className: cn("vms-ui-datatable-th", column.className, (column.sticky ||
                                                            (stickyFirstColumn && columnIndex === 0)) &&
                                                            "vms-ui-datatable-cell--sticky sticky left-0", responsiveHideClass(column)), style: column.minWidth
                                                            ? { minWidth: column.minWidth }
                                                            : undefined, "aria-sort": sortState.column === column.key &&
                                                            sortState.direction
                                                            ? sortState.direction === "asc"
                                                                ? "ascending"
                                                                : "descending"
                                                            : column.sortable
                                                                ? "none"
                                                                : undefined, children: _jsxs("div", { className: "vms-ui-datatable-th__content", children: [_jsx("span", { className: "vms-ui-datatable-th__label", children: column.header }), column.sortable ? (_jsx("button", { type: "button", onClick: () => onSort(column.key), className: "vms-ui-datatable-sort", "aria-label": `Sort by ${column.header}`, children: sortState.column === column.key ? (sortState.direction === "asc" ? (_jsx(IconArrowUp, { className: "vms-ui-icon" })) : (_jsx(IconArrowDown, { className: "vms-ui-icon" }))) : (_jsx(IconArrowUpDown, { className: "vms-ui-icon" })) })) : null] }) }, column.key)))] }) }), _jsx("tbody", { children: data.length === 0 ? (_jsx("tr", { children: _jsx("td", { colSpan: visibleColumns.length + (selectable ? 1 : 0), className: "vms-ui-datatable-td vms-ui-datatable-td--empty", children: empty }) })) : (data.map((row, index) => {
                                                const rowId = rowIdOf(row);
                                                const isSelected = selected.has(rowId);
                                                return (_jsxs("tr", { onClick: onRowClick
                                                        ? (event) => {
                                                            if (event.target.closest("button,a,input,select,textarea")) {
                                                                return;
                                                            }
                                                            onRowClick(row);
                                                        }
                                                        : undefined, onKeyDown: onRowClick
                                                        ? (event) => {
                                                            if (event.target.closest("button,a,input,select,textarea")) {
                                                                return;
                                                            }
                                                            if (event.key === "Enter" ||
                                                                event.key === " ") {
                                                                event.preventDefault();
                                                                onRowClick(row);
                                                            }
                                                        }
                                                        : undefined, tabIndex: onRowClick ? 0 : undefined, className: cn("vms-ui-datatable-tr", onRowClick &&
                                                        "vms-ui-datatable-tr--clickable", enableRowStriping &&
                                                        index % 2 === 0 &&
                                                        "vms-ui-datatable-tr--striped", rowClassName?.(row), isSelected && "vms-ui-datatable-tr--selected"), children: [selectable ? (_jsx("td", { className: "vms-ui-datatable-td", children: _jsx("button", { type: "button", onClick: () => onToggleRowSelection(rowId), className: "vms-ui-datatable-row-select", "aria-label": isSelected
                                                                    ? "Deselect row"
                                                                    : "Select row", children: isSelected ? (_jsx(IconCheckSquare, { className: "vms-ui-icon" })) : (_jsx(IconSquare, { className: "vms-ui-icon" })) }) })) : null, visibleColumns.map((column, columnIndex) => (_jsx("td", { className: cn("vms-ui-datatable-td", column.className, (column.sticky ||
                                                                (stickyFirstColumn && columnIndex === 0)) &&
                                                                "vms-ui-datatable-cell--sticky sticky left-0", responsiveHideClass(column)), style: column.minWidth
                                                                ? { minWidth: column.minWidth }
                                                                : undefined, children: column.accessor
                                                                ? column.accessor(row)
                                                                : String(row[column.key] ?? "-") }, column.key)))] }, rowId || index));
                                            })) })] }) })] }) }), _jsx("ul", { className: mobileListClassName, "aria-label": `${tableLabel} row summaries`, children: data.length === 0 ? (_jsx("li", { className: "vms-ui-datatable-mobile-item vms-ui-datatable-mobile-item--empty", children: empty })) : (data.map((row, index) => {
                        const rowId = rowIdOf(row);
                        const isSelected = selected.has(rowId);
                        return (_jsxs("li", { className: cn("vms-ui-datatable-mobile-item", isSelected && "vms-ui-datatable-mobile-item--selected"), children: [selectable ? (_jsxs("label", { className: "vms-ui-datatable-mobile-select", children: [_jsx("input", { type: "checkbox", checked: isSelected, onChange: () => onToggleRowSelection(rowId) }), "Select row"] })) : null, mobileSummary ? (mobileSummary(row)) : (_jsx(GeneratedMobileSummary, { row: row, columns: visibleColumns }))] }, rowId || index));
                    })) }), viewMode === "cards" ? (_jsx("div", { role: "list", "aria-label": `${tableLabel} cards`, className: "vms-ui-datatable-cards", children: data.length === 0 ? (_jsx("div", { className: "vms-ui-datatable-card vms-ui-datatable-card--empty", children: empty })) : (data.map((row, index) => {
                        const rowId = rowIdOf(row);
                        const isSelected = selected.has(rowId);
                        return (_jsxs("article", { role: "listitem", className: cn("vms-ui-datatable-card", isSelected && "vms-ui-datatable-card--selected"), children: [selectable ? (_jsxs("label", { className: "vms-ui-datatable-mobile-select", children: [_jsx("input", { type: "checkbox", checked: isSelected, onChange: () => onToggleRowSelection(rowId) }), "Select row"] })) : null, renderCard ? (renderCard(row)) : mobileSummary ? (mobileSummary(row)) : (_jsx(GeneratedMobileSummary, { row: row, columns: visibleColumns }))] }, rowId || index));
                    })) })) : null] })) }));
}
//# sourceMappingURL=DataTableResults.js.map