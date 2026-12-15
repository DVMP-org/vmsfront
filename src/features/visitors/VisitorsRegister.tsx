"use client";

import { useEffect, useMemo, useState } from "react";
import { Eye } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  DataTable,
  type Column,
  type FilterConfig,
} from "@/components/ui/DataTable";
import { VisitorDetailDrawer } from "./VisitorDetailDrawer";
import { parseApiError } from "@/lib/error-utils";
import { formatDateTime } from "@/lib/datetime";
import { useWorkspaceContext } from "@/features/context/use-workspace-context";
import { useAppStore } from "@/store/app-store";

import {
  toVisitorRow,
  visitorFilters,
  visitorStatusLabel,
  visitorStatusVariant,
  type VisitorRow,
} from "./lib";
import { useVisitors } from "./queries";

/**
 * Every visitor at the selected property, one row each.
 *
 * Visitors are a Site concern, not a residential one: a commercial tenant
 * receives guests at its suite and a hotel receives them at a room, so all four
 * domains mount this same register inside their own shell. Opening a row shows
 * that visitor's journey and scans.
 */
export function VisitorsRegister({
  siteId: siteIdOverride,
  tableLabel = "Visitor register",
}: {
  /** Defaults to the Site chosen in the header picker. */
  siteId?: string | null;
  tableLabel?: string;
}) {
  const storedSite = useAppStore((state) => state.selectedSite);
  const siteId = siteIdOverride ?? storedSite?.id;
  const workspace = useWorkspaceContext();
  const siteTimezone = workspace.data?.site_timezone ?? null;
  const [active, setActive] = useState<{
    invitationId: string;
    guestId: string;
    visitorStatus: string;
    authorizationStatus: string;
  } | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<FilterConfig[]>([]);
  const [sort, setSort] = useState<string | null>(null);
  const status = filters.find((filter) => filter.field === "status")?.value;

  useEffect(() => {
    setPage(1);
  }, [siteId]);

  const visitors = useVisitors(siteId, {
    page,
    page_size: pageSize,
    search: search || undefined,
    status: status ? String(status) : undefined,
    sort: sort ?? undefined,
  });

  useEffect(() => {
    const totalPages = visitors.data?.total_pages;
    if (totalPages === undefined || page <= totalPages) return;
    setPage(Math.max(1, totalPages));
  }, [page, visitors.data?.total_pages]);

  const rows = useMemo(
    () => (visitors.data?.items ?? []).map(toVisitorRow),
    [visitors.data?.items],
  );

  const columns: Column<VisitorRow>[] = [
    {
      key: "guestName",
      header: "Visitor",
      sortable: true,
      minWidth: 190,
      accessor: (row) => (
        <div>
          <span className="block font-semibold">{row.guestName}</span>
          <span className="block font-mono text-xs text-[var(--vms-ink-muted)]">
            {row.visitorId}
          </span>
        </div>
      ),
    },
    { key: "host", header: "Host", sortable: true, minWidth: 170 },
    {
      key: "destination",
      header: "Destination",
      sortable: true,
      minWidth: 170,
    },
    {
      key: "validTo",
      header: "Valid until",
      sortable: true,
      minWidth: 150,
      accessor: (row) => formatDateTime(row.validTo, siteTimezone),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      minWidth: 130,
      accessor: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge variant={visitorStatusVariant(row.status)}>
            {visitorStatusLabel(row)}
          </Badge>
          {row.authorizationStatus === "revoked" ? (
            <Badge variant="danger">Access revoked</Badge>
          ) : null}
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      mobileHide: true,
      minWidth: 88,
      accessor: (row) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() =>
            setActive({
              invitationId: row.invitationId,
              guestId: row.guestId,
              visitorStatus: row.status,
              authorizationStatus: row.authorizationStatus,
            })
          }
        >
          Open
          <Eye className="h-3.5 w-3.5" aria-hidden />
        </Button>
      ),
    },
  ];

  return (
    <>
      <DataTable
        data={rows}
        columns={columns}
        serverSide
        total={visitors.data?.total ?? 0}
        currentPage={visitors.data?.page ?? page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        onSearchChange={setSearch}
        onFiltersChange={setFilters}
        onSortChange={setSort}
        disableClientSideSorting
        tableLabel={tableLabel}
        searchPlaceholder="Search visitors, invitation codes, hosts or places"
        availableFilters={visitorFilters}
        isLoading={visitors.isPending}
        isFetching={visitors.isFetching}
        isStale={visitors.isError && !!visitors.data}
        errorMessage={
          visitors.isError && !visitors.data
            ? parseApiError(visitors.error).message
            : null
        }
        onRetry={() => visitors.refetch()}
        emptyMessage="No visitors have been invited to this property."
        mobileSummary={(row) => (
          <button
            type="button"
            className="w-full space-y-2 text-left"
            onClick={() =>
              setActive({
                invitationId: row.invitationId,
                guestId: row.guestId,
                visitorStatus: row.status,
                authorizationStatus: row.authorizationStatus,
              })
            }
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{row.guestName}</p>
                <p className="font-mono text-xs text-[var(--vms-ink-muted)]">
                  {row.visitorId}
                </p>
              </div>
              <span className="flex flex-col items-end gap-1.5">
                <Badge variant={visitorStatusVariant(row.status)}>
                  {visitorStatusLabel(row)}
                </Badge>
                {row.authorizationStatus === "revoked" ? (
                  <Badge variant="danger">Access revoked</Badge>
                ) : null}
              </span>
            </div>
            <p className="text-sm">Host: {row.host}</p>
            <p className="text-sm">Destination: {row.destination}</p>
            <p className="text-xs text-[var(--vms-ink-muted)]">
              Valid until {formatDateTime(row.validTo, siteTimezone)}
            </p>
          </button>
        )}
      />

      <VisitorDetailDrawer
        invitationId={active?.invitationId ?? null}
        guestId={active?.guestId ?? null}
        visitorStatus={active?.visitorStatus ?? "pending"}
        authorizationStatus={active?.authorizationStatus ?? "pending"}
        siteTimezone={siteTimezone}
        onClose={() => setActive(null)}
      />
    </>
  );
}
