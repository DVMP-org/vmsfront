import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function cn(...values) {
  return values.filter(Boolean).join(" ");
}
export function ControlSpinner({ className }) {
  return _jsx("svg", {
    className: cn("vms-ui-spinner", className),
    width: "16",
    height: "16",
    viewBox: "0 0 20 20",
    fill: "none",
    "aria-hidden": "true",
    focusable: "false",
    children: _jsx("path", {
      d: "M10 2.25a7.75 7.75 0 1 0 7.75 7.75",
      stroke: "currentColor",
      strokeWidth: "2.25",
      strokeLinecap: "round",
    }),
  });
}
export function renderIcon(Icon, className) {
  if (!Icon) return null;
  return _jsx(Icon, { className: className, "aria-hidden": "true" });
}
export const IconClose = ({ className }) =>
  _jsx("svg", {
    className: className,
    viewBox: "0 0 20 20",
    fill: "none",
    "aria-hidden": "true",
    children: _jsx("path", {
      d: "M5 5l10 10M15 5L5 15",
      stroke: "currentColor",
      strokeWidth: "1.75",
      strokeLinecap: "round",
    }),
  });
export const IconChevronDown = ({ className }) =>
  _jsx("svg", {
    className: className,
    viewBox: "0 0 20 20",
    fill: "none",
    "aria-hidden": "true",
    children: _jsx("path", {
      d: "M5 7.5l5 5 5-5",
      stroke: "currentColor",
      strokeWidth: "1.75",
      strokeLinecap: "round",
      strokeLinejoin: "round",
    }),
  });
export const IconAlertCircle = ({ className }) =>
  _jsxs("svg", {
    className: className,
    viewBox: "0 0 20 20",
    fill: "none",
    "aria-hidden": "true",
    children: [
      _jsx("circle", {
        cx: "10",
        cy: "10",
        r: "7.25",
        stroke: "currentColor",
        strokeWidth: "1.6",
      }),
      _jsx("path", {
        d: "M10 6.5v4.25M10 13.5h.01",
        stroke: "currentColor",
        strokeWidth: "1.75",
        strokeLinecap: "round",
      }),
    ],
  });
export const IconAlertTriangle = ({ className }) =>
  _jsxs("svg", {
    className: className,
    viewBox: "0 0 20 20",
    fill: "none",
    "aria-hidden": "true",
    children: [
      _jsx("path", {
        d: "M10 3.25l7 12.25H3L10 3.25z",
        stroke: "currentColor",
        strokeWidth: "1.6",
        strokeLinejoin: "round",
      }),
      _jsx("path", {
        d: "M10 7.75v3.5M10 13.75h.01",
        stroke: "currentColor",
        strokeWidth: "1.75",
        strokeLinecap: "round",
      }),
    ],
  });
export const IconCheckCircle = ({ className }) =>
  _jsxs("svg", {
    className: className,
    viewBox: "0 0 20 20",
    fill: "none",
    "aria-hidden": "true",
    children: [
      _jsx("circle", {
        cx: "10",
        cy: "10",
        r: "7.25",
        stroke: "currentColor",
        strokeWidth: "1.6",
      }),
      _jsx("path", {
        d: "M6.75 10.25l2.15 2.15 4.35-4.4",
        stroke: "currentColor",
        strokeWidth: "1.75",
        strokeLinecap: "round",
        strokeLinejoin: "round",
      }),
    ],
  });
export const IconInfo = ({ className }) =>
  _jsxs("svg", {
    className: className,
    viewBox: "0 0 20 20",
    fill: "none",
    "aria-hidden": "true",
    children: [
      _jsx("circle", {
        cx: "10",
        cy: "10",
        r: "7.25",
        stroke: "currentColor",
        strokeWidth: "1.6",
      }),
      _jsx("path", {
        d: "M10 9v4.5M10 6.5h.01",
        stroke: "currentColor",
        strokeWidth: "1.75",
        strokeLinecap: "round",
      }),
    ],
  });
export const IconUserRound = ({ className }) =>
  _jsxs("svg", {
    className: className,
    viewBox: "0 0 20 20",
    fill: "none",
    "aria-hidden": "true",
    children: [
      _jsx("circle", {
        cx: "10",
        cy: "7.25",
        r: "3",
        stroke: "currentColor",
        strokeWidth: "1.6",
      }),
      _jsx("path", {
        d: "M4.5 16.25c.65-3 2.7-4.5 5.5-4.5s4.85 1.5 5.5 4.5",
        stroke: "currentColor",
        strokeWidth: "1.6",
        strokeLinecap: "round",
      }),
    ],
  });
export function errorMessage(reason, fallback = "Something went wrong.") {
  if (typeof reason === "string" && reason.trim()) return reason;
  if (reason && typeof reason === "object") {
    const record = reason;
    if (typeof record.message === "string" && record.message.trim())
      return record.message;
    if (typeof record.detail === "string" && record.detail.trim())
      return record.detail;
    const response = record.response;
    const data = response?.data;
    if (typeof data?.detail === "string" && data.detail.trim())
      return data.detail;
    if (typeof data?.message === "string" && data.message.trim())
      return data.message;
  }
  return fallback;
}
//# sourceMappingURL=utils.js.map
