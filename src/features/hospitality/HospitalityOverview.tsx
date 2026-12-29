"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useAppStore } from "@/store/app-store";
import { useAuthStore } from "@/store/auth-store";
import { adminService } from "@/services/admin-service";
import { hasAdminPermission } from "@/lib/permissions";
import { parseApiError } from "@/lib/error-utils";
import { FacetItem, FacetPicker } from "@/components/facets/FacetPicker";
import { Button } from "@/components/ui/Button";
import {
  DataTable,
  type BulkAction,
  type Column,
} from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDateTime } from "@/lib/datetime";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { OperationsInsightRow } from "@/features/dashboard/OperationsInsightRow";
import { ReportPanel } from "@/features/dashboard/DashboardPrimitives";
import { PluginDashboardSlot } from "@/features/plugin-contributions/PluginDashboardSlot";
import { contextApi } from "@/features/context/api";
import { hospitalityApi } from "@/features/hospitality/api";
import { HospitalityMetricStrip } from "@/features/hospitality/HospitalityMetricStrip";
import { HotelArrivalsPanel } from "@/features/hospitality/HotelArrivalsPanel";
import { RoomReadinessPanel } from "@/features/hospitality/RoomReadinessPanel";
import { StayReviewDrawer } from "@/features/hospitality/StayReviewDrawer";
import { StayStatusBadge } from "@/features/hospitality/components/StayStatusBadge";
import { useHospitalitySiteRooms } from "@/features/hospitality/queries";
import {
  guestName,
  Stay,
  type StayStatus,
} from "@/features/hospitality/contracts";
import { titleCase } from "@/lib/strings";
import PageLoader from "@/components/ui/PageLoader";

type StayStatusFilter = "" | StayStatus;

const STAY_STATUS_VALUES: readonly StayStatus[] = [
  "reserved",
  "checked_in",
  "checked_out",
  "cancelled",
  "no_show",
];

function parseStayStatus(value: string | null): StayStatusFilter {
  return STAY_STATUS_VALUES.includes(value as StayStatus)
    ? (value as StayStatus)
    : "";
}

const STAY_STATUS_QUERY_CONFIG = {
  stay_status: {
    defaultValue: "",
    deserialize: parseStayStatus,
  },
  "list.hospitality-stays.page": { defaultValue: 1 },
};

const RoomOperationsAnalytics = dynamic(
  () =>
    import("@/features/hospitality/RoomOperationsAnalytics").then(
      (module) => module.RoomOperationsAnalytics,
    ),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-label="Loading room operations chart"
        className="mt-4 min-h-64 animate-pulse rounded-[var(--vms-radius-surface)] bg-[var(--vms-surface-subtle)] motion-reduce:animate-none"
      />
    ),
  },
);

