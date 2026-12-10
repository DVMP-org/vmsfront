import { cn } from "@/lib/utils";

/**
 * Semantic tone surface shared by metrics, attention rows and status chips.
 *
 * A tone never becomes a page-wide fill: it tints one icon tile, one rail and
 * one pill so a screen keeps a single ink-on-white identity while still
 * carrying meaning. Colour is never the only signal — every use pairs the tone
 * with an icon, a label or a count.
 */
export type ToneName =
    | "neutral"
    | "info"
    | "success"
    | "warning"
    | "danger";

export interface ToneStyles {
    /** Subtle surface for an icon tile. */
    tile: string;
    /** Icon colour that belongs on `tile`. */
    icon: string;
    /** Solid fill for a rail, bar segment or sparkline stroke. */
    rail: string;
    /** Subtle pill for a count or status label. */
    pill: string;
    /** Readable text colour for the pill. */
    pillText: string;
    /** Stroke/dot colour usable inside an inline SVG. */
    stroke: string;
}

export const toneStyles: Record<ToneName, ToneStyles> = {
    neutral: {
        tile: "bg-[var(--vms-surface-subtle)]",
        icon: "text-[var(--vms-ink-muted)]",
        rail: "bg-[var(--vms-data-primary)]",
        pill: "bg-[var(--vms-surface-subtle)]",
        pillText: "text-[var(--vms-ink-muted)]",
        stroke: "var(--vms-data-primary)",
    },
    info: {
        tile: "bg-[var(--vms-info-subtle)]",
        icon: "text-[var(--vms-info)]",
        rail: "bg-[var(--vms-info)]",
        pill: "bg-[var(--vms-info-subtle)]",
        pillText: "text-[var(--vms-info)]",
        stroke: "var(--vms-info)",
    },
    success: {
        tile: "bg-[var(--vms-success-subtle)]",
        icon: "text-[var(--vms-success)]",
        rail: "bg-[var(--vms-success)]",
        pill: "bg-[var(--vms-success-subtle)]",
        pillText: "text-[var(--vms-success)]",
        stroke: "var(--vms-success)",
    },
    warning: {
        tile: "bg-[var(--vms-warning-subtle)]",
        icon: "text-[var(--vms-warning)]",
        rail: "bg-[var(--vms-warning)]",
        pill: "bg-[var(--vms-warning-subtle)]",
        pillText: "text-[var(--vms-warning)]",
        stroke: "var(--vms-warning)",
    },
    danger: {
        tile: "bg-[var(--vms-danger-subtle)]",
        icon: "text-[var(--vms-danger)]",
        rail: "bg-[var(--vms-danger)]",
        pill: "bg-[var(--vms-danger-subtle)]",
        pillText: "text-[var(--vms-danger)]",
        stroke: "var(--vms-danger)",
    },
};

/** Tone for an icon tile. */
export function toneTile(tone: ToneName = "neutral") {
    return cn(
        "grid shrink-0 place-items-center",
        toneStyles[tone].tile,
        toneStyles[tone].icon,
    );
}

/** Tone for a small count/status pill. */
export function tonePill(tone: ToneName = "neutral") {
    return cn(
        "inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
        toneStyles[tone].pill,
        toneStyles[tone].pillText,
    );
}
