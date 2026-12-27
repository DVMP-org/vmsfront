"use client";

import { useMemo, useState } from "react";
import { BookOpen, History, Plus, ShieldCheck, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { Modal } from "@/components/ui/Modal";
import { useAdminProfile } from "@/hooks/use-admin-profile";
import { useCurrentOrganization } from "@/hooks/use-organization";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { formatDateTime } from "@/lib/datetime";
import { humanize } from "@/lib/strings";
import { hasAdminPermission } from "@/lib/permissions";

import type {
    PolicyDefinitionEntry,
    PolicySiteAssignment,
    PolicyTemplate,
} from "../api";
import {
    useDeletePolicyTemplate,
    useOrganizationPolicies,
    usePolicyAssignments,
    usePolicyCatalog,
    useRemovePolicyAssignment,
} from "../queries";
import { OrganizationSitePolicyDrawer } from "./OrganizationSitePolicyDrawer";
import { PolicySideTabs } from "./PolicySideTabs";
import { PolicyTemplateDrawer } from "./PolicyTemplateDrawer";
import { TemplateAssignDrawer } from "./TemplateAssignDrawer";

const contextLabel = (value: string) => humanize(value);

const policyTabs = [
    { id: "assignments", label: "Site assignments", icon: ShieldCheck },
    { id: "standards", label: "Policy standards", icon: BookOpen },
    { id: "changes", label: "Recent policy changes", icon: History },
] as const;

export function OrganizationPoliciesPage() {
    const current = useCurrentOrganization();
    const slug = current.organization?.slug ?? "";
    const profile = useAdminProfile();
    const overview = useOrganizationPolicies(slug);
    const assignments = usePolicyAssignments(slug);
    const catalog = usePolicyCatalog(slug);
    const deleteTemplate = useDeletePolicyTemplate(slug);
    const removeAssignment = useRemovePolicyAssignment(slug);
    const { searchParams, syncToUrl } = useUrlQuerySync({
        config: { tab: { defaultValue: "" } },
    });

    const canManage = hasAdminPermission(profile.data, ["settings.update"]);
    const [templateDrawer, setTemplateDrawer] = useState<{
        open: boolean;
        template: PolicyTemplate | null;
    }>({ open: false, template: null });
    const [assignDrawer, setAssignDrawer] = useState<{
        open: boolean;
        template: PolicyTemplate | null;
    }>({ open: false, template: null });
    const [deleteTarget, setDeleteTarget] = useState<PolicyTemplate | null>(null);
    const [sitePolicies, setSitePolicies] = useState<{
        siteId: string;
        siteName: string;
    } | null>(null);

    const sites = useMemo(
        () => assignments.data ?? [],
        [assignments.data],
    );
    const definitions = useMemo(() => {
        const map: Record<string, PolicyDefinitionEntry> = {};
        for (const group of catalog.data?.groups ?? []) {
            for (const policy of group.policies) map[policy.key] = policy;
        }
        return map;
    }, [catalog.data?.groups]);
    const siteNames = useMemo(
        () =>
            new Map<string, string>(
                sites.map((site) => [site.site_id, site.site_name] as const),
            ),
        [sites],
    );
    const requestedTab = searchParams.get("tab");
    const activeTab = policyTabs.some((tab) => tab.id === requestedTab)
        ? (requestedTab as (typeof policyTabs)[number]["id"])
        : "assignments";

    if (!slug) {
        return <p role="status">Loading organization…</p>;
    }
    if (overview.isError) {
        return (
            <InlineAlert tone="danger" title="Policy standards could not be loaded">
                Your role may not have access to organization settings. Ask an
                organization owner for the settings permission.
            </InlineAlert>
        );
    }

    const data = overview.data;
    const stats = [
        {
            label: "Available policies",
            value: data?.available_policies ?? 0,
            hint: "Applicable to at least one site",
        },
        {
            label: "Standards",
            value: data?.template_count ?? 0,
            hint: "Reusable organization templates",
        },
        {
            label: "Sites on a standard",
            value: data?.sites_with_template ?? 0,
            hint: `${data?.sites_without_template ?? 0} use platform defaults`,
        },
        {
            label: "Sites with overrides",
            value: data?.sites_with_overrides ?? 0,
            hint: "Explicit differences from the standard",
        },
    ];

    return (
        <main className="space-y-6 pb-10 text-[var(--vms-ink)]">
            <PageHeader
                eyebrow="Organization management"
                title="Policies & standards"
                description="Define how your sites operate once, assign the result to compatible sites, and see where a site has deliberately diverged."
                primaryAction={canManage ? (
                    <Button
                        onClick={() => setTemplateDrawer({ open: true, template: null })}
                    >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        New standard
                    </Button>
                ) : undefined}
            />

            <MetricStrip
                label="Policy overview"
                metrics={stats.map((stat) => ({
                    label: stat.label,
                    value: stat.value,
                    detail: stat.hint,
                    state: overview.isPending ? "loading" : "ready",
                }))}
            />

            <div className="flex flex-col gap-5 lg:flex-row lg:gap-6">
                <PolicySideTabs
                    label="Policy sections"
                    tabs={[...policyTabs]}
                    activeId={activeTab}
                    onSelect={(id) => syncToUrl({ tab: id })}
                />
                <div
                    id="policy-tab-panel"
                    role="tabpanel"
                    aria-labelledby={`policy-tab-${activeTab}`}
                    className="min-w-0 flex-1"
                >
                    {activeTab === "standards" ? (
                        <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
                            <header className="border-b border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-4 py-3 sm:px-5">
                                <h2 className="flex items-center gap-2 text-sm font-semibold">
                                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                                    Policy standards
                                </h2>
                            </header>
                {overview.isPending ? (
                    <p className="px-4 py-4 text-sm text-[var(--vms-ink-muted)]" role="status">
                        Loading standards…
                    </p>
                ) : (data?.templates.length ?? 0) === 0 ? (
                    <EmptyState
                        title="No standards yet"
                        description="Create a reusable standard such as a residential estate baseline or hotel operations standard, then assign it to your sites."
                        action={
                            canManage
                                ? {
                                    label: "New standard",
                                    onClick: () =>
                                        setTemplateDrawer({ open: true, template: null }),
                                }
                                : undefined
                        }
                    />
                ) : (
                    <ul className="divide-y divide-[var(--vms-line)]">
                        {data?.templates.map((template) => (
                            <li
                                key={template.id}
                                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                            >
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold">{template.name}</p>
                                    <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
                                        {template.description || "No description"} · version{" "}
                                        {template.version} · {Object.keys(template.values).length}{" "}
                                        policies · assigned to {template.assigned_site_ids.length}{" "}
                                        site{template.assigned_site_ids.length === 1 ? "" : "s"}
                                    </p>
                                    <p className="mt-1 text-[11px] uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
                                        {template.use_cases.map(contextLabel).join(" · ")}
                                    </p>
                                </div>
                                {canManage ? (
                                    <div className="flex flex-wrap gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                                setTemplateDrawer({ open: true, template })
                                            }
                                        >
                                            Edit
                                        </Button>
                                        <Button
                                            size="sm"
                                            onClick={() => setAssignDrawer({ open: true, template })}
                                        >
                                            Assign
                                        </Button>
                                        <Button
                                            variant="destructive-outlined"
                                            size="sm"
                                            aria-label={`Delete ${template.name}`}
                                            onClick={() => setDeleteTarget(template)}
                                        >
                                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                        </Button>
                                    </div>
                                ) : null}
                            </li>
                        ))}
                    </ul>
                )}
                        </section>
                    ) : null}
                    {activeTab === "assignments" ? (
                        <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
                            <header className="border-b border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-4 py-3 sm:px-5">
                                <h2 className="flex items-center gap-2 text-sm font-semibold">
                                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                                    Site assignments and exceptions
                                </h2>
                            </header>
                {assignments.isError && assignments.data ? (
                    <InlineAlert
                        tone="warning"
                        title="Site assignments may be out of date"
                        className="m-4"
                        action={
                            <Button
                                variant="outline"
                                size="sm"
                                isLoading={assignments.isFetching}
                                onClick={() => void assignments.refetch()}
                            >
                                Retry
                            </Button>
                        }
                    >
                        The last loaded assignments are still shown below.
                    </InlineAlert>
                ) : null}
                {assignments.isPending ? (
                    <p className="px-4 py-4 text-sm text-[var(--vms-ink-muted)]" role="status">
                        Loading Site assignments…
                    </p>
                ) : assignments.isError && !assignments.data ? (
                    <InlineAlert
                        tone="danger"
                        title="Site assignments could not be loaded"
                        className="m-4"
                        action={
                            <Button
                                variant="outline"
                                size="sm"
                                isLoading={assignments.isFetching}
                                onClick={() => void assignments.refetch()}
                            >
                                Retry
                            </Button>
                        }
                    >
                        Policy standards remain available while this section is unavailable.
                    </InlineAlert>
                ) : sites.length === 0 ? (
                    <EmptyState
                        title="No sites in this organization"
                        description="Create a site first, then assign a policy standard to it."
                    />
                ) : (
                    <div
                        role="region"
                        aria-label="Site policy assignments"
                        tabIndex={0}
                        className="overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)]"
                    >
                        <table className="w-full text-sm sm:min-w-[640px]">
                            <thead>
                                <tr className="border-b border-[var(--vms-line)] text-left text-[11px] uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
                                    <th className="px-4 py-2 font-semibold sm:px-5">Site</th>
                                    <th className="hidden px-4 py-2 font-semibold md:table-cell">Context</th>
                                    <th className="px-4 py-2 font-semibold">Standard</th>
                                    <th className="hidden px-4 py-2 font-semibold md:table-cell">Overrides</th>
                                    <th className="px-4 py-2" />
                                </tr>
                            </thead>
                            <tbody>
                                {sites.map((site: PolicySiteAssignment) => (
                                    <tr
                                        key={site.site_id}
                                        className="border-b border-[var(--vms-line)] last:border-b-0"
                                    >
                                        <td className="px-4 py-3 font-medium sm:px-5">
                                            {site.site_name}
                                            {!site.is_active ? (
                                                <span className="ml-2 text-[11px] text-[var(--vms-ink-muted)]">
                                                    archived
                                                </span>
                                            ) : null}
                                        </td>
                                        <td className="hidden px-4 py-3 capitalize text-[var(--vms-ink-muted)] md:table-cell">
                                            {contextLabel(site.use_case)}
                                        </td>
                                        <td className="px-4 py-3 text-[var(--vms-ink-muted)]">
                                            {site.template_name ?? "Platform defaults"}
                                        </td>
                                        <td className="hidden px-4 py-3 text-[var(--vms-ink-muted)] md:table-cell">
                                            {site.override_count === 0
                                                ? "None"
                                                : `${site.override_count} policy${site.override_count === 1 ? "" : "s"
                                                }`}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            {canManage ? (
                                                <div className="flex justify-end gap-2">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() =>
                                                            setSitePolicies({
                                                                siteId: site.site_id,
                                                                siteName: site.site_name,
                                                            })
                                                        }
                                                    >
                                                        Overrides
                                                    </Button>
                                                    {site.template_id ? (
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            isLoading={
                                                                removeAssignment.isPending &&
                                                                removeAssignment.variables === site.site_id
                                                            }
                                                            onClick={() =>
                                                                removeAssignment.mutate(site.site_id)
                                                            }
                                                        >
                                                            Remove
                                                        </Button>
                                                    ) : null}
                                                </div>
                                            ) : null}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                        </section>
                    ) : null}
                    {activeTab === "changes" ? (
                        <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
                            <header className="border-b border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-4 py-3 sm:px-5">
                                <h2 className="text-sm font-semibold">Recent policy changes</h2>
                            </header>
                {(data?.recent_changes.length ?? 0) === 0 ? (
                    <p className="px-4 py-4 text-sm text-[var(--vms-ink-muted)]">
                        No policy changes have been recorded yet.
                    </p>
                ) : (
                    <ul className="divide-y divide-[var(--vms-line)]">
                        {data?.recent_changes.map((event) => (
                            <li
                                key={event.id}
                                className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 text-sm sm:px-5"
                            >
                                <div className="min-w-0">
                                    <p className="font-medium">{event.policy_name}</p>
                                    <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                                        {event.site_id
                                            ? siteNames.get(event.site_id) ?? "Site"
                                            : event.template_id
                                                ? "Organization standard"
                                                : "Organization"}
                                        {event.reason ? ` · ${event.reason}` : ""}
                                    </p>
                                </div>
                                <p className="text-xs text-[var(--vms-ink-muted)]">
                                    {formatDateTime(event.created_at)}
                                </p>
                            </li>
                        ))}
                    </ul>
                )}
                        </section>
                    ) : null}
                </div>
            </div>

            <PolicyTemplateDrawer
                slug={slug}
                isOpen={templateDrawer.open}
                onClose={() =>
                    setTemplateDrawer({ open: false, template: null })
                }
                template={templateDrawer.template}
                catalog={catalog.data}
            />
            <TemplateAssignDrawer
                slug={slug}
                isOpen={assignDrawer.open}
                onClose={() => setAssignDrawer({ open: false, template: null })}
                template={assignDrawer.template}
                sites={sites}
                definitions={definitions}
            />
            <OrganizationSitePolicyDrawer
                slug={slug}
                siteId={sitePolicies?.siteId ?? null}
                siteName={sitePolicies?.siteName ?? "site"}
                isOpen={sitePolicies !== null}
                onClose={() => setSitePolicies(null)}
                canEdit={canManage}
            />
            <Modal
                isOpen={deleteTarget !== null}
                onClose={() => setDeleteTarget(null)}
                title="Delete policy standard"
                description={
                    deleteTarget
                        ? `${deleteTarget.name} will be removed. Templates assigned to a site cannot be deleted.`
                        : undefined
                }
                size="sm"
                footer={
                    <div className="flex justify-end gap-2">
                        <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            isLoading={deleteTemplate.isPending}
                            onClick={async () => {
                                if (!deleteTarget) return;
                                await deleteTemplate.mutateAsync(deleteTarget.id);
                                setDeleteTarget(null);
                            }}
                        >
                            Delete standard
                        </Button>
                    </div>
                }
            >
                <p className="text-sm leading-6 text-[var(--vms-ink-muted)]">
                    Sites keep the values already resolved for new operations until you
                    assign another standard. Existing site overrides are not changed.
                </p>
            </Modal>
        </main>
    );
}
