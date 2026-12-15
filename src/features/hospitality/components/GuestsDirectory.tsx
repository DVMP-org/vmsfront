"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import {
    DataTable,
    type Column,
    type FilterConfig,
} from "@/components/ui/DataTable";
import { Drawer } from "@/components/ui/Drawer";
import { formatDate } from "@/lib/datetime";
import { HospitalityAdminPage } from "../HospitalityAdminPage";
import type { GuestSummary, StayStatus } from "../contracts";
import { useHospitalityGuests } from "../queries";
import { useHospitalityAccess } from "../use-hospitality-access";
import { GuestQuickViewDrawer } from "./GuestQuickViewDrawer";
import { GuestStatusBadge } from "./GuestStatusBadge";

const PAGE_SIZE = 20;

const STATUS_OPTIONS: Array<{ value: StayStatus; label: string }> = [
    { value: "reserved", label: "Reserved" },
    { value: "checked_in", label: "Checked in" },
    { value: "checked_out", label: "Checked out" },
    { value: "cancelled", label: "Cancelled" },
    { value: "no_show", label: "No show" },
];

/**
 * Everyone who has stayed, or is due to stay, at this Site.
 *
 * One row per person, not per stay: a returning guest is the same person, and
 * the directory's job is to answer "who is this and when were they here?".
 * Opening a row is a drawer for the common questions; the guest keeps a full
 * address for the work that needs the whole history.
 */
