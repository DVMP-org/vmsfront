"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ClipboardList, FileCheck2, KeyRound, Wrench } from "lucide-react";

import { checkpointsApi, type Passage } from "@/features/checkpoints/api";
import { maintenanceApi, type MaintenanceRequest } from "@/features/maintenance/api";
import { documentsApi } from "@/features/documents/api";
import type { GuestDocumentAcknowledgement } from "@/features/documents/types";
import { useSiteAccess } from "@/features/context/use-site-access";
import { formatDateTime } from "@/lib/datetime";
import { humanize } from "@/lib/strings";
import type { GuestDetail, GuestServiceRequest } from "../contracts";
import { hospitalityApi } from "../api";

export function GuestOperationsTab({
    guest,
    contextKey,
    siteId,
    siteTimezone,
}: {
    guest: GuestDetail;
    contextKey: string;
    siteId: string | null;
    siteTimezone?: string | null;
}) {
    const siteAccess = useSiteAccess();
    const enabled = Boolean(siteId);
    const accessAllowed = siteAccess.isAdministrator;
    const requestsAllowed = siteAccess.allowed("hospitality_stays.list");
    const maintenanceAllowed = siteAccess.allowed("maintenance.list");
    const documentsAllowed = siteAccess.allowed("documents.list");
    const access = useQuery({
        queryKey: ["guest-access-audit", contextKey, guest.party_id],
        queryFn: () => checkpointsApi.accessEvents({ party_id: guest.party_id, page: 1, page_size: 50, sort: "occurred_at:desc" }),
        enabled: enabled && accessAllowed,
    });
    const serviceRequests = useQuery({
        queryKey: ["guest-service-requests", contextKey, guest.party_id],
        queryFn: () => hospitalityApi.serviceRequests.list("all"),
        enabled: enabled && requestsAllowed,
        select: (result) => result.filter((request: GuestServiceRequest) => request.party_id === guest.party_id),
    });
    const maintenance = useQuery({
        queryKey: ["guest-maintenance", contextKey, guest.party_id],
        queryFn: () => maintenanceApi.list({ domain: "hospitality", page: 1, page_size: 100 }),
        enabled: enabled && maintenanceAllowed,
        select: (result) => {
            const rooms = new Set(guest.stays.flatMap((stay) => stay.room_assignments.map((assignment) => assignment.room.id)));
            return result.items.filter((item: MaintenanceRequest) => rooms.has(item.place.id) || item.reported_by?.id === guest.party_id);
        },
    });
    const documents = useQuery({
        queryKey: ["guest-document-acknowledgements", contextKey, siteId, guest.party_id],
        queryFn: () => documentsApi.guestAcknowledgements(siteId as string, guest.party_id, { page: 1, page_size: 100 }),
        enabled: enabled && documentsAllowed,
    });

    return (
        <div className="space-y-6">
            <header className="rounded-2xl border border-[var(--vms-line)] bg-gradient-to-br from-[var(--vms-surface-subtle)] to-[var(--vms-surface)] p-5 sm:p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--vms-action)]">Guest record</p>
                <h2 className="mt-1 text-xl font-semibold text-[var(--vms-ink)]">Operations & documents</h2>
                <p className="mt-1 max-w-2xl text-sm leading-5 text-[var(--vms-ink-muted)]">A timeline of this guest’s access, requests, room maintenance and acknowledged documents for the selected Site.</p>
            </header>

            <div className="grid gap-5 2xl:grid-cols-2">
                <ActivitySection title="Access audits" description="Checkpoint entries, exits and denied attempts." icon={<KeyRound aria-hidden className="size-4" />} href="/admin/passages" hrefLabel="Open access events" loading={access.isPending && accessAllowed} error={access.isError} empty={!accessAllowed ? "Access audit permission is not available for this account." : "No access events recorded for this guest."}>
                    {(access.data?.items ?? []).slice(0, 8).map((event: Passage) => <ActivityRow key={event.id} title={`${humanize(event.direction)} · ${event.gate_name ?? "Checkpoint"}`} detail={`${event.place_name ?? "Site"} · ${humanize(event.outcome)}`} time={event.occurred_at} siteTimezone={siteTimezone} />)}
                </ActivitySection>
                <ActivitySection title="Service requests" description="Requests made during the guest’s stays." icon={<ClipboardList aria-hidden className="size-4" />} href="/admin/hospitality/service-requests" hrefLabel="Open service requests" loading={serviceRequests.isPending && requestsAllowed} error={serviceRequests.isError} empty={!requestsAllowed ? "Service request permission is not available for this account." : "No service requests recorded for this guest."}>
                    {(serviceRequests.data ?? []).slice(0, 8).map((request: GuestServiceRequest) => <ActivityRow key={request.id} title={request.request_text} detail={`${humanize(request.status)}${request.place_name ? ` · ${request.place_name}` : ""}`} time={request.created_at} siteTimezone={siteTimezone} />)}
                </ActivitySection>
                <ActivitySection title="Room maintenance" description="Maintenance for rooms assigned to the guest, plus requests they reported." icon={<Wrench aria-hidden className="size-4" />} href="/admin/hospitality/maintenance" hrefLabel="Open maintenance" loading={maintenance.isPending && maintenanceAllowed} error={maintenance.isError} empty={!maintenanceAllowed ? "Maintenance permission is not available for this account." : "No related room maintenance found."}>
                    {(maintenance.data ?? []).slice(0, 8).map((item: MaintenanceRequest) => <ActivityRow key={item.id} title={item.title} detail={`${item.place.name} · ${humanize(item.status)}`} time={item.created_at} siteTimezone={siteTimezone} />)}
                </ActivitySection>
                <ActivitySection title="Signed & acknowledged documents" description="Document acknowledgements recorded against this guest." icon={<FileCheck2 aria-hidden className="size-4" />} href="/admin/documents" hrefLabel="Open documents" loading={documents.isPending && documentsAllowed} error={documents.isError} empty={!documentsAllowed ? "Document permission is not available for this account." : "No document acknowledgements recorded for this guest."}>
                    {(documents.data?.items ?? []).map((item: GuestDocumentAcknowledgement) => <ActivityRow key={item.id} title={item.document_title} detail={`${humanize(item.category)} · Acknowledged`} time={item.acknowledged_at} siteTimezone={siteTimezone} />)}
                </ActivitySection>
            </div>
        </div>
    );
}

