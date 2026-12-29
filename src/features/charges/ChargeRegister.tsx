"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/Button";
import {
  DataTable,
  type Column,
  type FilterConfig,
} from "@/components/ui/DataTable";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useSiteAccess } from "@/features/context/use-site-access";
import { formatMoneyWithCode } from "@/lib/currency";
import { formatCalendarDate } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import { useAppStore } from "@/store/app-store";
import { chargesApi, type Schedule } from "./api";

const scheduleStates = [
  { value: "", label: "All statuses" },
  { value: "scheduled", label: "Scheduled" },
  { value: "paid", label: "Paid" },
  { value: "void", label: "Void" },
];

function scheduleTone(status: string) {
  return status === "paid"
    ? "success"
    : status === "void"
      ? "neutral"
      : "warning";
}

export function ChargeRegister() {
  const site = useAppStore((state) => state.selectedSite);
  const access = useSiteAccess();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const canRead = access.allowed("charges.list");
  const query = useQuery({
    queryKey: ["charge-register", access.contextKey, page, status, search],
    queryFn: () =>
      chargesApi.allSchedules(page, status || undefined, search || undefined),
    enabled: !!site?.id && !access.workspace.isError && canRead,
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === access.contextKey &&
      previousQuery.queryKey[3] === status &&
      previousQuery.queryKey[4] === search
        ? previousData
        : undefined,
    retry: false,
  });
  const columns: Column<Schedule>[] = [
    {
      key: "charge",
      header: "Charge",
      minWidth: 170,
      accessor: (schedule) => (
        <Link
          href={`/admin/charges/definitions/${schedule.charge_definition.id}`}
          className="font-semibold underline-offset-4 hover:underline"
        >
          {schedule.charge_definition.name}
        </Link>
      ),
    },
    {
      key: "place",
      header: "Place",
      minWidth: 170,
      accessor: (schedule) => (
        <Link
          href={`/admin/places/${schedule.target_place.id}`}
          className="underline-offset-4 hover:underline"
        >
          {schedule.target_place.name}
        </Link>
      ),
    },
    {
      key: "payer",
      header: "Responsible Party",
      minWidth: 190,
      accessor: (schedule) =>
        schedule.current_responsibility?.responsible_party.display_name ??
        "Unassigned",
    },
    {
      key: "due_date",
      header: "Due",
      minWidth: 120,
      accessor: (schedule) => (
        <span className="whitespace-nowrap">
          {formatCalendarDate(schedule.due_date)}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Billed",
      className: "text-right",
      minWidth: 130,
      accessor: (schedule) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatMoneyWithCode(schedule.amount, schedule.currency)}
        </span>
      ),
    },
    {
      key: "amount_paid",
      header: "Paid",
      className: "text-right",
      minWidth: 130,
      accessor: (schedule) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatMoneyWithCode(schedule.amount_paid, schedule.currency)}
        </span>
      ),
    },
    {
      key: "balance",
      header: "Balance",
      className: "text-right",
      minWidth: 140,
      accessor: (schedule) => (
        <span className="whitespace-nowrap font-semibold tabular-nums">
          {formatMoneyWithCode(schedule.balance, schedule.currency)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      minWidth: 120,
      accessor: (schedule) => (
        <StatusBadge tone={scheduleTone(schedule.status)}>
          {schedule.status === "void"
            ? "Void"
            : schedule.status === "paid"
              ? "Paid"
              : "Scheduled"}
        </StatusBadge>
      ),
    },
    {
      key: "open",
      header: "Action",
      mobileHide: true,
      mobileAction: true,
      className: "text-right",
      minWidth: 110,
      accessor: (schedule) => (
        <Button asChild size="sm" variant="ghost">
          <Link
            href={`/admin/charges/assignments/${schedule.charge_assignment_id}`}
          >
            Open
          </Link>
        </Button>
      ),
    },
  ];

  return (
    <main className="space-y-5 pb-10 text-[var(--vms-ink)]">
      <PageHeader
        eyebrow="Finance"
        title="Charge register"
        description="Review each billed schedule, its Place, responsible Party, due date, payments and remaining balance."
        metadata={
          site ? <span className="text-xs">Site · {site.name}</span> : null
        }
        secondaryActions={
          <Button asChild variant="outline">
            <Link href="/admin/charges">
              <ArrowRight className="h-4 w-4 rotate-180" aria-hidden="true" />
              Charge definitions
            </Link>
          </Button>
        }
      />

      {access.workspace.isError ? (
        <InlineAlert tone="danger" title="Charge access could not be checked">
          {parseApiError(access.workspace.error).message}
        </InlineAlert>
      ) : !access.workspace.isPending && !canRead ? (
        <InlineAlert tone="warning" title="Charge register is restricted">
          Your Site role does not include charge read access.
        </InlineAlert>
      ) : !site ? (
        <InlineAlert tone="warning" title="Select a Site">
          Choose a Site before opening its charge register.
        </InlineAlert>
      ) : (
        <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3 sm:p-4">
          <div className="mb-3 border-b border-[var(--vms-line)] pb-4">
            <div>
              <h2 className="text-base font-semibold">Billed schedules</h2>
              <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                {query.data
                  ? `${query.data.total} schedule${query.data.total === 1 ? "" : "s"} in this Site${status ? ` · ${humanize(status)}` : ""}.`
                  : "Schedules in the selected Site."}
              </p>
            </div>
          </div>
          <DataTable
            data={query.data?.items ?? []}
            columns={columns}
            serverSide
            searchPlaceholder="Search charge, Place or responsible Party"
            initialSearch={search}
            onSearchChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            availableFilters={[
              {
                field: "status",
                label: "Status",
                type: "select",
                options: scheduleStates.filter((state) => state.value),
              },
            ]}
            onFiltersChange={(filters: FilterConfig[]) => {
              const nextStatus = String(
                filters.find((filter) => filter.field === "status")?.value ??
                  "",
              );
              setStatus(nextStatus);
              // A filtered result can be shorter than the current page.
              setPage(1);
            }}
            urlStateKey="charge-schedules"
            pageSize={20}
            currentPage={query.data?.page ?? page}
            total={query.data?.total ?? 0}
            onPageChange={setPage}
            isLoading={query.isPending || access.workspace.isPending}
            isFetching={query.isFetching}
            errorMessage={
              query.isError ? parseApiError(query.error).message : null
            }
            isStale={query.isError && !!query.data}
            onRetry={() => query.refetch()}
            emptyMessage={
              search
                ? "No charge schedules match this search."
                : status
                  ? `No ${
                      scheduleStates
                        .find((state) => state.value === status)
                        ?.label.toLowerCase() ?? "matching"
                    } charge schedules in this Site.`
                  : "No charge schedules have been generated for this Site yet."
            }
            emptyAction={
              !status && access.allowed("charges.create") ? (
                <Button asChild size="sm">
                  <Link href="/admin/charges">
                    Set up charges
                    <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              ) : undefined
            }
            tableLabel="Charge schedules"
            stickyFirstColumn
            scrollHint="Scroll horizontally to compare billed amounts, payments and balances."
            mobileSummary={(schedule) => (
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/charges/definitions/${schedule.charge_definition.id}`}
                      className="font-semibold underline-offset-4 hover:underline"
                    >
                      {schedule.charge_definition.name}
                    </Link>
                    <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                      <Link
                        href={`/admin/places/${schedule.target_place.id}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {schedule.target_place.name}
                      </Link>
                      {" · Due "}
                      {formatCalendarDate(schedule.due_date)}
                    </p>
                  </div>
                  <StatusBadge tone={scheduleTone(schedule.status)}>
                    {humanize(schedule.status)}
                  </StatusBadge>
                </div>
                <p className="text-sm text-[var(--vms-ink-muted)]">
                  {schedule.current_responsibility?.responsible_party
                    .display_name ?? "Unassigned payer"}
                </p>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[var(--vms-line)] pt-2 text-sm">
                  <div className="min-w-0">
                    <dt className="text-xs text-[var(--vms-ink-muted)]">
                      Billed
                    </dt>
                    <dd className="mt-0.5 truncate font-medium tabular-nums">
                      {formatMoneyWithCode(schedule.amount, schedule.currency)}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs text-[var(--vms-ink-muted)]">
                      Paid
                    </dt>
                    <dd className="mt-0.5 truncate font-medium tabular-nums">
                      {formatMoneyWithCode(
                        schedule.amount_paid,
                        schedule.currency,
                      )}
                    </dd>
                  </div>
                  <div className="col-span-2 flex items-center justify-between gap-3 border-t border-[var(--vms-line)] pt-2 font-semibold">
                    <dt>Balance</dt>
                    <dd className="whitespace-nowrap tabular-nums">
                      {formatMoneyWithCode(schedule.balance, schedule.currency)}
                    </dd>
                  </div>
                </dl>
                <Button asChild variant="outline" size="sm">
                  <Link
                    href={`/admin/charges/assignments/${schedule.charge_assignment_id}`}
                  >
                    Open assignment
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            )}
          />
        </section>
      )}
    </main>
  );
}
