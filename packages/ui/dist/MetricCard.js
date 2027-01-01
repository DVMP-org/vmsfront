import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { InfoHint } from "./Form";
import { cn, renderIcon } from "./utils";
export function MetricCard({ icon: Icon, label, value, hint, className, }) {
    return (_jsxs("div", { className: cn("vms-ui-metric-card", className), children: [Icon ? (_jsx("span", { className: "vms-ui-metric-card__icon", "aria-hidden": "true", children: renderIcon(Icon, "vms-ui-icon") })) : null, _jsxs("div", { className: "vms-ui-metric-card__content", children: [_jsxs("div", { className: "vms-ui-metric-card__label-row", children: [_jsx("span", { className: "vms-ui-metric-card__label", children: label }), hint ? (_jsx(InfoHint, { content: hint, label: `About ${label}` })) : null] }), _jsx("strong", { className: "vms-ui-metric-card__value", children: value })] })] }));
}
//# sourceMappingURL=MetricCard.js.map