function ActivitySection({ title, description, icon, href, hrefLabel, loading, error, empty, children }: {
    title: string; description: string; icon: React.ReactNode; href: string; hrefLabel: string;
    loading: boolean; error: boolean; empty: string; children: React.ReactNode;
}) {
    const hasItems = Boolean(children && (Array.isArray(children) ? children.length : true));
    return (
        <section className="min-w-0 rounded-2xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5">
            <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]">{icon}</span>
                <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-[var(--vms-ink)]">{title}</h3>
                    <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">{description}</p>
                </div>
            </div>
            {loading ? <p role="status" className="mt-4 text-sm text-[var(--vms-ink-muted)]">Loading activity…</p> : error ? <p className="mt-4 rounded-lg bg-[var(--vms-danger-subtle)] p-3 text-sm text-[var(--vms-danger)]">Could not load this activity. Check access and try again.</p> : hasItems ? <ul className="mt-3 divide-y divide-[var(--vms-line)]">{children}</ul> : <p className="mt-4 rounded-lg border border-dashed border-[var(--vms-line)] px-3 py-5 text-sm text-[var(--vms-ink-muted)]">{empty}</p>}
            <Link href={href} className="mt-3 inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-[var(--vms-action)] underline-offset-2 hover:underline">{hrefLabel}<ArrowUpRight aria-hidden className="size-3.5" /></Link>
        </section>
    );
}

function ActivityRow({ title, detail, time, siteTimezone }: { title: string; detail: string; time: string; siteTimezone?: string | null }) {
    return <li className="flex min-w-0 items-start justify-between gap-4 py-3 first:pt-1 last:pb-1"><span className="min-w-0"><span className="block truncate text-sm font-medium text-[var(--vms-ink)]" title={title}>{title}</span><span className="mt-0.5 block text-xs text-[var(--vms-ink-muted)]">{detail}</span></span><time className="shrink-0 pt-0.5 text-right text-[11px] text-[var(--vms-ink-muted)]">{formatDateTime(time, siteTimezone)}</time></li>;
}
