"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Button } from "./Button";
import { Drawer } from "./Overlay";
export function DataTableMobileFilters({ isOpen, onClose, tableLabel, availableFilters, activeFilterCount, hasActiveFilters, displayTotal, renderFilterControl, onClearAll, }) {
    return (_jsxs(Drawer, { isOpen: isOpen, onClose: onClose, title: `${tableLabel} filters`, description: "Filter the records shown in this register. Changes apply immediately.", footer: _jsxs("div", { className: "vms-ui-datatable-mobile-filters__footer", children: [_jsxs("p", { "aria-live": "polite", children: [displayTotal, " result", displayTotal === 1 ? "" : "s", " \u00B7 changes apply immediately"] }), _jsxs("div", { className: "vms-ui-datatable-mobile-filters__actions", children: [_jsx(Button, { type: "button", variant: "ghost", onClick: onClearAll, disabled: !hasActiveFilters, children: "Clear all" }), _jsx(Button, { type: "button", onClick: onClose, children: "Show results" })] })] }), children: [_jsx("p", { className: "vms-ui-datatable-mobile-filters__status", children: activeFilterCount
                    ? `${activeFilterCount} filter${activeFilterCount === 1 ? "" : "s"} applied`
                    : "No filters applied" }), _jsx("div", { className: "vms-ui-datatable-mobile-filters__grid", children: availableFilters.map((filter) => (_jsx("div", { children: renderFilterControl(filter) }, filter.field))) })] }));
}
//# sourceMappingURL=DataTableMobileFilters.js.map