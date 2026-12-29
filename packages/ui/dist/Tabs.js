"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { cn, renderIcon } from "./utils";
export function Tabs({ items, value, onChange, ariaLabel, idBase, className, }) {
    const generatedId = React.useId();
    const base = idBase ?? `vms-tabs-${generatedId.replace(/:/g, "")}`;
    const refs = React.useRef([]);
    const moveTo = (index) => {
        const nextIndex = (index + items.length) % items.length;
        const next = items[nextIndex];
        if (!next)
            return;
        onChange(next.id);
        refs.current[nextIndex]?.focus();
    };
    const onKeyDown = (event, index) => {
        if (event.key === "ArrowRight") {
            event.preventDefault();
            moveTo(index + 1);
        }
        else if (event.key === "ArrowLeft") {
            event.preventDefault();
            moveTo(index - 1);
        }
        else if (event.key === "Home") {
            event.preventDefault();
            moveTo(0);
        }
        else if (event.key === "End") {
            event.preventDefault();
            moveTo(items.length - 1);
        }
    };
    return (_jsx("div", { role: "tablist", "aria-label": ariaLabel, className: cn("vms-ui-tabs", className), children: items.map((item, index) => {
            const selected = item.id === value;
            return (_jsxs("button", { ref: (node) => {
                    refs.current[index] = node;
                }, id: `${base}-tab-${item.id}`, type: "button", role: "tab", "aria-selected": selected, "aria-controls": `${base}-panel-${item.id}`, tabIndex: selected ? 0 : -1, className: "vms-ui-tabs__tab", onClick: () => onChange(item.id), onKeyDown: (event) => onKeyDown(event, index), children: [item.icon ? (_jsx("span", { className: "vms-ui-tabs__icon", children: renderIcon(item.icon) })) : null, _jsx("span", { className: "vms-ui-tabs__label", children: item.label }), typeof item.count === "number" ? (_jsx("span", { className: "vms-ui-tabs__count", children: item.count })) : null] }, item.id));
        }) }));
}
//# sourceMappingURL=Tabs.js.map