export function GuestsDirectory() {
    const access = useHospitalityAccess();
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [openGuestId, setOpenGuestId] = useState<string | null>(null);

    const list = useHospitalityGuests(access.contextKey, {
        page,
        page_size: PAGE_SIZE,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(status ? { status } : {}),
    }, Boolean(access.organization?.id && access.allowed("list")));
    const guests = list.data?.items ?? [];

    const filters: FilterConfig[] = status
        ? [{ field: "status", operator: "eq", value: status }]
        : [];

    const columns: Column<GuestSummary>[] = [
        {
            key: "guest",
            header: "Guest",
            minWidth: 150,
            accessor: (guest) => (
                <Link
                    href={`/admin/hospitality/guests/${guest.party_id}`}
                    className="font-medium text-[var(--vms-ink)] underline-offset-2 hover:underline"
                >
                    {guest.display_name}
                </Link>
            ),
        },
        {
            key: "email",
            header: "Email",
            minWidth: 180,
            accessor: (guest) => guest.email || <span className="text-[var(--vms-ink-muted)]">—</span>,
        },
        {
            key: "phone",
            header: "Phone",
            minWidth: 130,
            accessor: (guest) => guest.phone || <span className="text-[var(--vms-ink-muted)]">—</span>,
        },
        {
            key: "account",
            header: "Guest account",
            minWidth: 108,
            accessor: (guest) => (
                <span className={guest.is_active
                    ? "inline-flex items-center rounded-full bg-[var(--vms-success-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--vms-success)]"
                    : "inline-flex items-center rounded-full bg-[var(--vms-surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--vms-ink-muted)]"}
                >
                    {guest.is_active ? "Active" : "Inactive"}
                </span>
            ),
        },
        {
            key: "stays",
            header: "Stays",
            minWidth: 64,
            accessor: (guest) => (
                <span className="tabular-nums">{guest.stays_count}</span>
            ),
        },
        {
            key: "stay_status",
            header: "Current stay",
            minWidth: 115,
            accessor: (guest) => (
                <GuestStatusBadge status={guest.stay_status} />
            ),
        },
        {
            key: "stay_dates",
            header: "Stay dates",
            minWidth: 210,
            accessor: (guest) => (
                <div className="flex flex-col gap-0.5 text-[11px] text-[var(--vms-ink-muted)]">
                    {guest.planned_check_in ? (
                        <span className="whitespace-nowrap text-[11px] text-[var(--vms-ink-muted)]">
                            {formatDate(guest.planned_check_in, access.siteTimezone)}
                            {guest.planned_check_out
                                ? ` → ${formatDate(guest.planned_check_out, access.siteTimezone)}`
                                : ""}
                        </span>
                    ) : null}
                    {guest.actual_check_in ? (
                        <span>Arrived {formatDate(guest.actual_check_in, access.siteTimezone)}</span>
                    ) : guest.actual_check_out ? (
                        <span>Departed {formatDate(guest.actual_check_out, access.siteTimezone)}</span>
                    ) : null}
                </div>
            ),
        },
        {
            key: "open",
            header: "",
            minWidth: 100,
            mobileHide: true,
            mobileAction: true,
            accessor: (guest) => (
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setOpenGuestId(guest.party_id)}
                    aria-label={`Open the guest record for ${guest.display_name}`}
                >
                    Guest snapshot
                </Button>
            ),
        },
    ];

    return (
        <HospitalityAdminPage
            access={access}
            title="Guests"
            description="People who have stayed, or are due to stay, at this Site. Open a guest for contact details and every stay on record."
        >
            <DataTable
                data={guests}
                columns={columns}
                enableCardView={false}
                initialDensity="compact"
                getRowId={(guest) => guest.party_id}
                tableLabel="Site guests"
                searchPlaceholder="Search by name, email or phone"
                serverSide
                total={list.data?.total ?? 0}
                currentPage={list.data?.page ?? page}
                onPageChange={setPage}
                pageSize={PAGE_SIZE}
                pageSizeOptions={[PAGE_SIZE]}
                onSearchChange={(value) => {
                    setSearch(value);
                    setPage(1);
                }}
                disableClientSideFiltering
                disableClientSideSorting
                availableFilters={[
                    {
                        field: "status",
                        label: "Latest stay",
                        type: "select",
                        options: STATUS_OPTIONS,
                    },
                ]}
                initialFilters={filters}
                onFiltersChange={(next) => {
                    const selected = next.find((filter) => filter.field === "status");
                    setStatus(
                        typeof selected?.value === "string" ? selected.value : "",
                    );
                    setPage(1);
                }}
                isLoading={list.isPending}
                isFetching={list.isFetching}
                isStale={list.isError && Boolean(list.data)}
                errorMessage={
                    list.isError && guests.length === 0
                        ? "Guests could not be loaded."
                        : null
                }
                onRetry={() => void list.refetch()}
                emptyMessage={
                    list.isError
                        ? "Guest records are unavailable until the request succeeds."
                        : "No guest stays recorded at this Site yet. Guests appear here when a Hospitality stay is created."
                }
                mobileSummary={(guest) => (
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-3">
                            <span className="font-medium">{guest.display_name}</span>
                            <GuestStatusBadge status={guest.stay_status} />
                        </div>
                        <span className="text-xs text-[var(--vms-ink-muted)]">
                            {guest.email || "No email recorded"}
                        </span>
                        <span className="text-xs text-[var(--vms-ink-muted)]">
                            {guest.phone || "No phone recorded"}
                        </span>
                        <span className="text-xs text-[var(--vms-ink-muted)]">
                            {guest.stays_count} {guest.stays_count === 1 ? "stay" : "stays"} on record
                        </span>
                        {guest.planned_check_in ? (
                            <span className="text-xs text-[var(--vms-ink-muted)]">
                                <span className="font-medium text-[var(--vms-ink)]">
                                    Latest stay ·{" "}
                                </span>
                                {formatDate(guest.planned_check_in, access.siteTimezone)}
                                {guest.planned_check_out
                                    ? ` → ${formatDate(guest.planned_check_out, access.siteTimezone)}`
                                    : ""}
                            </span>
                        ) : null}
                        {guest.actual_check_in ? (
                            <span className="text-xs text-[var(--vms-ink-muted)]">
                                Checked in {formatDate(guest.actual_check_in, access.siteTimezone)}
                            </span>
                        ) : null}
                        {guest.actual_check_out ? (
                            <span className="text-xs text-[var(--vms-ink-muted)]">
                                Checked out {formatDate(guest.actual_check_out, access.siteTimezone)}
                            </span>
                        ) : null}
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setOpenGuestId(guest.party_id)}
                        >
                            Guest snapshot
                        </Button>
                    </div>
                )}
            />

            <Drawer
                isOpen={Boolean(openGuestId)}
                onClose={() => setOpenGuestId(null)}
                title="Guest snapshot"
                description="Current stay activity, folio spend, contact details, and stay history."
            >
                <GuestQuickViewDrawer
                    guestId={openGuestId}
                    onClose={() => setOpenGuestId(null)}
                />
            </Drawer>
        </HospitalityAdminPage>
    );
}
