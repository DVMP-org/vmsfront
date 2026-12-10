"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import {
    BookOpen,
    CalendarClock,
    CreditCard,
    FileSignature,
    History,
    Layers,
    ReceiptText,
    ShieldCheck,
    Timer,
    Wrench,
    type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { useSiteAccess } from "@/features/context/use-site-access";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { formatDateTime } from "@/lib/datetime";

import type { PolicyEntry, PolicyValue } from "../api";
import {
    MAINTENANCE_SLA_GROUP_KEY,
    maintenanceSlaPriorities,
    policyDraftChanges,
    policySourceLabel,
    policyValuesEqual,
} from "../lib";
import {
    useResetSitePolicy,
    useSetSitePolicy,
    useSitePolicies,
    useSitePolicyHistory,
} from "../queries";
import { MaintenanceSlaPriorityLayout } from "./MaintenanceSlaPriorityLayout";
import { PolicySideTabs } from "./PolicySideTabs";
import { SitePolicyRow } from "./SitePolicyRow";

/** One icon per policy group so the sidebar reads like a section list. */
const GROUP_ICONS: Record<string, LucideIcon> = {
    access_operations: ShieldCheck,
    domain_operations: Layers,
    maintenance: Wrench,
    maintenance_sla: Timer,
    payment_methods: CreditCard,
    charge_cadence: CalendarClock,
    charge_settlement: ReceiptText,
    lease_activation: FileSignature,
};

function groupIcon(key: string): LucideIcon {
    return GROUP_ICONS[key] ?? ShieldCheck;
}

