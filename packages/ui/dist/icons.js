import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * Inline SVG icons used only by the DataTable register. Kept in the package so
 * the table has no dependency on lucide-react or any other icon set.
 */
function makeIcon(displayName, children) {
    function Icon({ className }) {
        return (_jsx("svg", { className: className, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", focusable: "false", children: children }));
    }
    Icon.displayName = displayName;
    return Icon;
}
export const IconArrowDown = makeIcon("IconArrowDown", _jsxs(_Fragment, { children: [_jsx("path", { d: "M12 5v14" }), _jsx("path", { d: "m19 12-7 7-7-7" })] }));
export const IconArrowUp = makeIcon("IconArrowUp", _jsxs(_Fragment, { children: [_jsx("path", { d: "m5 12 7-7 7 7" }), _jsx("path", { d: "M12 19V5" })] }));
export const IconArrowUpDown = makeIcon("IconArrowUpDown", _jsxs(_Fragment, { children: [_jsx("path", { d: "m21 16-4 4-4-4" }), _jsx("path", { d: "M17 20V4" }), _jsx("path", { d: "m3 8 4-4 4 4" }), _jsx("path", { d: "M7 4v16" })] }));
export const IconCheckSquare = makeIcon("IconCheckSquare", _jsxs(_Fragment, { children: [_jsx("path", { d: "m9 11 3 3L22 4" }), _jsx("path", { d: "M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" })] }));
export const IconChevronLeft = makeIcon("IconChevronLeft", _jsx("path", { d: "m15 18-6-6 6-6" }));
export const IconChevronRight = makeIcon("IconChevronRight", _jsx("path", { d: "m9 18 6-6-6-6" }));
export const IconChevronsLeft = makeIcon("IconChevronsLeft", _jsxs(_Fragment, { children: [_jsx("path", { d: "m11 17-5-5 5-5" }), _jsx("path", { d: "m18 17-5-5 5-5" })] }));
export const IconChevronsRight = makeIcon("IconChevronsRight", _jsxs(_Fragment, { children: [_jsx("path", { d: "m6 17 5-5-5-5" }), _jsx("path", { d: "m13 17 5-5-5-5" })] }));
export const IconColumns3 = makeIcon("IconColumns3", _jsxs(_Fragment, { children: [_jsx("rect", { width: "18", height: "18", x: "3", y: "3", rx: "2" }), _jsx("path", { d: "M9 3v18" }), _jsx("path", { d: "M15 3v18" })] }));
export const IconFilterX = makeIcon("IconFilterX", _jsxs(_Fragment, { children: [_jsx("path", { d: "M13.013 3H2l8 9.46V19l4 2v-8.54l.9-1.055" }), _jsx("path", { d: "m22 3-5 5" }), _jsx("path", { d: "m17 3 5 5" })] }));
export const IconInbox = makeIcon("IconInbox", _jsxs(_Fragment, { children: [_jsx("polyline", { points: "22 12 16 12 14 15 10 15 8 12 2 12" }), _jsx("path", { d: "M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" })] }));
export const IconLayoutGrid = makeIcon("IconLayoutGrid", _jsxs(_Fragment, { children: [_jsx("rect", { width: "7", height: "7", x: "3", y: "3", rx: "1" }), _jsx("rect", { width: "7", height: "7", x: "14", y: "3", rx: "1" }), _jsx("rect", { width: "7", height: "7", x: "14", y: "14", rx: "1" }), _jsx("rect", { width: "7", height: "7", x: "3", y: "14", rx: "1" })] }));
export const IconList = makeIcon("IconList", _jsxs(_Fragment, { children: [_jsx("path", { d: "M3 12h.01" }), _jsx("path", { d: "M3 18h.01" }), _jsx("path", { d: "M3 6h.01" }), _jsx("path", { d: "M8 12h13" }), _jsx("path", { d: "M8 18h13" }), _jsx("path", { d: "M8 6h13" })] }));
export const IconRows3 = makeIcon("IconRows3", _jsxs(_Fragment, { children: [_jsx("rect", { width: "18", height: "18", x: "3", y: "3", rx: "2" }), _jsx("path", { d: "M21 9H3" }), _jsx("path", { d: "M21 15H3" })] }));
export const IconSearch = makeIcon("IconSearch", _jsxs(_Fragment, { children: [_jsx("circle", { cx: "11", cy: "11", r: "8" }), _jsx("path", { d: "m21 21-4.3-4.3" })] }));
export const IconSearchX = makeIcon("IconSearchX", _jsxs(_Fragment, { children: [_jsx("path", { d: "m13.5 8.5-5 5" }), _jsx("path", { d: "m8.5 8.5 5 5" }), _jsx("circle", { cx: "11", cy: "11", r: "8" }), _jsx("path", { d: "m21 21-4.3-4.3" })] }));
export const IconSlidersHorizontal = makeIcon("IconSlidersHorizontal", _jsxs(_Fragment, { children: [_jsx("line", { x1: "21", x2: "14", y1: "4", y2: "4" }), _jsx("line", { x1: "10", x2: "3", y1: "4", y2: "4" }), _jsx("line", { x1: "21", x2: "12", y1: "12", y2: "12" }), _jsx("line", { x1: "8", x2: "3", y1: "12", y2: "12" }), _jsx("line", { x1: "21", x2: "16", y1: "20", y2: "20" }), _jsx("line", { x1: "12", x2: "3", y1: "20", y2: "20" }), _jsx("line", { x1: "14", x2: "14", y1: "2", y2: "6" }), _jsx("line", { x1: "8", x2: "8", y1: "10", y2: "14" }), _jsx("line", { x1: "16", x2: "16", y1: "18", y2: "22" })] }));
export const IconSquare = makeIcon("IconSquare", _jsx("rect", { width: "18", height: "18", x: "3", y: "3", rx: "2" }));
export const IconX = makeIcon("IconX", _jsxs(_Fragment, { children: [_jsx("path", { d: "M18 6 6 18" }), _jsx("path", { d: "m6 6 12 12" })] }));
//# sourceMappingURL=icons.js.map