"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  FilePlus2,
  FileSignature,
  ReceiptText,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import {
  Column,
  DataTable,
  type FilterDefinition,
} from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { useSiteAccess } from "@/features/context/use-site-access";
import { formatMoney, formatMoneyWithCode } from "@/lib/currency";
import { useAppStore } from "@/store/app-store";

import type { Lease, LeaseStatus } from "../api";
import {
  cadenceLabel,
  groupPlanByCadence,
  leaseAttentionReasons,
  leaseExpiryCopy,
  leaseStatusLabel,
  leaseStatusTone,
  leaseTermLabel,
  leaseTermMonths,
  monthlyEquivalent,
  recurringTotal,
} from "../lib";
import {
  useCreateLeaseRenewal,
  useLeasePlaceOptions,
  useLeases,
} from "../queries";
import { LeaseDetailDrawer } from "./LeaseDetailDrawer";
import { LeaseFormDrawer } from "./LeaseFormDrawer";
import { TerminateLeaseDialog } from "./TerminateLeaseDialog";

const statusFilters: { value: "all" | LeaseStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "draft", label: "Drafts" },
  { value: "active", label: "Active" },
  { value: "expiring", label: "Expiring" },
  { value: "terminated", label: "Ended" },
];

/**
 * Site leases: every agreement, its term and the charges it bills.
 *
 * A lease is not a bill. This screen makes that separation visible: a draft
 * shows a plan, and confirming it is what creates the charge definitions,
 * assignments and schedules.
 */
