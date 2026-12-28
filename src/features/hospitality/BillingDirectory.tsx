"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { formatMoneyWithCode } from "@/lib/currency";
import { formatDate } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import { HospitalityAdminPage, StatusPill } from "./HospitalityAdminPage";
import type { BillingStay } from "./contracts";
import { useBillingStays } from "./queries";
import { useHospitalityAccess } from "./use-hospitality-access";

export function BillingDirectory() {
  const access = useHospitalityAccess();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<"checked_in" | "checked_out">(
    "checked_in",
  );
  const stays = useBillingStays(
    access.contextKey,
    page,
    status,
    !!access.organization?.id &&
      access.allowed("list") &&
      access.allowed("show"),
  );
  const columns: Column<BillingStay>[] = [
    {
      key: "guest",
      header: "Guest",
      minWidth: 190,
      accessor: (stay) => (
        <div className="min-w-0">
          <span className="block font-semibold">
            {stay.guests.find((guest) => guest.role === "primary")?.party
              .display_name ||
              stay.guests[0]?.party.display_name ||
              "Guest not recorded"}
          </span>
          <span className="block text-xs text-[var(--vms-ink-muted)]">
            {stay.guests.length} {stay.guests.length === 1 ? "guest" : "guests"}
          </span>
        </div>
      ),
    },
    {
      key: "room",
      header: "Room",
      minWidth: 130,
      accessor: (stay) =>
        stay.room_assignments.at(-1)?.room.name || "No room assigned",
    },
    {
      key: "stay",
      header: "Stay",
      minWidth: 190,
      accessor: (stay) => (
        <span className="whitespace-nowrap">
          {formatDate(stay.planned_check_in, access.siteTimezone)} –{" "}
          {formatDate(stay.planned_check_out, access.siteTimezone)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Stay state",
      minWidth: 120,
      accessor: (stay) => (
        <StatusPill tone={stay.status === "checked_in" ? "info" : "neutral"}>
          {humanize(stay.status)}
        </StatusPill>
      ),
    },
    {
      key: "balance",
      header: "Balance",
      minWidth: 150,
      accessor: (stay) => (
        <span className="whitespace-nowrap font-semibold tabular-nums">
          {stay.folio_summary
            ? formatMoneyWithCode(
                stay.folio_summary.balance,
                stay.folio_summary.currency,
              )
            : "—"}
        </span>
      ),
    },
    {
      key: "total",
      header: "Charges",
      minWidth: 140,
      responsiveHide: "lg",
      accessor: (stay) =>
        stay.folio_summary
          ? formatMoneyWithCode(
              stay.folio_summary.total,
              stay.folio_summary.currency,
            )
          : "—",
    },
    {
      key: "paid",
      header: "Paid",
      minWidth: 140,
      responsiveHide: "lg",
      accessor: (stay) =>
        stay.folio_summary
          ? formatMoneyWithCode(
              stay.folio_summary.paid,
              stay.folio_summary.currency,
            )
          : "—",
    },
    {
      key: "folio_status",
      header: "Folio state",
      minWidth: 120,
      accessor: (stay) =>
        stay.folio_summary ? (
          <StatusPill
            tone={
              stay.folio_summary.status === "settled"
                ? "success"
                : stay.folio_summary.status === "void"
                  ? "danger"
                  : "warning"
            }
          >
            {humanize(stay.folio_summary.status)}
          </StatusPill>
        ) : (
          <span className="text-[var(--vms-ink-muted)]">No folio</span>
        ),
    },
    {
      key: "action",
      header: "Folio",
      minWidth: 130,
      mobileHide: true,
      mobileAction: true,
      accessor: (stay) => (
        <Button asChild variant="outline" size="sm">
          <Link href={`/admin/hospitality/billing/${stay.id}`}>
            {stay.folio_summary ? "View folio" : "Open folio"}
          </Link>
        </Button>
      ),
    },
  ];

  return (
    <HospitalityAdminPage
      access={access}
      title="Guest billing"
      description="Compare guest folio balances, then open a stay to review charges and payments."
    >
      {!access.isLoading && !access.allowed("show") ? (
        <InlineAlert tone="warning" title="Folio access required">
          You need permission to view stay folios and balances.
        </InlineAlert>
      ) : (
        <div className="space-y-4">
          <div className="max-w-56">
            <Field id="billing-stay-status" label="Stay state">
              {(control) => (
                <select
                  {...control}
                  className={fieldControlClassName}
                  value={status}
                  onChange={(event) => {
                    setStatus(
                      event.target.value as "checked_in" | "checked_out",
                    );
                    setPage(1);
                  }}
                >
                  <option value="checked_in">In-house</option>
                  <option value="checked_out">Checked out</option>
                </select>
              )}
            </Field>
          </div>
          <DataTable
            data={stays.data?.items ?? []}
            columns={columns}
            tableLabel="Guest folios"
            stickyFirstColumn
            searchable={false}
            serverSide
            pageSize={10}
            total={stays.data?.total ?? 0}
            currentPage={stays.data?.page ?? page}
            onPageChange={setPage}
            isLoading={stays.isPending && !stays.data}
            isFetching={stays.isFetching}
            errorMessage={
              stays.isError ? parseApiError(stays.error).message : null
            }
            isStale={stays.isError && !!stays.data}
            onRetry={() => void stays.refetch()}
            emptyMessage={
              status === "checked_in"
                ? "No guests are checked in. Check in a reservation to open its folio."
                : "No guests have checked out yet."
            }
            mobileSummary={(stay) => (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <strong>
                    {stay.guests.find((guest) => guest.role === "primary")
                      ?.party.display_name ||
                      stay.guests[0]?.party.display_name ||
                      "Guest not recorded"}
                  </strong>
                  <StatusPill
                    tone={stay.status === "checked_in" ? "info" : "neutral"}
                  >
                    {humanize(stay.status)}
                  </StatusPill>
                </div>
                <p className="text-xs text-[var(--vms-ink-muted)]">
                  {stay.room_assignments.at(-1)?.room.name ||
                    "No room assigned"}{" "}
                  · {formatDate(stay.planned_check_in, access.siteTimezone)} –{" "}
                  {formatDate(stay.planned_check_out, access.siteTimezone)}
                </p>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="block text-xs text-[var(--vms-ink-muted)]">
                      Balance
                    </span>
                    <strong className="tabular-nums">
                      {stay.folio_summary
                        ? formatMoneyWithCode(
                            stay.folio_summary.balance,
                            stay.folio_summary.currency,
                          )
                        : "—"}
                    </strong>
                  </div>
                  {stay.folio_summary ? (
                    <StatusPill
                      tone={
                        stay.folio_summary.status === "settled"
                          ? "success"
                          : stay.folio_summary.status === "void"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {humanize(stay.folio_summary.status)}
                    </StatusPill>
                  ) : (
                    <span className="text-xs text-[var(--vms-ink-muted)]">
                      No folio
                    </span>
                  )}
                </div>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="min-h-11"
                >
                  <Link href={`/admin/hospitality/billing/${stay.id}`}>
                    {stay.folio_summary ? "View folio" : "Open folio"}
                  </Link>
                </Button>
              </div>
            )}
          />
        </div>
      )}
    </HospitalityAdminPage>
  );
}
