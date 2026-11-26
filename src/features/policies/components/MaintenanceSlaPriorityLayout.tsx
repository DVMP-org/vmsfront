"use client";

import { Fragment, type ReactNode } from "react";
import { Clock3 } from "lucide-react";

import { cn } from "@/lib/utils";

import type { PolicyEntry } from "../api";
import { formatPolicyValue, type MaintenanceSlaPriority } from "../lib";

/** What one priority currently promises, in the operator's words. */
function promiseSummary(bucket: MaintenanceSlaPriority): {
    active: boolean;
    text: string;
} {
    const parts: string[] = [];
    if (bucket.response) {
        const minutes = Number(bucket.response.effective_value);
        if (minutes > 0) {
            parts.push(`Respond ${formatPolicyValue(bucket.response, minutes)}`);
        }
    }
    if (bucket.resolution) {
        const minutes = Number(bucket.resolution.effective_value);
        if (minutes > 0) {
            parts.push(`Resolve ${formatPolicyValue(bucket.resolution, minutes)}`);
        }
    }
    return parts.length === 0
        ? { active: false, text: "No promise" }
        : { active: true, text: parts.join(" · ") };
}

function targetHeading(policy: PolicyEntry): string {
    return policy.key.endsWith(".response_minutes")
        ? "Response target"
        : "Resolution target";
}

/**
 * The maintenance SLA group reads as one block per priority: the promise in
 * force, then the response and resolution targets that make it. The rows are
 * rendered by the caller so draft, reset and permission behavior stays in one
 * place for every policy group.
 */
export function MaintenanceSlaPriorityLayout({
    priorities,
    renderPolicy,
}: {
    priorities: MaintenanceSlaPriority[];
    renderPolicy: (policy: PolicyEntry, heading?: string) => ReactNode;
}) {
    return (
        <div className="divide-y divide-[var(--vms-line)]">
            {priorities.map((bucket) => {
                const promise = promiseSummary(bucket);
                const targets = [bucket.response, bucket.resolution].filter(
                    (policy): policy is PolicyEntry => policy !== null,
                );
                return (
                    <section
                        key={bucket.priority}
                        className="px-4 py-4 sm:px-5"
                        aria-label={`${bucket.label} priority targets`}
                    >
                        <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pb-3">
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--vms-ink)]">
                                <Clock3
                                    className="h-3.5 w-3.5 text-[var(--vms-ink-muted)]"
                                    aria-hidden="true"
                                />
                                {bucket.label} priority
                            </span>
                            <span
                                className={cn(
                                    "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em]",
                                    promise.active
                                        ? "border-[var(--vms-active-accent)] bg-[var(--vms-surface-subtle)] text-[var(--vms-ink)]"
                                        : "border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]",
                                )}
                            >
                                {promise.text}
                            </span>
                        </header>
                        <ul className="overflow-hidden rounded-[var(--vms-radius-control)] border border-[var(--vms-line)]">
                            {targets.map((policy) => (
                                <Fragment key={policy.key}>
                                    {renderPolicy(policy, targetHeading(policy))}
                                </Fragment>
                            ))}
                        </ul>
                    </section>
                );
            })}
        </div>
    );
}