export default function HospitalityOverview() {
  const organization = useAppStore((s) => s.organization);
  const selectedSite = useAppStore((s) => s.selectedSite);
  const user = useAuthStore((s) => s.user);
  const context = `${organization?.id}:${selectedSite?.id}:${user?.id}`;
  return (
    <HospitalityWorkspace
      key={context}
      context={context}
      enabled={!!organization?.id && !!user?.id}
      propertyId={selectedSite?.id}
      propertyName={selectedSite?.name}
    />
  );
}
function HospitalityWorkspace({
  context,
  enabled,
  propertyId,
  propertyName,
}: {
  context: string;
  enabled: boolean;
  propertyId?: string;
  propertyName?: string;
}) {
  const router = useRouter();
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const { initializeFromUrl, syncToUrl, searchParams } = useUrlQuerySync({
    config: STAY_STATUS_QUERY_CONFIG,
  });
  const [status, setStatus] = useState<StayStatusFilter>(() =>
    initializeFromUrl("stay_status"),
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (typeof window === "undefined") return;
    const stayId = new URLSearchParams(window.location.search).get("stay");
    if (stayId) setSelected(stayId);
  }, []);
  useEffect(() => {
    setStatus(parseStayStatus(searchParams.get("stay_status")));
  }, [searchParams]);
  const profile = useQuery({
    queryKey: ["hospitality-profile", context],
    queryFn: async () => (await adminService.getAdminProfile()).data,
    enabled,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const allowed = (action: string) =>
    profile.isFetchedAfterMount &&
    !profile.isError &&
    hasAdminPermission(profile.data, `hospitality_stays.${action}`);
  const canListStays = allowed("list") && allowed("show");
  const list = useQuery({
    queryKey: ["hospitality", context, "list", page, status],
    queryFn: () => hospitalityApi.list(page, status),
    enabled: canListStays,
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === context &&
      previousQuery.queryKey[4] === status
        ? previousData
        : undefined,
  });
  const reserved = useQuery({
    queryKey: ["hospitality", context, "list", 1, "reserved"],
    queryFn: () => hospitalityApi.list(1, "reserved"),
    enabled: canListStays,
  });
  const checkedIn = useQuery({
    queryKey: ["hospitality", context, "list", 1, "checked_in"],
    queryFn: () => hospitalityApi.list(1, "checked_in"),
    enabled: canListStays,
  });
  const dailyFlow = useQuery({
    queryKey: ["hospitality", context, "daily-flow"],
    queryFn: hospitalityApi.dailyFlow,
    enabled: allowed("list"),
  });
  const detail = useQuery({
    queryKey: ["hospitality", context, "detail", selected],
    queryFn: () => hospitalityApi.get(selected!),
    enabled: !!selected && allowed("show"),
  });
  const rooms = useHospitalitySiteRooms(context, allowed("list"));
  const workspaceContext = useQuery({
    queryKey: ["hospitality", context, "workspace-context", propertyId],
    queryFn: () => contextApi.workspace(propertyId!),
    enabled: enabled && !!propertyId && allowed("list"),
    retry: false,
  });
  const changed = async (stay: Stay, message: string) => {
    setNotice(message);
    client.setQueryData(["hospitality", context, "detail", stay.id], stay);
    await client.invalidateQueries({ queryKey: ["hospitality", context] });
  };
  const closeStay = () => {
    setSelected(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has("stay")) {
      url.searchParams.delete("stay");
      router.replace(`${url.pathname}${url.search}${url.hash}`, {
        scroll: false,
      });
    }
  };
  if (!enabled || profile.isPending || !profile.isFetchedAfterMount)
    return (
      <main className="w-full pb-10 pt-3 text-[var(--vms-ink)]">
        <PageLoader message="Loading hospitality permissions…" />
      </main>
    );
  if (profile.isError)
    return (
      <div
        role="alert"
        className="rounded-[var(--vms-radius-surface)] border border-[color-mix(in_srgb,var(--vms-danger)_35%,white)] bg-[var(--vms-danger-subtle)] p-5 text-sm text-[var(--vms-ink)]"
      >
        <p>Could not verify your hospitality permissions.</p>
        <Button
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => profile.refetch()}
        >
          Retry
        </Button>
      </div>
    );
  if (!allowed("list"))
    return (
      <p role="alert">You do not have permission to view hospitality stays.</p>
    );
  const stayColumns: Column<Stay>[] = [
    {
      key: "guest",
      header: "Guest",
      sortable: true,
      accessor: (stay) => (
        <div className="min-w-0">
          <strong className="block truncate text-sm">{guestName(stay)}</strong>
          <span className="text-xs text-[var(--vms-ink-muted)]">
            {stay.guests.length} guest{stay.guests.length === 1 ? "" : "s"}
          </span>
        </div>
      ),
    },
    {
      key: "planned_check_in",
      header: "Stay",
      sortable: true,
      accessor: (stay) => (
        <span className="text-sm">
          {formatDateTime(
            stay.planned_check_in,
            workspaceContext.data?.site_timezone,
          )}{" "}
          →{" "}
          {formatDateTime(
            stay.planned_check_out,
            workspaceContext.data?.site_timezone,
          )}
        </span>
      ),
    },
    {
      key: "room",
      header: "Room",
      sortable: true,
      accessor: (stay) => (
        <span className="text-sm text-[var(--vms-ink-muted)]">
          {stay.room_assignments.at(-1)?.room.name || "Unassigned"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      accessor: (stay) =>
        stay.is_overstay ? (
          <span className="inline-flex rounded-full border border-[color-mix(in_srgb,var(--vms-danger)_35%,white)] bg-[var(--vms-danger-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--vms-danger)]">
            Overstay · access expired
          </span>
        ) : (
          <StayStatusBadge status={stay.status} />
        ),
    },
    {
      key: "actions",
      header: "",
      mobileHide: true,
      accessor: (stay) => (
        <Button
          variant="ghost"
          size="sm"
          disabled={!allowed("show")}
          aria-label={`Review stay for ${guestName(stay)}`}
          onClick={() => {
            setSelected(stay.id);
            setNotice("");
          }}
        >
          Review stay
        </Button>
      ),
    },
  ];
  const stayBulkActions: BulkAction[] = [
    {
      label: "Export selected",
      icon: Download,
      onClick: (ids) => {
        const selectedStays =
          list.data?.items.filter((stay) => ids.includes(stay.id)) ?? [];
        const rows = [
          ["Guest", "Hotel arrival", "Hotel departure", "Room", "Status"],
          ...selectedStays.map((stay) => [
            guestName(stay),
            new Date(stay.planned_check_in).toISOString(),
            new Date(stay.planned_check_out).toISOString(),
            stay.room_assignments.at(-1)?.room.name || "",
            titleCase(stay.status),
          ]),
        ];
        const csv = rows
          .map((row) =>
            row
              .map((value) => `"${String(value).replaceAll('"', '""')}"`)
              .join(","),
          )
          .join("\n");
        const url = URL.createObjectURL(
          new Blob([csv], { type: "text/csv;charset=utf-8" }),
        );
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = "hospitality-stays.csv";
        anchor.click();
        URL.revokeObjectURL(url);
      },
    },
  ];
  return (
    <main className="w-full pb-10 pt-3 text-[var(--vms-ink)]">
      <PageHeader
        eyebrow="Operations Hub / Hospitality"
        title="Hotel operations"
        description={
          propertyName
            ? `Manage ${propertyName}, its people, room assignments, stays and guest arrivals.`
            : "Manage the selected Site, its people, room assignments, stays and guest arrivals."
        }
      />

      <div className="mt-5">
        <HospitalityMetricStrip
          rooms={rooms.data ?? []}
          reservedCount={canListStays ? (reserved.data?.total ?? 0) : 0}
          checkedInCount={canListStays ? (checkedIn.data?.total ?? 0) : 0}
          arrivalsToday={dailyFlow.data?.arrivals ?? 0}
          departuresToday={dailyFlow.data?.departures ?? 0}
          dailyFlowLoading={dailyFlow.isPending}
          dailyFlowError={dailyFlow.isError}
          roomsLoading={rooms.isPending}
          roomsError={rooms.isError}
          staysLoading={canListStays && reserved.isPending}
          staysError={!canListStays || reserved.isError}
          checkedInLoading={canListStays && checkedIn.isPending}
          checkedInError={!canListStays || checkedIn.isError}
        />
      </div>
      <div className="mt-4">
        <PluginDashboardSlot
          slot="site.dashboard.after_metrics"
          domain="hospitality"
        />
      </div>
      <div className="mt-4">
        <OperationsInsightRow
          useCase="hospitality"
          propertyName={propertyName || "this Site"}
        />
      </div>
      <div className="mt-4">
        <PluginDashboardSlot
          slot="site.dashboard.after_insights"
          domain="hospitality"
        />
      </div>
      {notice && (
        <p
          role="status"
          className="mt-4 rounded-[var(--vms-radius-control)] border border-[color-mix(in_srgb,var(--vms-success)_28%,white)] bg-[var(--vms-success-subtle)] px-4 py-3 text-sm text-[var(--vms-success)]"
        >
          {notice}
        </p>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <HotelArrivalsPanel
          siteTimezone={workspaceContext.data?.site_timezone}
          authorityMode={workspaceContext.data?.management?.mode}
          authoritativeSiteName={
            workspaceContext.data?.management?.authoritative_site?.name
          }
          stays={canListStays ? (reserved.data?.items ?? []) : []}
          totalCount={canListStays ? (reserved.data?.total ?? 0) : 0}
          isLoading={canListStays && reserved.isPending}
          error={
            !canListStays
              ? "You need permission to view stays."
              : reserved.isError
                ? parseApiError(reserved.error).message
                : null
          }
          onRetry={canListStays ? () => void reserved.refetch() : undefined}
          onOpenStay={(id) => {
            setSelected(id);
            setNotice("");
          }}
        />
        <RoomReadinessPanel
          rooms={rooms.data ?? []}
          siteTimezone={workspaceContext.data?.site_timezone}
          isLoading={rooms.isPending}
          error={rooms.isError ? parseApiError(rooms.error).message : null}
          onRetry={() => void rooms.refetch()}
        />
      </div>
      <RoomOperationsAnalytics
        rooms={rooms.data ?? []}
        isLoading={rooms.isPending}
        error={rooms.isError ? parseApiError(rooms.error).message : null}
        onRetry={() => void rooms.refetch()}
      />
      <div className="mt-4">
        <ReportPanel
          id="stays"
          tabIndex={-1}
          title="Stay list"
          description="Every reservation and stay recorded for this Site."
          bodyClassName="p-3 sm:p-4"
          action={
            <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--vms-ink)]">
              Status
              <select
                aria-label="Filter stays by status"
                value={status}
                onChange={(e) => {
                  const nextStatus = parseStayStatus(e.target.value);
                  setStatus(nextStatus);
                  setPage(1);
                  syncToUrl({
                    stay_status: nextStatus,
                    "list.hospitality-stays.page": 1,
                  });
                }}
                className="min-h-10 min-w-[9.5rem] rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 text-sm text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
              >
                <option value="">All statuses</option>
                {[
                  "reserved",
                  "checked_in",
                  "checked_out",
                  "cancelled",
                  "no_show",
                ].map((s) => (
                  <option key={s} value={s}>
                    {titleCase(s)}
                  </option>
                ))}
              </select>
            </label>
          }
        >
          <DataTable
            data={canListStays ? (list.data?.items ?? []) : []}
            columns={stayColumns}
            tableLabel="Hospitality stays"
            urlStateKey="hospitality-stays"
            searchable={false}
            serverSide
            total={canListStays ? (list.data?.total ?? 0) : 0}
            currentPage={list.data?.page ?? page}
            onPageChange={setPage}
            pageSize={10}
            pageSizeOptions={[10]}
            isLoading={canListStays && list.isPending}
            isFetching={canListStays && list.isFetching}
            errorMessage={
              !canListStays
                ? "You need permission to view stays."
                : list.isError && !list.data
                  ? parseApiError(list.error).message
                  : undefined
            }
            isStale={list.isError && !!list.data}
            onRetry={canListStays ? () => list.refetch() : undefined}
            emptyMessage={
              status ? "No stays match this status" : "No stays yet"
            }
            selectable
            getRowId={(stay) => stay.id}
            bulkActions={stayBulkActions}
            mobileSummary={(stay) => (
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <strong className="block text-sm">{guestName(stay)}</strong>
                    <span className="text-xs text-[var(--vms-ink-muted)]">
                      {formatDateTime(
                        stay.planned_check_in,
                        workspaceContext.data?.site_timezone,
                      )}{" "}
                      →{" "}
                      {formatDateTime(
                        stay.planned_check_out,
                        workspaceContext.data?.site_timezone,
                      )}
                    </span>
                  </div>
                  {stay.is_overstay ? (
                    <span className="rounded-full border border-[color-mix(in_srgb,var(--vms-danger)_35%,white)] bg-[var(--vms-danger-subtle)] px-2 py-1 text-xs font-semibold text-[var(--vms-danger)]">
                      Overstay
                    </span>
                  ) : (
                    <StayStatusBadge status={stay.status} />
                  )}
                </div>
                <p className="mt-2 text-xs text-[var(--vms-ink-muted)]">
                  {stay.room_assignments.at(-1)?.room.name
                    ? `Room ${stay.room_assignments.at(-1)?.room.name}`
                    : "Room unassigned"}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  disabled={!allowed("show")}
                  aria-label={`Review stay for ${guestName(stay)}`}
                  onClick={() => {
                    setSelected(stay.id);
                    setNotice("");
                  }}
                >
                  Review stay
                </Button>
              </div>
            )}
          />
        </ReportPanel>
      </div>
      <StayReviewDrawer
        contextKey={context}
        siteTimezone={workspaceContext.data?.site_timezone}
        isOpen={!!selected}
        onClose={closeStay}
        stay={detail.data}
        isLoading={detail.isPending}
        error={detail.isError ? parseApiError(detail.error).message : null}
        onRetry={() => void detail.refetch()}
        canCheckIn={allowed("checkin")}
        canCheckOut={allowed("checkout")}
        canUpdate={allowed("update")}
        onChanged={changed}
      />
    </main>
  );
}
