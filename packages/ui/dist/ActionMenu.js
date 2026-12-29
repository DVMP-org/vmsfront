"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { buttonClassName, } from "./Button";
import { cn, IconCheckCircle, IconChevronDown, renderIcon, } from "./utils";
export function ActionMenu({ label, trigger, items, align = "end", variant = "secondary", size = "sm", header, disabled = false, className, }) {
    const [open, setOpen] = React.useState(false);
    const rootRef = React.useRef(null);
    const triggerRef = React.useRef(null);
    const itemRefs = React.useRef([]);
    const itemsRef = React.useRef(items);
    itemsRef.current = items;
    React.useEffect(() => {
        if (!open)
            return;
        const dismiss = (event) => {
            if (rootRef.current && !rootRef.current.contains(event.target)) {
                setOpen(false);
            }
        };
        const onKeyDown = (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                setOpen(false);
                triggerRef.current?.focus();
            }
        };
        document.addEventListener("pointerdown", dismiss);
        document.addEventListener("keydown", onKeyDown);
        const firstEnabled = itemsRef.current.findIndex((item) => !item.disabled);
        if (firstEnabled >= 0)
            itemRefs.current[firstEnabled]?.focus();
        return () => {
            document.removeEventListener("pointerdown", dismiss);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [open]);
    const enabledIndexes = items
        .map((item, index) => (item.disabled ? -1 : index))
        .filter((index) => index >= 0);
    const moveFocus = (current, delta) => {
        if (!enabledIndexes.length)
            return;
        const position = enabledIndexes.indexOf(current);
        const next = position === -1
            ? 0
            : (position + delta + enabledIndexes.length) % enabledIndexes.length;
        itemRefs.current[enabledIndexes[next]]?.focus();
    };
    return (_jsxs("div", { className: cn("vms-ui-menu", className), ref: rootRef, children: [_jsxs("button", { ref: triggerRef, type: "button", className: buttonClassName({ variant, size, className: "vms-ui-menu__trigger" }), "aria-haspopup": "menu", "aria-expanded": open, "aria-label": label, disabled: disabled, onClick: () => setOpen((value) => !value), children: [trigger, _jsx(IconChevronDown, { className: "vms-ui-icon-sm vms-ui-menu__chevron", "aria-hidden": "true" })] }), open ? (_jsxs("div", { className: cn("vms-ui-menu__panel", `vms-ui-menu__panel--${align}`), role: "menu", "aria-label": label, children: [header ? _jsx("div", { className: "vms-ui-menu__header", children: header }) : null, items.map((item, index) => (_jsxs("button", { ref: (node) => {
                            itemRefs.current[index] = node;
                        }, type: "button", role: "menuitem", disabled: item.disabled, className: "vms-ui-menu__item", "data-tone": item.tone ?? "default", "data-selected": item.selected ? "true" : undefined, "aria-current": item.selected ? "true" : undefined, onClick: () => {
                            setOpen(false);
                            item.onSelect();
                        }, onKeyDown: (event) => {
                            if (event.key === "ArrowDown") {
                                event.preventDefault();
                                moveFocus(index, 1);
                            }
                            else if (event.key === "ArrowUp") {
                                event.preventDefault();
                                moveFocus(index, -1);
                            }
                            else if (event.key === "Home") {
                                event.preventDefault();
                                if (enabledIndexes.length) {
                                    itemRefs.current[enabledIndexes[0]]?.focus();
                                }
                            }
                            else if (event.key === "End") {
                                event.preventDefault();
                                if (enabledIndexes.length) {
                                    itemRefs.current[enabledIndexes[enabledIndexes.length - 1]]?.focus();
                                }
                            }
                            else if (event.key === "Tab") {
                                setOpen(false);
                            }
                        }, children: [_jsx("span", { className: "vms-ui-menu__item-icon", "aria-hidden": "true", children: item.selected ? (_jsx(IconCheckCircle, { className: "vms-ui-icon-sm" })) : (renderIcon(item.icon, "vms-ui-icon-sm")) }), _jsxs("span", { className: "vms-ui-menu__item-copy", children: [_jsx("span", { className: "vms-ui-menu__item-label", children: item.label }), item.description ? (_jsx("span", { className: "vms-ui-menu__item-description", children: item.description })) : null] })] }, item.id)))] })) : null] }));
}
//# sourceMappingURL=ActionMenu.js.map