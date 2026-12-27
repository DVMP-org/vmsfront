"use client";

import Link from "next/link";
import { ArrowRight, Building2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { titleCase } from "./contracts";
import { formatOverviewRelativeTime as relativeTime } from "./overview-time";

export interface ResidentialUnitActivityRow {
  id: string;
  name: string;
  building: string;
  residents: string;
  occupancyStatus: "occupied" | "vacant";
  balance: string | null;
  openRequests: number | null;
  updatedAt: string;
}

export function ResidentialUnitActivity({
  rows,
  loading,
  timeZone,
  maintenanceError,
  onRetry,
}: {
  rows: ResidentialUnitActivityRow[];
  loading: boolean;
  timeZone?: string | null;
  maintenanceError: string | null;
  onRetry: () => void;
}) {
  const visibleRows = rows.slice(0, 5);
  const columns: Column<ResidentialUnitActivityRow>[] = [
    {
      key: "name",
      header: "Unit",
      sortable: true,
      minWidth: 190,
      accessor: (row) => (
        <div>
          <strong className="block text-sm">{row.name}</strong>
          <span className="text-xs text-[var(--vms-ink-muted)]">
            {row.building}
          </span>
        </div>
      ),
    },
    {
      key: "residents",
      header: "Resident",
      sortable: true,
      minWidth: 180,
      accessor: (row) => (
        <span className="line-clamp-2 max-w-52 text-sm">{row.residents}</span>
      ),
    },
    {
      key: "occupancyStatus",
      header: "Occupancy",
      sortable: true,
      minWidth: 125,
      accessor: (row) => (
        <StatusBadge
          tone={row.occupancyStatus === "occupied" ? "success" : "neutral"}
        >
          {titleCase(row.occupancyStatus)}
        </StatusBadge>
      ),
    },
    {
      key: "balance",
      header: "Balance",
      minWidth: 145,
      accessor: (row) => (
        <span
          className={
            row.balance
              ? "font-semibold tabular-nums text-[var(--vms-danger)]"
              : "tabular-nums text-[var(--vms-ink-muted)]"
          }
        >
          {row.balance || "No balance"}
        </span>
      ),
    },
    {
      key: "openRequests",
      header: "Open requests",
      sortable: true,
      minWidth: 120,
      accessor: (row) => (
        <span className="tabular-nums">
          {row.openRequests === null ? "—" : row.openRequests}
        </span>
      ),
      responsiveHide: "lg",
    },
    {
      key: "updatedAt",
      header: "Updated",
      sortable: true,
      minWidth: 145,
      accessor: (row) => (
        <span className="whitespace-nowrap text-xs text-[var(--vms-ink-muted)]">
          {relativeTime(row.updatedAt, timeZone)}
        </span>
      ),
      responsiveHide: "xl",
    },
    {
      key: "actions",
      header: "",
      mobileHide: true,
      minWidth: 88,
      accessor: (row) => (
        <Button asChild size="sm" variant="ghost">
          <Link
            href={`/admin/residential/units?unit=${row.id}`}
            aria-label={`Open ${row.name}`}
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      ),
    },
  ];

  return (
    <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--vms-line)] px-4 py-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Building2 className="h-4 w-4" aria-hidden="true" />
            Unit activity
          </h2>
          <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
            Current status, balances and requests by unit.
          </p>
        </div>
        <Button asChild size="sm" variant="ghost">
          <Link href="/admin/residential/units">View all</Link>
        </Button>
      </div>
      {maintenanceError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--vms-line)] px-4 py-3 text-sm text-[var(--vms-danger)]"
        >
          <p>Request counts unavailable: {maintenanceError}</p>
          <Button size="sm" variant="outline" onClick={onRetry}>
            Retry maintenance
          </Button>
        </div>
      ) : null}
      <div className="p-3 sm:p-4">
        <DataTable
          data={visibleRows}
          columns={columns}
          tableLabel="Residential unit activity"
          searchable={false}
          showPagination={false}
          enableViewControls={false}
          isLoading={loading}
          emptyMessage="No units have been created at this property."
          mobileSummary={(row) => (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--vms-ink)]">
                    {row.name}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[var(--vms-ink-muted)]">
                    {row.building}
                  </p>
                </div>
                <StatusBadge tone={row.occupancyStatus === "occupied" ? "success" : "neutral"}>
                  {titleCase(row.occupancyStatus)}
                </StatusBadge>
              </div>
              <p className="text-sm text-[var(--vms-ink-muted)]">
                {row.residents || "No active household"}
              </p>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[var(--vms-line)] pt-3 text-xs">
                <div>
                  <dt className="text-[var(--vms-ink-muted)]">Balance</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[var(--vms-ink)]">
                    {row.balance || "No balance"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--vms-ink-muted)]">Open requests</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[var(--vms-ink)]">
                    {row.openRequests === null ? "Unavailable" : row.openRequests}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[var(--vms-ink-muted)]">Updated</dt>
                  <dd className="mt-0.5 text-[var(--vms-ink)]">
                    {relativeTime(row.updatedAt, timeZone)}
                  </dd>
                </div>
              </dl>
              <div className="border-t border-[var(--vms-line)] pt-2">
                <Button asChild size="sm" variant="outline" className="min-h-11">
                  <Link href={`/admin/residential/units?unit=${row.id}`}>
                    Open unit
                  </Link>
                </Button>
              </div>
            </div>
          )}
        />
        {rows.length > 0 ? (
          <p className="mt-3 text-xs text-[var(--vms-ink-muted)]">
            Showing {visibleRows.length} of {rows.length} units.
          </p>
        ) : null}
      </div>
    </section>
  );
}
