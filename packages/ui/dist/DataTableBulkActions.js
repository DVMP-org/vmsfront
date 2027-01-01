"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Button } from "./Button";
import { cn } from "./utils";
import { IconCheckSquare, IconX } from "./icons";
export function DataTableBulkActions({ selectedCount, actions, onAction, onClear, }) {
    if (selectedCount === 0 || actions.length === 0)
        return null;
    return (_jsxs("section", { "aria-label": "Selected row actions", className: "vms-ui-datatable-bulk", children: [_jsxs("div", { className: "vms-ui-datatable-bulk__count", children: [_jsx(IconCheckSquare, { className: "vms-ui-icon" }), _jsxs("span", { "aria-live": "polite", children: [selectedCount, " ", selectedCount === 1 ? "item" : "items", " selected"] })] }), _jsxs("div", { className: "vms-ui-datatable-bulk__actions", children: [actions.map((action, index) => (_jsxs(Button, { variant: action.variant || "outline", size: "sm", onClick: () => onAction(action), "aria-label": action.label, className: cn("vms-ui-datatable-bulk__action", action.variant === "destructive" &&
                            "vms-ui-datatable-bulk__action--destructive"), children: [action.icon ? (_jsx(action.icon, { className: "vms-ui-datatable-bulk__action-icon" })) : null, _jsx("span", { children: action.label })] }, `${action.label}-${index}`))), _jsxs(Button, { variant: "ghost", size: "sm", onClick: onClear, className: "vms-ui-datatable-bulk__clear", children: [_jsx(IconX, { className: "vms-ui-icon" }), _jsx("span", { children: "Clear" })] })] })] }));
}
//# sourceMappingURL=DataTableBulkActions.js.map