export function SitePoliciesPanel({
    siteId,
    canEdit,
}: {
    siteId: string;
    canEdit: boolean;
}) {
    const { siteTimezone } = useSiteAccess();
    const catalog = useSitePolicies(siteId);
    const setPolicy = useSetSitePolicy(siteId);
    const resetPolicy = useResetSitePolicy(siteId);
    const [drafts, setDrafts] = useState<Record<string, PolicyValue>>({});
    const [resetting, setResetting] = useState<string | null>(null);
    const { searchParams, syncToUrl } = useUrlQuerySync({
        config: { policy: { defaultValue: "" } },
    });

    const policies = useMemo(
        () => catalog.data?.policies ?? [],
        [catalog.data?.policies],
    );
    const groups = useMemo(
        () => catalog.data?.groups ?? [],
        [catalog.data?.groups],
    );
    const tabs = useMemo(
        () => [
            ...groups.map((group) => ({
                id: group.key,
                label: group.label,
                icon: groupIcon(group.key),
            })),
            { id: "history", label: "Recent changes", icon: History },
        ],
        [groups],
    );
    const requestedTab = searchParams.get("policy");
    const activeTab = tabs.some((tab) => tab.id === requestedTab)
        ? (requestedTab as string)
        : tabs[0]?.id ?? "";
    const activeGroup =
        groups.find((group) => group.key === activeTab) ?? null;
    const activeSlaPriorities =
        activeGroup?.key === MAINTENANCE_SLA_GROUP_KEY
            ? maintenanceSlaPriorities(activeGroup.policies)
            : null;
    const ActiveGroupIcon = activeGroup
        ? groupIcon(activeGroup.key)
        : ShieldCheck;
    const history = useSitePolicyHistory(siteId, activeTab === "history");

    useEffect(() => {
        const next: Record<string, PolicyValue> = {};
        for (const policy of policies) {
            next[policy.key] = policy.effective_value;
        }
        setDrafts(next);
    }, [policies]);

    const changes = policyDraftChanges(policies, drafts);
    const isSaving = setPolicy.isPending;

    const save = async () => {
        for (const change of changes) {
            await setPolicy.mutateAsync({
                key: change.policy.key,
                value: change.value,
            });
        }
        setDrafts((current) => ({ ...current }));
    };

    const reset = async (key: string) => {
        setResetting(key);
        try {
            await resetPolicy.mutateAsync(key);
        } finally {
            setResetting(null);
        }
    };

    const renderPolicy = (policy: PolicyEntry, heading?: string) => (
        <SitePolicyRow
            policy={policy}
            heading={heading}
            value={drafts[policy.key] ?? policy.effective_value}
            isDirty={
                policy.key in drafts &&
                !policyValuesEqual(drafts[policy.key], policy.effective_value)
            }
            isResetting={resetting === policy.key}
            disabled={!canEdit || isSaving}
            onChange={(value) =>
                setDrafts((current) => ({ ...current, [policy.key]: value }))
            }
            onReset={() => reset(policy.key)}
        />
    );

    if (catalog.isPending) {
        return <p role="status">Loading policies…</p>;
    }
    if (catalog.isError) {
        return (
            <InlineAlert
                tone="danger"
                title="Policies could not be loaded"
                action={
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => catalog.refetch()}
                    >
                        Retry
                    </Button>
                }
            >
                The selected site may no longer be available, or your role may not be
                allowed to view its policies.
            </InlineAlert>
        );
    }
    if (policies.length === 0) {
        return (
            <EmptyState
                title="No policies apply yet"
                description="Enable the modules this site operates, or check that the site's operating context supports the available policies."
            />
        );
    }

    return (
        <div className="space-y-5">
            <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)]">
                            <BookOpen
                                className="h-4 w-4 text-[var(--vms-ink-muted)]"
                                aria-hidden="true"
                            />
                        </span>
                        <div>
                            <h2 className="text-sm font-semibold text-[var(--vms-ink)]">
                                {catalog.data.template
                                    ? `Following ${catalog.data.template.name}`
                                    : "No organization standard assigned"}
                            </h2>
                            <p className="mt-1 max-w-2xl text-xs leading-5 text-[var(--vms-ink-muted)]">
                                {catalog.data.template
                                    ? "This site inherits the organization's policy template. A site override is allowed only where the policy permits it and takes precedence over the template."
                                    : "This site uses platform and operating defaults. Your organization owner can assign a reusable standard from Policies & Standards."}
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {!canEdit ? (
                <InlineAlert tone="info" title="Read-only">
                    You can see the effective policy, but changing it requires the
                    site-settings permission on this site.
                </InlineAlert>
            ) : null}

            <div className="flex flex-col gap-5 lg:flex-row lg:gap-6">
                <PolicySideTabs
                    label="Policy sections"
                    tabs={tabs}
                    activeId={activeTab}
                    onSelect={(id) => syncToUrl({ policy: id })}
                />
                <div
                    id="policy-tab-panel"
                    role="tabpanel"
                    aria-labelledby={`policy-tab-${activeTab}`}
                    className="min-w-0 flex-1"
                >
                    {activeTab === "history" ? (
                        <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
                            <header className="border-b border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-4 py-3 sm:px-5">
                                <h3 className="text-sm font-semibold">Recent policy changes</h3>
                            </header>
                            {history.isPending ? (
                                <p className="px-4 py-4 text-sm text-[var(--vms-ink-muted)]" role="status">
                                    Loading history…
                                </p>
                            ) : history.data && history.data.length > 0 ? (
                                <ul className="divide-y divide-[var(--vms-line)]">
                                    {history.data.map((event) => (
                                        <li key={event.id} className="px-4 py-3 text-sm sm:px-5">
                                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                                                <p className="font-medium text-[var(--vms-ink)]">
                                                    {event.policy_name}
                                                </p>
                                                <p className="text-xs text-[var(--vms-ink-muted)]">
                                                    {formatDateTime(event.created_at, siteTimezone)}
                                                </p>
                                            </div>
                                            <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
                                                {policySourceLabel(
                                                    event.source === "site_assignment"
                                                        ? "organization_template"
                                                        : event.source,
                                                )}
                                                {event.reason ? ` · ${event.reason}` : ""}
                                            </p>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="px-4 py-4 text-sm text-[var(--vms-ink-muted)]">
                                    No policy changes have been recorded for this site.
                                </p>
                            )}
                        </section>
                    ) : activeGroup ? (
                        <section
                                key={activeGroup.key}
                            className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]"
                        >
                            <header className="border-b border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-4 py-3 sm:px-5">
                                <div className="flex items-center gap-2">
                                        <ActiveGroupIcon
                                        className="h-4 w-4 text-[var(--vms-ink-muted)]"
                                        aria-hidden="true"
                                    />
                                    <h3 className="text-sm font-semibold text-[var(--vms-ink)]">
                                            {activeGroup.label}
                                    </h3>
                                </div>
                                    {activeSlaPriorities ? (
                                    <p className="mt-1 pl-6 text-xs leading-5 text-[var(--vms-ink-muted)]">
                                        Each priority states two promises: how soon a request is
                                        answered and how long the work may take. Both targets
                                        must be set for the promise to apply.
                                    </p>
                                ) : null}
                            </header>
                                {activeSlaPriorities ? (
                                <MaintenanceSlaPriorityLayout
                                        priorities={activeSlaPriorities}
                                    renderPolicy={renderPolicy}
                                />
                            ) : (
                                <ul>
                                            {activeGroup.policies.map((policy) => (
                                        <Fragment key={policy.key}>
                                            {renderPolicy(policy)}
                                        </Fragment>
                                    ))}
                                </ul>
                            )}
                        </section>
                    ) : null}
                </div>
            </div>

            {changes.length > 0 ? (
                <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-4 py-3 shadow-[var(--vms-shadow-surface)]">
                    <p className="text-xs text-[var(--vms-ink-muted)]">
                        {changes.length} unsaved policy change
                        {changes.length === 1 ? "" : "s"}. Saving takes effect immediately for
                        new operations; completed work keeps the policy it was decided with.
                    </p>
                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isSaving}
                            onClick={() => {
                                const next: Record<string, PolicyValue> = {};
                                for (const policy of policies) {
                                    next[policy.key] = policy.effective_value;
                                }
                                setDrafts(next);
                            }}
                        >
                            Discard
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            isLoading={isSaving}
                            onClick={save}
                        >
                            Save changes
                        </Button>
                    </div>
                </div>
            ) : null}
        </div>
    );
}
