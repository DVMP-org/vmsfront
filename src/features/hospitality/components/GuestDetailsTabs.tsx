"use client";

import { useRef, type KeyboardEvent } from "react";

export interface GuestDetailsTabItem<T extends string> {
    id: T;
    label: string;
}

/** Compact accessible tablist for the guest profile sections. */
export function GuestDetailsTabs<T extends string>({
    items,
    value,
    onChange,
    label,
    panelId,
}: {
    items: ReadonlyArray<GuestDetailsTabItem<T>>;
    value: T;
    onChange: (value: T) => void;
    label: string;
    panelId: string;
}) {
    const refs = useRef<Array<HTMLButtonElement | null>>([]);

    const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
        const last = items.length - 1;
        let next: number | null = null;
        if (event.key === "ArrowRight") next = index === last ? 0 : index + 1;
        else if (event.key === "ArrowLeft") next = index === 0 ? last : index - 1;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = last;
        if (next === null) return;
        event.preventDefault();
        onChange(items[next].id);
        refs.current[next]?.focus();
    };

    return (
        <div role="tablist" aria-label={label} className="flex overflow-x-auto border-b border-[var(--vms-line)] px-3 pt-2">
            {items.map((item, index) => {
                const selected = value === item.id;
                return (
                    <button
                        key={item.id}
                        ref={(element) => { refs.current[index] = element; }}
                        type="button"
                        role="tab"
                        id={`${panelId}-tab-${item.id}`}
                        aria-controls={panelId}
                        aria-selected={selected}
                        tabIndex={selected ? 0 : -1}
                        onClick={() => onChange(item.id)}
                        onKeyDown={(event) => onKeyDown(event, index)}
                        className={`min-h-11 shrink-0 border-b-2 px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)] ${selected ? "border-[var(--vms-ink)] text-[var(--vms-ink)]" : "border-transparent text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]"}`}
                    >
                        {item.label}
                    </button>
                );
            })}
        </div>
    );
}
