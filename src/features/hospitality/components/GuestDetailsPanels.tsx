"use client";

import Link from "next/link";
import { ArrowUpRight, CalendarDays, Mail, Phone, Users } from "lucide-react";

import { DataTable, type Column } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/Button";
import { formatDate, formatDateTime } from "@/lib/datetime";
import { GuestStatusBadge } from "./GuestStatusBadge";
import { GuestFolioSnapshot } from "./GuestFolioSnapshot";
import type { GuestDetail, Stay } from "../contracts";
import { humanize } from "@/lib/strings";

export function GuestOverviewTab({
    guest,
    currentStay,
    nextReservation,
    bookingHref,
    siteTimezone,
}: {
    guest: GuestDetail;
    currentStay: Stay | null;
    nextReservation: Stay | null;
    bookingHref: string;
    siteTimezone?: string | null;
}) {
    const focusStay = currentStay ?? nextReservation;
    const room = focusStay?.room_assignments.at(-1)?.room.name;
    const companions = focusStay?.guests
        .filter((person) => person.party.id !== guest.party_id)
        .map((person) => person.party.display_name) ?? [];

    return (
        <div className="grid gap-4 xl:grid-cols-[0.85fr_1.15fr]">
            <section aria-labelledby="guest-contact-title" className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5">
                <SectionHeading id="guest-contact-title" icon={<Users aria-hidden className="size-4" />} title="Guest profile" description="Contact and account details recorded at this Site." />
                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                    <DetailFact label="Email">
                        {guest.email ? <a className="inline-flex items-start gap-2 break-all text-sm text-[var(--vms-ink)] underline-offset-2 hover:underline" href={`mailto:${guest.email}`}><Mail aria-hidden className="mt-0.5 size-4 shrink-0 text-[var(--vms-ink-muted)]" />{guest.email}</a> : <span className="text-sm text-[var(--vms-ink-muted)]">No email recorded</span>}
                    </DetailFact>
                    <DetailFact label="Phone">
                        {guest.phone ? <a className="inline-flex items-start gap-2 text-sm text-[var(--vms-ink)] underline-offset-2 hover:underline" href={`tel:${guest.phone}`}><Phone aria-hidden className="mt-0.5 size-4 shrink-0 text-[var(--vms-ink-muted)]" />{guest.phone}</a> : <span className="text-sm text-[var(--vms-ink-muted)]">No phone recorded</span>}
                    </DetailFact>
                    <DetailFact label="Guest account"><span className="text-sm font-medium text-[var(--vms-ink)]">{guest.is_active ? "Active" : "Inactive"}</span></DetailFact>
                    <DetailFact label="Total stays"><span className="text-sm font-medium tabular-nums text-[var(--vms-ink)]">{guest.stays_count} at this Site</span></DetailFact>
                </dl>
                <Button asChild variant="outline" className="mt-5 w-full sm:w-auto">
                    <Link href={bookingHref}>View guest bookings <ArrowUpRight aria-hidden className="size-4" /></Link>
                </Button>
            </section>

            <section aria-labelledby="guest-current-stay-title" className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <SectionHeading
                        id="guest-current-stay-title"
                        icon={<CalendarDays aria-hidden className="size-4" />}
                        title={currentStay ? "Current stay" : nextReservation ? "Next reservation" : "Stay status"}
                        description={currentStay ? "Live room and arrival information." : "The guest is not checked in at the moment."}
                    />
                    {focusStay ? <GuestStatusBadge status={focusStay.status} /> : null}
                </div>
                {focusStay ? (
                    <>
                        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                            <DetailFact label="Room"><span className="text-sm font-medium text-[var(--vms-ink)]">{room ? `Room ${room}` : "Not assigned"}</span></DetailFact>
                            <DetailFact label="Planned dates"><span className="text-sm text-[var(--vms-ink)]">{formatDate(focusStay.planned_check_in, siteTimezone)} → {formatDate(focusStay.planned_check_out, siteTimezone)}</span></DetailFact>
                            <DetailFact label="Actual check-in"><span className="text-sm text-[var(--vms-ink)]">{focusStay.actual_check_in ? formatDateTime(focusStay.actual_check_in, siteTimezone) : "Not checked in"}</span></DetailFact>
                            <DetailFact label="Actual check-out"><span className="text-sm text-[var(--vms-ink)]">{focusStay.actual_check_out ? formatDateTime(focusStay.actual_check_out, siteTimezone) : "—"}</span></DetailFact>
                        </dl>
                        {focusStay.is_overstay ? <p className="mt-4 rounded-lg bg-[var(--vms-warning-subtle)] px-3 py-2 text-sm font-medium text-[var(--vms-ink)]">This stay is past its planned departure.</p> : null}
                        {companions.length ? <p className="mt-4 text-xs text-[var(--vms-ink-muted)]">Also staying: <span className="font-medium text-[var(--vms-ink)]">{companions.join(", ")}</span></p> : null}
                        {focusStay.notes ? <p className="mt-4 border-t border-[var(--vms-line)] pt-3 text-sm text-[var(--vms-ink-muted)]"><span className="font-semibold text-[var(--vms-ink)]">Stay notes: </span>{focusStay.notes}</p> : null}
                        {currentStay ? (
                            <Link href={`/admin/hospitality/billing/${currentStay.id}`} className="mt-4 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-[var(--vms-action)] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]">View current folio <ArrowUpRight aria-hidden className="size-4" /></Link>
                        ) : null}
                    </>
                ) : (
                    <p className="mt-4 rounded-lg border border-dashed border-[var(--vms-line)] px-4 py-6 text-sm text-[var(--vms-ink-muted)]">There is no current or upcoming stay for this guest.</p>
                )}
            </section>
        </div>
    );
}

