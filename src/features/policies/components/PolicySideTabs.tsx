"use client";

import { useRef } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export interface PolicySideTab {
    id: string;
    label: string;
    icon: LucideIcon;
}

/**
 * Vertical policy section navigation.
 *
 * The active section is owned by the URL query, so this component only renders
 * the tabs and reports the requested id. It stays horizontal on small screens
 * and becomes a left rail from `lg` upwards.
 */
export function PolicySideTabs({
    label,
    tabs,
    activeId,
    onSelect,
    panelId = "policy-tab-panel",
}: {
    label: string;
    tabs: PolicySideTab[];
    activeId: string;
    onSelect: (id: string) => void;
    panelId?: string;
}) {
    const refs = useRef<Array<HTMLButtonElement | null>>([]);

    const move = (nextIndex: number) => {
        const target = (nextIndex + tabs.length) % tabs.length;
        refs.current[target]?.focus();
        onSelect(tabs[target].id);
    };

    return (
        <nav aria-label={label} className="w-full shrink-0 lg:w-56">
            <div
                role="tablist"
                aria-label={label}
                aria-orientation="vertical"
                className="grid grid-cols-2 gap-1 lg:block lg:space-y-1"
            >
                {tabs.map((tab, index) => {
                    const Icon = tab.icon;
                    const active = tab.id === activeId;
                    return (
                        <button
                            key={tab.id}
                            ref={(element) => {
                                refs.current[index] = element;
                            }}
                            type="button"
                            role="tab"
                            id={`policy-tab-${tab.id}`}
                            aria-selected={active}
                            aria-controls={panelId}
                            tabIndex={active ? 0 : -1}
                            onClick={() => onSelect(tab.id)}
                            onKeyDown={(event) => {
                                if (event.key === "ArrowDown" || event.key === "ArrowRight") {
                                    event.preventDefault();
                                    move(index + 1);
                                } else if (
                                    event.key === "ArrowUp" ||
                                    event.key === "ArrowLeft"
                                ) {
                                    event.preventDefault();
                                    move(index - 1);
                                } else if (event.key === "Home") {
                                    event.preventDefault();
                                    move(0);
                                } else if (event.key === "End") {
                                    event.preventDefault();
                                    move(tabs.length - 1);
                                }
                            }}
                            className={cn(
                                "flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--vms-radius-control)] px-2 py-2 text-sm font-semibold transition-colors lg:justify-start lg:gap-3 lg:px-3",
                                active
                                    ? "bg-[var(--vms-surface-subtle)] text-[var(--vms-ink)] lg:border-l-2 lg:border-[var(--vms-active-accent)]"
                                    : "text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)]",
                            )}
                        >
                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="min-w-0 truncate">{tab.label}</span>
                        </button>
                    );
                })}
            </div>
        </nav>
    );
}
