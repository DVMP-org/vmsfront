"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { PageHeader } from "@/components/ui/PageHeader";
import PageLoader from "@/components/ui/PageLoader";
import { PanelState } from "@/features/dashboard/DashboardPrimitives";
import { formatDate } from "@/lib/datetime";
import { useHospitalityGuest } from "../queries";
import type { Stay } from "../contracts";
import { useHospitalityAccess } from "../use-hospitality-access";
import { GuestStatusBadge } from "./GuestStatusBadge";
import { GuestDetailsTabs } from "./GuestDetailsTabs";
import { GuestAccountActivityTab, GuestOverviewTab, GuestStaysTab } from "./GuestDetailsPanels";
import { PartyOperationsTab, type PartyOperationSection } from "@/features/party-profile/PartyOperationsTab";

const tabs = [
    { id: "overview", label: "Overview" },
    { id: "stays", label: "Stays & rooms" },
    { id: "account", label: "Account activity" },
    { id: "invitations", label: "Invitations" },
    { id: "movements", label: "Movements" },
    { id: "service-requests", label: "Service requests" },
    { id: "maintenance", label: "Maintenance" },
    { id: "documents", label: "Documents" },
] as const;

type GuestTab = typeof tabs[number]["id"];

function currentStayFor(stays: Stay[], preferredId: string | null) {
    const active = stays.filter((stay) => stay.status === "checked_in");
    return active.find((stay) => stay.id === preferredId) ?? active[0] ?? null;
}

function nextReservationFor(stays: Stay[]) {
    return stays
        .filter((stay) => stay.status === "reserved")
        .sort((first, second) => Date.parse(first.planned_check_in) - Date.parse(second.planned_check_in))[0] ?? null;
}

function tabFromLocation(): GuestTab {
    if (typeof window === "undefined") return "overview";
    const requested = new URL(window.location.href).searchParams.get("tab");
    return tabs.some((tab) => tab.id === requested) ? requested as GuestTab : "overview";
}

function updateGuestQuery(params: Record<string, string | null>) {
    const url = new URL(window.location.href);
    for (const [key, value] of Object.entries(params)) {
        if (value) url.searchParams.set(key, value);
        else url.searchParams.delete(key);
    }
    window.history.pushState({}, "", url);
    window.dispatchEvent(new PopStateEvent("popstate"));
}

