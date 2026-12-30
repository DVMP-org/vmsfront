import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { cn, renderIcon } from "./utils";
export function MetricCard({ icon: Icon, label, value, hint, className, }) {
    return (_jsxs("div", { className: cn("vms-ui-metric-card", className), children: [Icon ? (_jsx("span", { className: "vms-ui-metric-card__icon", "aria-hidden": "true", children: renderIcon(Icon, "vms-ui-icon") })) : null, _jsxs("div", { className: "vms-ui-metric-card__content", children: [_jsx("span", { className: "vms-ui-metric-card__label", children: label }), _jsx("strong", { className: "vms-ui-metric-card__value", children: value }), hint ? _jsx("span", { className: "vms-ui-metric-card__hint", children: hint }) : null] })] }));
}
//# sourceMappingURL=MetricCard.js.map