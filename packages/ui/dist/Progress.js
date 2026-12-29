"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { cn, IconAlertTriangle, IconCheckCircle, } from "./utils";
export function Progress({ value, max = 100, label, valueLabel, tone = "ink", size = "md", "aria-label": ariaLabel, className, }) {
    const safeMax = max > 0 ? max : 100;
    const clamped = Math.min(Math.max(value, 0), safeMax);
    const percent = Math.round((clamped / safeMax) * 100);
    return (_jsxs("div", { className: cn("vms-ui-progress", `vms-ui-progress--${size}`, className), children: [label || valueLabel ? (_jsxs("div", { className: "vms-ui-progress__meta", children: [label ? (_jsx("span", { className: "vms-ui-progress__label", children: label })) : null, valueLabel ? (_jsx("span", { className: "vms-ui-progress__value", children: valueLabel })) : null] })) : null, _jsx("div", { role: "progressbar", "aria-label": ariaLabel ?? (typeof label === "string" ? label : undefined), "aria-valuemin": 0, "aria-valuemax": safeMax, "aria-valuenow": clamped, className: "vms-ui-progress__track", children: _jsx("span", { className: cn("vms-ui-progress__fill", `vms-ui-progress__fill--${tone}`), style: { width: `${percent}%` } }) })] }));
}
export function ProgressRing({ value, max = 100, size = 68, stroke = 7, tone = "ink", label, "aria-label": ariaLabel, className, }) {
    const safeMax = max > 0 ? max : 100;
    const clamped = Math.min(Math.max(value, 0), safeMax);
    const percent = Math.round((clamped / safeMax) * 100);
    const radius = Math.max(0, (size - stroke) / 2);
    const circumference = 2 * Math.PI * radius;
    const dash = (percent / 100) * circumference;
    const center = size / 2;
    return (_jsxs("div", { role: "progressbar", "aria-label": ariaLabel, "aria-valuemin": 0, "aria-valuemax": safeMax, "aria-valuenow": clamped, className: cn("vms-ui-progress-ring", `vms-ui-progress-ring--${tone}`, className), style: { width: size, height: size }, children: [_jsxs("svg", { viewBox: `0 0 ${size} ${size}`, "aria-hidden": "true", focusable: "false", children: [_jsx("circle", { className: "vms-ui-progress-ring__track", cx: center, cy: center, r: radius, fill: "none", strokeWidth: stroke }), _jsx("circle", { className: "vms-ui-progress-ring__fill", cx: center, cy: center, r: radius, fill: "none", strokeWidth: stroke, strokeLinecap: "round", strokeDasharray: `${dash} ${Math.max(0, circumference - dash)}`, transform: `rotate(-90 ${center} ${center})` })] }), _jsx("span", { className: "vms-ui-progress-ring__label", children: label ?? `${percent}%` })] }));
}
const stepStateLabels = {
    complete: "Completed",
    current: "Current step",
    upcoming: "Upcoming",
    blocked: "Blocked",
};
export function ProgressSteps({ steps, currentId, ariaLabel = "Progress", className, }) {
    const currentIndex = steps.findIndex((step) => step.id === currentId);
    return (_jsx("ol", { className: cn("vms-ui-steps", className), "aria-label": ariaLabel, children: steps.map((step, index) => {
            const state = step.state ??
                (currentIndex === -1
                    ? "upcoming"
                    : index < currentIndex
                        ? "complete"
                        : index === currentIndex
                            ? "current"
                            : "upcoming");
            return (_jsxs("li", { className: "vms-ui-steps__step", "data-state": state, "aria-current": state === "current" ? "step" : undefined, children: [_jsx("span", { className: "vms-ui-steps__marker", "aria-hidden": "true", children: state === "complete" ? (_jsx(IconCheckCircle, { className: "vms-ui-icon-sm" })) : state === "blocked" ? (_jsx(IconAlertTriangle, { className: "vms-ui-icon-sm" })) : null }), _jsxs("span", { className: "vms-ui-steps__copy", children: [_jsxs("span", { className: "vms-ui-steps__label", children: [step.label, _jsxs("span", { className: "vms-ui-sr-only", children: [" — ", stepStateLabels[state]] })] }), step.description ? (_jsx("span", { className: "vms-ui-steps__description", children: step.description })) : null] })] }, step.id));
        }) }));
}
//# sourceMappingURL=Progress.js.map