export function GuestStaysTab({
    stays,
    siteTimezone,
    canView,
}: {
    stays: Stay[];
    siteTimezone?: string | null;
    canView: boolean;
}) {
    const columns: Column<Stay>[] = [
        {
            key: "dates",
            header: "Stay dates",
            minWidth: 210,
            accessor: (stay) => <span className="whitespace-nowrap">{formatDate(stay.planned_check_in, siteTimezone)} → {formatDate(stay.planned_check_out, siteTimezone)}</span>,
        },
        {
            key: "status",
            header: "Status",
            minWidth: 110,
            accessor: (stay) => <GuestStatusBadge status={stay.status} />,
        },
        {
            key: "room",
            header: "Room",
            minWidth: 130,
            accessor: (stay) => stay.room_assignments.at(-1)?.room.name ?? "Not assigned",
        },
        {
            key: "actual",
            header: "Check-in / check-out",
            minWidth: 210,
            accessor: (stay) => (
                <div className="flex flex-col gap-0.5 text-xs text-[var(--vms-ink-muted)]">
                    <span>{stay.actual_check_in ? `In · ${formatDateTime(stay.actual_check_in, siteTimezone)}` : "Not checked in"}</span>
                    {stay.actual_check_out ? <span>Out · {formatDateTime(stay.actual_check_out, siteTimezone)}</span> : null}
                </div>
            ),
        },
        {
            key: "guests",
            header: "On the stay",
            minWidth: 180,
            accessor: (stay) => stay.guests.map((person) => person.party.display_name).join(", ") || "Guest details unavailable",
        },
        {
            key: "notes",
            header: "Notes",
            minWidth: 180,
            accessor: (stay) => stay.notes ? <span className="line-clamp-2 max-w-xs" title={stay.notes}>{stay.notes}</span> : <span className="text-[var(--vms-ink-muted)]">—</span>,
        },
        {
            key: "folio",
            header: "",
            minWidth: 100,
            hiddenByDefault: !canView,
            mobileHide: true,
            accessor: (stay) => canView ? (
                <Link href={`/admin/hospitality/billing/${stay.id}`} className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-[var(--vms-action)] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]">
                    View folio <ArrowUpRight aria-hidden className="size-3.5" />
                </Link>
            ) : null,
        },
    ];

    return (
        <section aria-label="Guest stay history" className="space-y-3">
            <div>
                <h2 className="text-lg font-semibold text-[var(--vms-ink)]">Stays & history</h2>
                <p className="text-sm text-[var(--vms-ink-muted)]">Current, upcoming and completed stays for this guest at the selected Site.</p>
            </div>
            <DataTable
                data={stays}
                columns={columns}
                getRowId={(stay) => stay.id}
                tableLabel="Guest stay history"
                emptyMessage="No stays recorded at this Site yet."
                initialDensity="compact"
                enableCardView={false}
            />
        </section>
    );
}

export function GuestAccountActivityTab({
    stays,
    selectedStay,
    selectedStayId,
    onStayChange,
    contextKey,
    siteTimezone,
    canView,
    currentStayId,
}: {
    stays: Stay[];
    selectedStay: Stay | null;
    selectedStayId: string;
    onStayChange: (id: string) => void;
    contextKey: string;
    siteTimezone?: string | null;
    canView: boolean;
    currentStayId: string | null;
}) {
    const folioTitle = selectedStay?.id === currentStayId ? "Current stay account" : "Stay account activity";
    const folioDescription = selectedStay
        ? `${humanize(selectedStay.status)} · ${formatDate(selectedStay.planned_check_in, siteTimezone)} → ${formatDate(selectedStay.planned_check_out, siteTimezone)}`
        : "Charges and payments recorded for this guest's stays.";

    return (
        <section aria-label="Guest account activity" className="mx-auto max-w-4xl space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h2 className="text-lg font-semibold text-[var(--vms-ink)]">Account activity</h2>
                    <p className="text-sm text-[var(--vms-ink-muted)]">Review the folio for any current or previous stay.</p>
                </div>
                {stays.length ? (
                    <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--vms-ink-muted)]">
                        Choose a stay
                        <select
                            value={selectedStayId}
                            onChange={(event) => onStayChange(event.target.value)}
                            className="min-h-10 min-w-64 rounded-md border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-sm font-normal text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                        >
                            {stays.map((stay) => (
                                <option key={stay.id} value={stay.id}>
                                    {formatDate(stay.planned_check_in, siteTimezone)} · {humanize(stay.status)}
                                </option>
                            ))}
                        </select>
                    </label>
                ) : null}
            </div>
            {stays.length ? (
                <GuestFolioSnapshot
                    contextKey={contextKey}
                    stayId={selectedStay?.id ?? null}
                    siteTimezone={siteTimezone}
                    canView={canView}
                    title={folioTitle}
                    description={folioDescription}
                />
            ) : (
                <p className="rounded-xl border border-dashed border-[var(--vms-line)] px-4 py-8 text-center text-sm text-[var(--vms-ink-muted)]">No stay or folio activity is recorded for this guest yet.</p>
            )}
        </section>
    );
}

function SectionHeading({ id, icon, title, description }: { id: string; icon: React.ReactNode; title: string; description: string }) {
    return (
        <div className="flex items-start gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]">{icon}</span>
            <div>
                <h2 id={id} className="text-sm font-semibold text-[var(--vms-ink)]">{title}</h2>
                <p className="mt-0.5 text-xs leading-5 text-[var(--vms-ink-muted)]">{description}</p>
            </div>
        </div>
    );
}

function DetailFact({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">{label}</dt>
            <dd className="min-w-0">{children}</dd>
        </div>
    );
}