export function LeasesDirectory() {
  const storedSite = useAppStore((state) => state.selectedSite);
  const access = useSiteAccess();
  const selectedSite =
    access.workspace.data?.management?.selected_site ?? storedSite;
  const siteId = selectedSite?.id;
  const canManage =
    access.isAdministrator ||
    access.allowed(["leases.create", "leases.update"]);
  const canCreate = access.isAdministrator || access.allowed("leases.create");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Lease | null>(null);
  const [detail, setDetail] = useState<Lease | null>(null);
  const [linkedLeaseId, setLinkedLeaseId] = useState("");
  const [terminating, setTerminating] = useState<Lease | null>(null);

  const query = useLeases(siteId);
  const placeOptions = useLeasePlaceOptions(siteId);
  const renewal = useCreateLeaseRenewal(siteId);

  const allRows = useMemo(() => query.data?.items ?? [], [query.data]);
  useEffect(() => {
    setLinkedLeaseId(
      new URLSearchParams(window.location.search).get("lease") ?? "",
    );
  }, []);
  useEffect(() => {
    if (!linkedLeaseId) return;
    const lease = allRows.find((row) => row.id === linkedLeaseId);
    if (lease) setDetail(lease);
  }, [allRows, linkedLeaseId]);
  const active = allRows.filter(
    (row) => row.status === "active" || row.status === "expiring",
  );
  const drafts = allRows.filter(
    (row) => row.status === "draft" || row.status === "pending_signature",
  ).length;
  const expiring = allRows.filter((row) => {
    if (row.status !== "active" && row.status !== "expiring") return false;
    return (
      leaseExpiryCopy(row, new Date(), access.siteTimezone).tone === "warning"
    );
  }).length;
  const monthlyByCurrency = active.reduce<Record<string, number>>(
    (totals, row) => {
      totals[row.currency] =
        (totals[row.currency] ?? 0) +
        monthlyEquivalent(row.charge_lines, leaseTermMonths(row));
      return totals;
    },
    {},
  );
  const monthlyValue =
    Object.entries(monthlyByCurrency)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([currency, amount]) => formatMoneyWithCode(amount, currency))
      .join(" · ") || "—";
  const availableFilters = useMemo<FilterDefinition[]>(
    () => [
      {
        field: "status",
        label: "Status",
        type: "select",
        isSearchable: true,
        options: statusFilters
          .filter((filter) => filter.value !== "all")
          .map(({ value, label }) => ({ value, label })),
      },
      {
        field: "kind",
        label: "Agreement type",
        type: "select",
        options: [
          { value: "lease", label: "Lease" },
          { value: "tenancy", label: "Tenancy" },
          { value: "licence", label: "Licence" },
          { value: "stay", label: "Stay" },
        ],
      },
      {
        field: "currency",
        label: "Currency",
        type: "select",
        options: [...new Set(allRows.map((row) => row.currency))]
          .sort()
          .map((currency) => ({ value: currency, label: currency })),
      },
      { field: "ends_at", label: "Lease end date", type: "date-range" },
    ],
    [allRows],
  );

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(lease: Lease) {
    setEditing(lease);
    setDetail(null);
    setFormOpen(true);
  }

  function closeDetail() {
    setDetail(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("lease");
    window.history.replaceState({}, "", url);
  }

  const columns: Column<Lease>[] = [
    {
      key: "party",
      header: "Party",
      minWidth: 220,
      sortable: true,
      accessor: (row) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-[var(--vms-ink)]">
            {row.party_name ?? "Unknown party"}
          </p>
          <p className="truncate text-xs text-[var(--vms-ink-muted)]">
            {row.place_name ?? "Unknown space"}
          </p>
        </div>
      ),
    },
    {
      key: "term",
      header: "Term",
      sortable: true,
      minWidth: 180,
      responsiveHide: "md",
      accessor: (row) => (
        <div className="text-sm text-[var(--vms-ink)]">
          <p>{leaseTermLabel(row, access.siteTimezone)}</p>
          <p className="text-xs text-[var(--vms-ink-muted)]">
            {leaseExpiryCopy(row, new Date(), access.siteTimezone).label}
          </p>
        </div>
      ),
    },
    {
      key: "billing",
      header: "Bills",
      responsiveHide: "lg",
      minWidth: 160,
      accessor: (row) => {
        const total = recurringTotal(row.charge_lines);
        const groups = groupPlanByCadence(row.charge_lines).filter(
          (group) => group.cadence !== "one_time",
        );
        if (!groups.length) {
          return (
            <span className="text-xs text-[var(--vms-ink-muted)]">
              No charges planned
            </span>
          );
        }
        return (
          <div className="text-sm tabular-nums text-[var(--vms-ink)]">
            <p>
              {formatMoney(total, row.currency)}
              <span className="text-xs text-[var(--vms-ink-muted)]">
                {" "}
                for the term
              </span>
            </p>
            <p className="text-xs text-[var(--vms-ink-muted)]">
              {groups.length === 1 && groups[0].perCycle != null
                ? `${formatMoney(groups[0].perCycle, row.currency)} ${cadenceLabel(
                    groups[0].cadence,
                  ).toLowerCase()} × ${groups[0].count}`
                : groups
                    .map((group) =>
                      group.count
                        ? `${cadenceLabel(group.cadence)} × ${group.count}`
                        : cadenceLabel(group.cadence),
                    )
                    .join(" · ")}
            </p>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      minWidth: 140,
      accessor: (row) => {
        const attention = leaseAttentionReasons(
          row,
          new Date(),
          access.siteTimezone,
        );
        return (
          <div className="flex flex-col items-start gap-1">
            <StatusBadge tone={leaseStatusTone(row.status)}>
              {leaseStatusLabel(row.status)}
            </StatusBadge>
            {attention.length > 0 ? (
              <span className="text-xs text-[var(--vms-ink-muted)]">
                {attention[0].label}
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "",
      mobileHide: true,
      minWidth: 100,
      accessor: (row) => (
        <Button variant="secondary" size="sm" onClick={() => setDetail(row)}>
          Manage
        </Button>
      ),
    },
  ];

  return (
    <main className="space-y-5 pb-10 text-[var(--vms-ink)]">
      <PageHeader
        eyebrow="Leases"
        title="Agreements and what they bill"
        description="A lease holds the term and a charge plan. Confirming it creates the charges that actually bill the party."
        primaryAction={
          canManage ? (
            <Button onClick={openCreate} disabled={!siteId}>
              <FilePlus2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Draft a lease
            </Button>
          ) : null
        }
      />

      <MetricStrip
        label="Lease portfolio summary"
        metrics={[
          {
            icon: FileSignature,
            label: "Live leases",
            value: active.length,
            detail: "Active and expiring agreements",
            tone: "success" as const,
            progress: allRows.length
              ? {
                  value: active.length,
                  max: allRows.length,
                  label: `${active.length} of ${allRows.length} agreements are active or expiring`,
                }
              : undefined,
          },
          {
            icon: ReceiptText,
            label: "Drafts to confirm",
            value: drafts,
            detail: "Draft or pending signature",
            tone: "neutral" as const,
            progress: allRows.length
              ? {
                  value: drafts,
                  max: allRows.length,
                  label: `${drafts} of ${allRows.length} agreements are drafts or awaiting signature`,
                }
              : undefined,
          },
          {
            icon: CalendarClock,
            label: "Expiry attention",
            value: expiring,
            detail: "Expired or due within 60 days",
            tone: expiring ? ("warning" as const) : ("neutral" as const),
            progress: active.length
              ? {
                  value: expiring,
                  max: active.length,
                  label: `${expiring} of ${active.length} live leases need expiry attention`,
                }
              : undefined,
          },
          {
            icon: ReceiptText,
            label: "Plan value / month",
            value: monthlyValue,
            detail: "Active lease term totals spread across their terms",
            hint: "Each amount is the total for that lease's term, shown per month for comparison. Amounts in different currencies are never added together.",
          },
        ].map((metric) => ({
          ...metric,
          state:
            query.isError && !query.data
              ? ("error" as const)
              : query.isPending && !query.data
                ? ("loading" as const)
                : ("ready" as const),
          detail:
            query.isError && query.data
              ? "Last loaded; refresh failed"
              : metric.detail,
        }))}
      />

      {query.isError && query.data ? (
        <InlineAlert
          tone="warning"
          title="Lease data may be out of date"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void query.refetch()}
              isLoading={query.isFetching}
            >
              Retry
            </Button>
          }
        >
          The latest refresh failed. The previously loaded agreements remain
          visible.
        </InlineAlert>
      ) : null}

      {!siteId ? (
        <EmptyState
          title="Select a Site"
          description="Leases belong to a Site. Choose one to see its agreements."
        />
      ) : query.isError && !query.data ? (
        <EmptyState
          title="Leases could not be loaded"
          description="Try again, or check that the leases module is enabled for this Site."
          action={{ label: "Retry", onClick: () => void query.refetch() }}
        />
      ) : !query.isLoading && allRows.length === 0 ? (
        <EmptyState
          title="No leases yet"
          description="Draft the first agreement for this Site. Nothing is billed until you confirm it."
          action={
            canManage
              ? { label: "Draft a lease", onClick: openCreate }
              : undefined
          }
        />
      ) : (
        <DataTable
          data={allRows}
          columns={columns}
          isLoading={query.isLoading}
          searchable
          searchPlaceholder="Search party, space or reference…"
          availableFilters={availableFilters}
          urlStateKey="site-leases"
          emptyMessage="No leases match these filters."
          tableLabel="Site leases"
          getRowId={(row) => row.id}
          mobileSummary={(row) => {
            const attention = leaseAttentionReasons(
              row,
              new Date(),
              access.siteTimezone,
            );
            const total = recurringTotal(row.charge_lines);
            const groups = groupPlanByCadence(row.charge_lines).filter(
              (group) => group.cadence !== "one_time",
            );
            return (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--vms-ink)]">
                      {row.party_name ?? "Unknown party"}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[var(--vms-ink-muted)]">
                      {row.place_name ?? "Unknown space"}
                    </p>
                  </div>
                  <StatusBadge tone={leaseStatusTone(row.status)}>
                    {leaseStatusLabel(row.status)}
                  </StatusBadge>
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[var(--vms-line)] pt-3 text-xs">
                  <div>
                    <dt className="text-[var(--vms-ink-muted)]">Term</dt>
                    <dd className="mt-0.5 font-medium text-[var(--vms-ink)]">
                      {leaseTermLabel(row, access.siteTimezone)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--vms-ink-muted)]">Term total</dt>
                    <dd className="mt-0.5 font-medium tabular-nums text-[var(--vms-ink)]">
                      {total > 0
                        ? formatMoney(total, row.currency)
                        : "No charges planned"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--vms-ink-muted)]">Billed</dt>
                    <dd className="mt-0.5 font-medium text-[var(--vms-ink)]">
                      {groups.length
                        ? groups
                            .map((group) =>
                              group.count
                                ? `${cadenceLabel(group.cadence)} × ${group.count}`
                                : cadenceLabel(group.cadence),
                            )
                            .join(" · ")
                        : "—"}
                    </dd>
                  </div>
                </dl>
                {attention.length ? (
                  <p className="text-xs font-medium text-[var(--vms-warning)]">
                    {attention[0].label}
                  </p>
                ) : null}
                <div className="border-t border-[var(--vms-line)] pt-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="min-h-11"
                    onClick={() => setDetail(row)}
                  >
                    Manage lease
                  </Button>
                </div>
              </div>
            );
          }}
        />
      )}

      <LeaseFormDrawer
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        siteId={siteId}
        lease={editing}
        canAttachDocuments={
          access.isAdministrator || access.allowed("documents.create")
        }
        canViewDocuments={
          access.isAdministrator || access.allowed("documents.list")
        }
        places={placeOptions.data ?? []}
        siteTimezone={access.siteTimezone}
        timezoneLoading={access.workspace.isPending}
        timezoneError={
          access.workspace.isError
            ? "The Site time zone could not be loaded."
            : !access.workspace.isPending && !access.siteTimezone
              ? "The Site does not have a time zone available."
              : null
        }
        onRetryTimezone={() => void access.workspace.refetch()}
      />

      <LeaseDetailDrawer
        isOpen={Boolean(detail)}
        onClose={closeDetail}
        siteId={siteId}
        lease={detail}
        canRenew={canCreate}
        placeLeaseable={
          placeOptions.data?.find((place) => place.id === detail?.place_id)
            ?.leaseable
        }
        siteTimezone={access.siteTimezone}
        onEdit={openEdit}
        onRenew={(lease) =>
          renewal.mutate(
            { leaseId: lease.id },
            {
              onSuccess: (successor) => {
                setDetail(null);
                setEditing(successor);
                setFormOpen(true);
              },
            },
          )
        }
        renewalPending={renewal.isPending}
        onTerminate={(lease) => {
          setDetail(null);
          setTerminating(lease);
        }}
      />

      <TerminateLeaseDialog
        isOpen={Boolean(terminating)}
        onClose={() => setTerminating(null)}
        siteId={siteId}
        lease={terminating}
      />
    </main>
  );
}
