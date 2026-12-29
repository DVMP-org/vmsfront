"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { PageHeader } from "@/components/ui/PageHeader";
import { PanelState } from "@/features/dashboard/DashboardPrimitives";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/datetime";
import { BookingStatusBadge } from "./BookingStatusBadge";
import { BookingActionPanel } from "./detail/BookingActionPanel";
import { BookingActivitySection } from "./detail/BookingActivitySection";
import {
  BookingDetailTabs,
  type BookingDetailTab,
} from "./detail/BookingDetailTabs";
import { BookingFolioSection } from "./detail/BookingFolioSection";
import { BookingOverviewSection } from "./detail/BookingOverviewSection";
import { BookingPaymentsSection } from "./detail/BookingPaymentsSection";
import { BookingRoomsSection } from "./detail/BookingRoomsSection";
import { StayExtensionRequestsPanel } from "@/features/hospitality/StayExtensionRequestsPanel";
import { useStayExtensionRequests } from "@/features/hospitality/queries";
import { useSiteAccess } from "@/features/context/use-site-access";
import type { BookingDetailDto } from "../api-types";
import { useBooking, useBookingPayments } from "../queries";
import { outstandingBalance, paymentStatusView, stayNights } from "../lib";

const TABS: BookingDetailTab[] = [
  { key: "overview", label: "Overview" },
  { key: "rooms", label: "Rooms & charges" },
  { key: "folio", label: "Folio" },
  { key: "payments", label: "Payments" },
  { key: "activity", label: "Activity" },
];

/**
 * One booking, as the place an operator works from.
 *
 * The register answers "which bookings need me"; this answers "what is happening
 * with this one". The tabs keep the four questions apart — who they are, what is
 * held, what is owed, what happened — because a single column of everything is
 * how a desk ends up scrolling past the thing it needed.
 *
 * The aside carries the decisions and the balance. It is sticky from `xl` up and
 * stacks above the tabs below that, which is one surface rather than two.
 */
export function BookingDetailScreen({ bookingId }: { bookingId: string }) {
  const booking = useBooking(bookingId);
  const payments = useBookingPayments(bookingId);
  const siteAccess = useSiteAccess();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const [tab, setTab] = useState("overview");
  const extensionRequests = useStayExtensionRequests(
    booking.data?.site_id ?? "",
    booking.data?.domain === "hospitality" &&
      Boolean(booking.data.hospitality_stay_id) &&
      siteAccess.allowed("hospitality_stays.list"),
    {
      stayId: booking.data?.hospitality_stay_id ?? undefined,
      status: "all",
    },
  );
  useEffect(() => {
    if (requestedTab === "extension-request") setTab(requestedTab);
  }, [requestedTab]);

  if (booking.isPending) {
    return (
      <PanelState
        kind="loading"
        title="Loading booking"
        description="Fetching the arrangement and its trail."
      />
    );
  }

  if (!booking.data) {
    return (
      <PanelState
        kind="error"
        title="Booking could not be loaded"
        description="It may have been removed, or it belongs to another Site."
        onRetry={() => void booking.refetch()}
        isRetrying={booking.isFetching}
        retryLabel="Retry booking"
      />
    );
  }

  const data: BookingDetailDto = booking.data;
  const showExtensionTab = Boolean(
    siteAccess.allowed("hospitality_stays.list") &&
    data.domain === "hospitality" &&
    data.hospitality_stay_id &&
    (extensionRequests.data?.length || requestedTab === "extension-request"),
  );
  const tabs: BookingDetailTab[] = showExtensionTab
    ? [...TABS, { key: "extension-request", label: "Extension request" }]
    : TABS;
  const balance = outstandingBalance(data.total, payments.data ?? []);
  const payment = paymentStatusView(data.financials);
  const nights = stayNights(data.check_in_at, data.check_out_at);
  const heading = data.reference ?? data.requester_name;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        eyebrow="Booking"
        title={heading}
        breadcrumbs={
          <Link
            href="/admin/bookings"
            className="mb-3 inline-flex min-h-9 items-center gap-1 rounded-[var(--vms-radius-control)] px-2 text-xs font-medium text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            <ArrowLeft aria-hidden className="h-3.5 w-3.5" />
            All bookings
          </Link>
        }
        description={
          <>
            {data.requester_name} ·{" "}
            {formatDate(data.check_in_at, siteAccess.siteTimezone)} →{" "}
            {formatDate(data.check_out_at, siteAccess.siteTimezone)}
            {nights !== null
              ? ` · ${nights} ${nights === 1 ? "night" : "nights"}`
              : ""}{" "}
            · {data.guest_count} {data.guest_count === 1 ? "guest" : "guests"}
          </>
        }
        metadata={
          <div className="flex flex-wrap items-center gap-2">
            <BookingStatusBadge status={data.status} />
            <StatusBadge tone={payment.tone}>{payment.label}</StatusBadge>
          </div>
        }
      />

      {booking.isError ? (
        <InlineAlert
          tone="warning"
          title="Booking details could not be refreshed"
          action={
            <Button
              size="sm"
              variant="outline"
              isLoading={booking.isFetching}
              onClick={() => void booking.refetch()}
            >
              Retry
            </Button>
          }
        >
          Showing the last loaded booking details.
        </InlineAlert>
      ) : null}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
        <div className="flex min-w-0 flex-col rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)]">
          <BookingDetailTabs
            tabs={tabs}
            active={tab}
            onChange={setTab}
            label="Booking sections"
          />
          <div
            role="tabpanel"
            // The tab ids are generated inside the tablist, so the panel is
            // labelled by the tab's own accessible name via aria-label instead
            // of duplicating that id derivation here.
            aria-label={tabs.find((entry) => entry.key === tab)?.label}
            className="flex flex-col gap-4 p-4 sm:p-5"
          >
            {tab === "overview" ? (
              <BookingOverviewSection
                booking={data}
                siteTimezone={siteAccess.siteTimezone}
              />
            ) : null}
            {tab === "rooms" ? (
              <BookingRoomsSection
                booking={data}
                siteTimezone={siteAccess.siteTimezone}
              />
            ) : null}
            {tab === "folio" ? (
              <BookingFolioSection
                booking={data}
                siteTimezone={siteAccess.siteTimezone}
              />
            ) : null}
            {tab === "payments" ? (
              <BookingPaymentsSection
                booking={data}
                siteTimezone={siteAccess.siteTimezone}
              />
            ) : null}
            {tab === "activity" ? (
              <BookingActivitySection
                booking={data}
                siteTimezone={siteAccess.siteTimezone}
              />
            ) : null}
            {tab === "extension-request" && data.hospitality_stay_id ? (
              <StayExtensionRequestsPanel
                contextKey={siteAccess.contextKey}
                stayId={data.hospitality_stay_id}
                status="all"
                showEmptyState
                canReview={siteAccess.allowed("hospitality_stays.update")}
              />
            ) : null}
          </div>
        </div>

        <aside className="flex flex-col gap-4 xl:sticky xl:top-4">
          <BookingActionPanel booking={data} balance={balance} />
        </aside>
      </div>
    </div>
  );
}
