"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Avatar, } from "./Display";
import { InfoHint } from "./Form";
import { cn, renderIcon } from "./utils";
export function DefinitionList({ children, columns = 1, className, }) {
    return (_jsx("dl", { className: cn("vms-ui-definition-list", columns === 2 && "vms-ui-definition-list--two", className), children: children }));
}
export function DefinitionItem({ label, children, icon, tooltip, className, }) {
    const hintLabel = typeof label === "string" ? `About ${label}` : undefined;
    return (_jsxs("div", { className: cn("vms-ui-definition", className), children: [_jsxs("dt", { className: "vms-ui-definition__label", children: [icon ? (_jsx("span", { className: "vms-ui-definition__icon", "aria-hidden": "true", children: renderIcon(icon, "vms-ui-icon-sm") })) : null, label, tooltip ? _jsx(InfoHint, { content: tooltip, label: hintLabel }) : null] }), _jsx("dd", { className: "vms-ui-definition__value", children: children })] }));
}
export function Timeline({ children, ariaLabel, className, }) {
    return (_jsx("ol", { className: cn("vms-ui-timeline", className), "aria-label": ariaLabel, children: children }));
}
export function TimelineItem({ title, meta, tone = "neutral", icon, children, className, }) {
    return (_jsxs("li", { className: cn("vms-ui-timeline__item", className), "data-tone": tone, children: [_jsx("span", { className: "vms-ui-timeline__marker", "aria-hidden": "true", children: icon ? renderIcon(icon, "vms-ui-icon-sm") : null }), _jsxs("div", { className: "vms-ui-timeline__content", children: [_jsx("div", { className: "vms-ui-timeline__title", children: title }), meta ? _jsx("div", { className: "vms-ui-timeline__meta", children: meta }) : null, children ? (_jsx("div", { className: "vms-ui-timeline__body", children: children })) : null] })] }));
}
export function AvatarGroup({ people, max = 4, size = "sm", label, className, }) {
    if (!people.length)
        return null;
    const visible = people.slice(0, Math.max(0, max));
    const extra = people.length - visible.length;
    const names = visible.map((person) => person.name).join(", ");
    const groupLabel = label ??
        `${names}${extra > 0 ? ` and ${extra} more` : ""}`;
    return (_jsxs("span", { role: "group", "aria-label": groupLabel, className: cn("vms-ui-avatar-group", className), children: [visible.map((person, index) => (_jsx(Avatar, { name: person.name, src: person.src, size: size, tone: person.tone, decorative: true }, `${person.name}-${index}`))), extra > 0 ? (_jsxs("span", { className: "vms-ui-avatar-group__overflow", "data-size": size, "aria-hidden": "true", children: ["+", extra] })) : null] }));
}
//# sourceMappingURL=DataDisplay.js.map