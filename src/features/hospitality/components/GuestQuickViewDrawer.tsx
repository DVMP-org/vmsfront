"use client";

import Link from "next/link";
import { ArrowUpRight, Mail, Phone, UserRound } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { PanelState } from "@/features/dashboard/DashboardPrimitives";
import { formatDate, formatDateTime } from "@/lib/datetime";
import { useHospitalityGuest, useResendGuestOnboarding } from "../queries";
import { useHospitalityAccess } from "../use-hospitality-access";
import { GuestFolioSnapshot } from "./GuestFolioSnapshot";
import { GuestStatusBadge } from "./GuestStatusBadge";

/**
 * The quick answer about one guest: who they are, how to reach them, and when
 * they were last here. The full page carries the whole history.
 */
export function GuestQuickViewDrawer({
    guestId,
    onClose,
}: {
    guestId: string | null;
    onClose: () => void;
}) {
    const access = useHospitalityAccess();
    const canViewGuest = access.allowed("show");
    const guest = useHospitalityGuest(access.contextKey, guestId, canViewGuest);
    const resendOnboarding = useResendGuestOnboarding(guestId ?? "");
    const data = guest.data;

    if (!guestId) {
        return null;
    }

    if (!canViewGuest) {
        return (
            <PanelState
                kind="error"
                title="Guest detail access required"
                description="You do not have permission to view this guest's stay details."
            />
        );
    }

    if (guest.isPending || !data) {
        return (
            <PanelState
                kind={guest.isError ? "error" : "loading"}
                title={guest.isError ? "Guest could not be loaded" : "Loading guest"}
                description={
                    guest.isError
                        ? "The guest record is unavailable."
                        : "Fetching contact details and stay history."
                }
                onRetry={guest.isError ? () => void guest.refetch() : undefined}
                isRetrying={guest.isFetching}
            />
        );
    }

    const activeStays = data.stays.filter((stay) => stay.status === "checked_in");
    const currentStay = activeStays.find((stay) => stay.id === data.stay_id) ?? activeStays[0];
    const recent = data.stays
        .filter((stay) => stay.status === "checked_out")
        .sort((first, second) => Date.parse(second.planned_check_in) - Date.parse(first.planned_check_in))
        .slice(0, 5);
    const primaryStay = currentStay ?? recent[0];
    const currentRoom = currentStay?.room_assignments.at(-1)?.room.name;
    const bookingSearch = data.email || data.phone || data.display_name;
    // A link exists only for a stay that has not ended, and only for a guest
    // the server can actually reach.
    const canResendOnboarding =
        access.allowed("update") &&
        Boolean(data.email) &&
        (data.stay_status === "reserved" || data.stay_status === "checked_in");

    return (
        <div className="flex flex-col gap-5">
            {guest.isError ? (
                <PanelState
                    compact
                    kind="error"
                    title="Guest details could not be refreshed"
                    description="Showing the last loaded guest record."
                    onRetry={() => void guest.refetch()}
                    isRetrying={guest.isFetching}
                />
            ) : null}
            <div className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4">
                <div className="flex items-start gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]">
                        <UserRound aria-hidden="true" className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <h3 className="text-lg font-semibold text-[var(--vms-ink)]">
                            {data.display_name}
                        </h3>
                        <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                            Hospitality guest · {data.stays_count} {data.stays_count === 1 ? "stay" : "stays"} at this Site
                        </p>
                    </div>
                    <span className={data.is_active
                        ? "rounded-full bg-[var(--vms-success-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--vms-success)]"
                        : "rounded-full bg-[var(--vms-surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--vms-ink-muted)]"}
                    >
                        {data.is_active ? "Active" : "Inactive"}
                    </span>
                </div>
                <div className="mt-4 flex flex-col gap-2 border-t border-[var(--vms-line)] pt-3 text-sm">
                    {data.email ? (
                        <a className="inline-flex min-h-9 items-center gap-2 text-[var(--vms-ink)] underline-offset-2 hover:underline" href={`mailto:${data.email}`}>
                            <Mail aria-hidden="true" className="size-4 text-[var(--vms-ink-muted)]" />
                            <span className="break-all">{data.email}</span>
                        </a>
                    ) : <span className="text-[var(--vms-ink-muted)]">No email recorded</span>}
                    {data.phone ? (
                        <a className="inline-flex min-h-9 items-center gap-2 text-[var(--vms-ink)] underline-offset-2 hover:underline" href={`tel:${data.phone}`}>
                            <Phone aria-hidden="true" className="size-4 text-[var(--vms-ink-muted)]" />
                            {data.phone}
                        </a>
                    ) : <span className="text-[var(--vms-ink-muted)]">No phone recorded</span>}
                </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                    <dt className="text-xs text-[var(--vms-ink-muted)]">Latest stay</dt>
                    <dd>
                        <GuestStatusBadge status={primaryStay?.status ?? data.stay_status} />
                    </dd>
                </div>
                <div>
                    <dt className="text-xs text-[var(--vms-ink-muted)]">Arrival</dt>
                    <dd>
                        {primaryStay?.planned_check_in ?? data.planned_check_in
                            ? formatDate(primaryStay?.planned_check_in ?? data.planned_check_in, access.siteTimezone)
                            : "—"}
                    </dd>
                </div>
                <div>
                    <dt className="text-xs text-[var(--vms-ink-muted)]">Departure</dt>
                    <dd>
                        {primaryStay?.planned_check_out ?? data.planned_check_out
                            ? formatDate(primaryStay?.planned_check_out ?? data.planned_check_out, access.siteTimezone)
                            : "—"}
                    </dd>
                </div>
                <div>
                    <dt className="text-xs text-[var(--vms-ink-muted)]">Actual check-in</dt>
                    <dd>
                        {primaryStay?.actual_check_in ?? data.actual_check_in
                            ? formatDateTime(primaryStay?.actual_check_in ?? data.actual_check_in, access.siteTimezone)
                            : "—"}
                    </dd>
                </div>
                <div>
                    <dt className="text-xs text-[var(--vms-ink-muted)]">Actual check-out</dt>
                    <dd>
                        {primaryStay?.actual_check_out ?? data.actual_check_out
                            ? formatDateTime(primaryStay?.actual_check_out ?? data.actual_check_out, access.siteTimezone)
                            : "—"}
                    </dd>
                </div>
            </dl>

            {currentStay ? (
                <section className="rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <h4 className="text-sm font-semibold text-[var(--vms-ink)]">Current stay</h4>
                            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                                {currentRoom ? `Room ${currentRoom} · ` : "Room unassigned · "}
                                {formatDate(currentStay.planned_check_in, access.siteTimezone)} → {formatDate(currentStay.planned_check_out, access.siteTimezone)}
                            </p>
                            {currentStay.actual_check_in ? (
                                <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                                    Checked in {formatDateTime(currentStay.actual_check_in, access.siteTimezone)}
                                    {currentStay.is_overstay ? " · Overstay" : ""}
                                </p>
                            ) : null}
                        </div>
                        <GuestStatusBadge status={currentStay.status} />
                    </div>
                </section>
            ) : (
                <section className="rounded-xl border border-dashed border-[var(--vms-line)] p-4">
                    <h4 className="text-sm font-semibold text-[var(--vms-ink)]">Current stay</h4>
                    <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                        This guest is not checked in at the moment.
                    </p>
                </section>
            )}

            <GuestFolioSnapshot
                contextKey={access.contextKey}
                stayId={currentStay?.id ?? null}
                siteTimezone={access.siteTimezone}
                canView={access.allowed("show")}
            />

            <section aria-labelledby="guest-recent-stays-title" className="flex flex-col gap-2">
                <h4 className="text-sm font-semibold text-[var(--vms-ink)]">
                    <span id="guest-recent-stays-title">Recent stays</span>
                </h4>
                {recent.length === 0 ? (
                    <p className="text-sm text-[var(--vms-ink-muted)]">
                        No previous stays recorded at this Site yet.
                    </p>
                ) : (
                    <ul className="flex flex-col divide-y divide-[var(--vms-line)] rounded-lg border border-[var(--vms-line)]">
                        {recent.map((stay) => {
                            const room = stay.room_assignments.at(-1)?.room.name;
                            return (
                                <li
                                    key={stay.id}
                                    className="flex flex-col gap-1 px-3 py-2.5 text-sm"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span>
                                            {formatDate(stay.planned_check_in, access.siteTimezone)} →{" "}
                                            {formatDate(stay.planned_check_out, access.siteTimezone)}
                                        </span>
                                        <GuestStatusBadge status={stay.status} />
                                    </div>
                                    <span className="text-xs text-[var(--vms-ink-muted)]">
                                        {room ? `Room ${room}` : "No room assigned"}
                                    </span>
                                    {access.allowed("show") ? (
                                        <Link
                                            href={`/admin/hospitality/billing/${stay.id}`}
                                            className="mt-1 inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-[var(--vms-action)] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                                        >
                                            View folio <ArrowUpRight aria-hidden="true" className="size-3.5" />
                                        </Link>
                                    ) : null}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            <div className="flex flex-wrap items-center justify-between gap-2">
                {canResendOnboarding ? (
                    <Button
                        type="button"
                        variant="outline"
                        isLoading={resendOnboarding.isPending}
                        onClick={() => resendOnboarding.mutate()}
                    >
                        <Mail className="size-4" aria-hidden />
                        Resend magic link
                    </Button>
                ) : null}
                <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline">
                        <Link href={`/admin/bookings?guest=${encodeURIComponent(bookingSearch)}&guest_name=${encodeURIComponent(data.display_name)}`}>
                            View bookings
                        </Link>
                    </Button>
                    <Button asChild>
                        <Link href={`/admin/hospitality/guests/${data.party_id}`}>
                            Full guest details <ArrowUpRight aria-hidden="true" className="size-4" />
                        </Link>
                    </Button>
                </div>
                <Button type="button" variant="ghost" onClick={onClose}>
                    Close
                </Button>
            </div>
        </div>
    );
}