export function GuestDetailsScreen({ guestId }: { guestId: string }) {
    const access = useHospitalityAccess();
    const canView = access.allowed("show");
    const guest = useHospitalityGuest(access.contextKey, guestId, canView);
    const [activeTab, setActiveTab] = useState<GuestTab>("overview");
    const [queryStayId, setQueryStayId] = useState<string | null>(null);

    useEffect(() => {
        const sync = () => {
            setActiveTab(tabFromLocation());
            setQueryStayId(new URL(window.location.href).searchParams.get("stay"));
        };
        sync();
        window.addEventListener("popstate", sync);
        return () => window.removeEventListener("popstate", sync);
    }, []);

    const selectTab = (tab: GuestTab) => {
        setActiveTab(tab);
        updateGuestQuery({ tab });
    };

    if (access.isLoading) {
        return <main className="mx-auto w-full max-w-[1440px] pb-10 pt-3 text-[var(--vms-ink)]"><PageLoader message="Loading hospitality permissions…" /></main>;
    }

    if (access.profile.isError) {
        return <main className="mx-auto w-full max-w-[1440px] pb-10 pt-3 text-[var(--vms-ink)]"><InlineAlert tone="danger" title="Could not verify hospitality access" action={<Button variant="outline" size="sm" onClick={() => access.profile.refetch()}>Retry</Button>}>Check your connection or ask an organization administrator for access.</InlineAlert></main>;
    }

    if (!canView) {
        return (
            <main className="mx-auto w-full max-w-[1440px] pb-10 pt-3 text-[var(--vms-ink)]">
                <InlineAlert tone="warning" title="Guest detail access required">
                    You do not have permission to view guest stay details at this Site.
                </InlineAlert>
            </main>
        );
    }

    if (guest.isPending || !guest.data) {
        return (
            <main className="mx-auto w-full max-w-[1440px] pb-10 pt-3 text-[var(--vms-ink)]">
                <PageHeader eyebrow="Hospitality guest" title="Guest details" description="Review a guest profile and stay history." />
                <div className="mt-5 space-y-3">
                    <PanelState
                        kind={guest.isError ? "error" : "loading"}
                        title={guest.isError ? "Guest could not be loaded" : "Loading guest"}
                        description={guest.isError ? "The guest record is unavailable." : "Fetching contact details, stays and account activity."}
                        onRetry={guest.isError ? () => void guest.refetch() : undefined}
                        isRetrying={guest.isFetching}
                    />
                    {guest.isError ? <Button asChild variant="outline"><Link href="/admin/hospitality/guests">Back to guests</Link></Button> : null}
                </div>
            </main>
        );
    }

    const data = guest.data;
    const stays = [...data.stays].sort(
        (first, second) => Date.parse(second.planned_check_in) - Date.parse(first.planned_check_in),
    );
    const currentStay = currentStayFor(stays, data.stay_id);
    const nextReservation = nextReservationFor(stays);
    const selectedFolioStay = stays.find((stay) => stay.id === queryStayId)
        ?? currentStay
        ?? stays.find((stay) => stay.status === "checked_out")
        ?? null;
    const description = [data.email, data.phone].filter(Boolean).join(" · ") || "No contact details recorded.";
    const bookingSearch = data.email || data.phone || data.display_name;
    const bookingHref = `/admin/bookings?guest=${encodeURIComponent(bookingSearch)}&guest_name=${encodeURIComponent(data.display_name)}`;
    const panelId = `guest-details-${guestId}`;

    return (
        <main className="mx-auto w-full max-w-[1440px] pb-10 pt-3 text-[var(--vms-ink)]">
            <PageHeader
                eyebrow="Operations Hub / Hospitality / Guest"
                title={data.display_name}
                description={description}
                secondaryActions={(
                <div className="flex flex-wrap items-center gap-2">
                    <Button asChild variant="outline"><Link href={bookingHref}>View bookings</Link></Button>
                    <Button asChild variant="outline"><Link href="/admin/hospitality/guests">Back to guests</Link></Button>
                </div>
            )}
            />
            <div className="mt-5 space-y-5">
                {guest.isError ? (
                    <PanelState compact kind="error" title="Guest details could not be refreshed" description="Showing the last loaded guest record." onRetry={() => void guest.refetch()} isRetrying={guest.isFetching} />
                ) : null}

                <GuestProfileBanner
                    name={data.display_name}
                    isActive={data.is_active}
                    staysCount={data.stays_count}
                    currentStay={currentStay}
                    nextReservation={nextReservation}
                    siteTimezone={access.siteTimezone}
                />

                <div className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
                    <GuestDetailsTabs<GuestTab>
                        items={tabs}
                        value={activeTab}
                        onChange={selectTab}
                        label="Guest profile sections"
                        panelId={panelId}
                    />
                    <div id={panelId} role="tabpanel" tabIndex={0} aria-labelledby={`${panelId}-tab-${activeTab}`} className="p-4 sm:p-6">
                        {activeTab === "overview" ? (
                            <GuestOverviewTab
                                guest={data}
                                currentStay={currentStay}
                                nextReservation={nextReservation}
                                bookingHref={bookingHref}
                                siteTimezone={access.siteTimezone}
                            />
                        ) : activeTab === "stays" ? (
                            <GuestStaysTab stays={stays} siteTimezone={access.siteTimezone} canView={canView} />
                        ) : activeTab === "account" ? (
                            <GuestAccountActivityTab
                                stays={stays}
                                selectedStay={selectedFolioStay}
                                selectedStayId={selectedFolioStay?.id ?? ""}
                                onStayChange={(id) => {
                                    setQueryStayId(id);
                                    updateGuestQuery({ tab: "account", stay: id });
                                }}
                                contextKey={access.contextKey}
                                siteTimezone={access.siteTimezone}
                                canView={canView}
                                currentStayId={currentStay?.id ?? null}
                            />
                        ) : (
                            <PartyOperationsTab
                                section={activeTab as PartyOperationSection}
                                partyId={data.party_id}
                                partyName={data.display_name}
                                contextKey={access.contextKey}
                                siteId={access.selectedSite?.id ?? null}
                                siteTimezone={access.siteTimezone}
                                domain="hospitality"
                                placeIds={[...new Set(data.stays.flatMap((stay) => stay.room_assignments.map((assignment) => assignment.room.id)))]}
                            />
                        )}
                    </div>
                </div>
            </div>
        </main>
    );
}

function GuestProfileBanner({
    name,
    isActive,
    staysCount,
    currentStay,
    nextReservation,
    siteTimezone,
}: {
    name: string;
    isActive: boolean;
    staysCount: number;
    currentStay: Stay | null;
    nextReservation: Stay | null;
    siteTimezone?: string | null;
}) {
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
    const focusStay = currentStay ?? nextReservation;
    const room = focusStay?.room_assignments.at(-1)?.room.name;

    return (
        <section aria-label="Guest snapshot" className="grid gap-4 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
            <div className="flex min-w-0 items-center gap-4">
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[var(--vms-surface-subtle)] text-lg font-semibold text-[var(--vms-ink)]" aria-hidden="true">
                    {initials || <UserRound className="size-6" />}
                </span>
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-lg font-semibold text-[var(--vms-ink)]">{name}</h2>
                        <span className={isActive ? "rounded-full bg-[var(--vms-success-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--vms-success)]" : "rounded-full bg-[var(--vms-surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--vms-ink-muted)]"}>
                            {isActive ? "Account active" : "Account inactive"}
                        </span>
                    </div>
                    <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                        {currentStay
                            ? `Currently staying${room ? ` in ${room}` : ""} · departs ${formatDate(currentStay.planned_check_out, siteTimezone)} · ${staysCount} ${staysCount === 1 ? "stay" : "stays"} on record`
                            : nextReservation
                                ? `Next arrival ${formatDate(nextReservation.planned_check_in, siteTimezone)}${room ? ` · ${room}` : ""} · ${staysCount} ${staysCount === 1 ? "stay" : "stays"} on record`
                                : `No active stay · ${staysCount} ${staysCount === 1 ? "stay" : "stays"} on record`}
                    </p>
                </div>
            </div>
            <GuestStatusBadge status={focusStay?.status ?? null} />
        </section>
    );
}
