"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Building2,
  Home,
  Megaphone,
  Plus,
  RefreshCw,
  UserCheck,
  UsersRound,
  WalletCards,
  Wrench,
} from "lucide-react";

import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { Button, buttonVariants } from "@/components/ui/Button";
import type { Assignment } from "@/features/charges/api";
import {
  maintenanceApi,
  type MaintenanceRequest,
} from "@/features/maintenance/api";
import type { WorkspaceRelationship } from "@/types";
import { formatMoneyWithCode } from "@/lib/currency";
import { parseApiError } from "@/lib/error-utils";
import { OperationsInsightRow } from "@/features/dashboard/OperationsInsightRow";
import { useOperationsAttention } from "@/hooks/use-admin-analytics";
import { attentionKindCount } from "@/features/attention/lib";
import { PluginDashboardSlot } from "@/features/plugin-contributions/PluginDashboardSlot";
import { PanelState } from "@/features/dashboard/DashboardPrimitives";
import { ResidentialShell, useResidentialAccess } from "./ResidentialShell";
import { PendingHouseholdsPanel } from "./PendingHouseholdsPanel";
import { descendantIds, flattenPlaces, residentialApi } from "./api";
import { occupancyRoles, type Announcement } from "./contracts";
import { titleCase } from "@/lib/strings";
import { ResidentialRecentActivity, type ResidentialActivityEntry } from "./ResidentialRecentActivity";
import { ResidentialUnitActivity, type ResidentialUnitActivityRow } from "./ResidentialUnitActivity";

export default function ResidentialOverview() {
  const {
    selectedSite,
    contextKey,
    siteTimezone,
    canManageUnits,
    canManageVisitors,
  } =
    useResidentialAccess();
  const placeId = selectedSite?.id || "";
  const tree = useQuery({
    queryKey: ["residential", contextKey, "tree"],
    queryFn: residentialApi.tree,
    enabled: !!placeId,
  });
  const scopeIds = tree.data
    ? descendantIds(tree.data, placeId)
    : new Set<string>();
  const places = tree.data ? flattenPlaces(tree.data) : [];
  const units = places.filter(
    (place) => scopeIds.has(place.id) && place.kind === "unit",
  );
  const unitIds = new Set(units.map((unit) => unit.id));
  const relationships = useQuery({
    queryKey: ["residential", contextKey, "relationships", placeId, "all"],
    queryFn: () => residentialApi.relationships(),
    enabled: !!placeId,
  });
  const chargeAssignments = useQuery({
    queryKey: ["residential", contextKey, "charge-assignments", placeId],
    queryFn: residentialApi.chargeAssignments,
    enabled: !!placeId,
    retry: false,
  });
  const maintenance = useQuery({
    queryKey: ["residential", contextKey, "maintenance", placeId, "overview"],
    queryFn: () =>
      maintenanceApi.list({ page_size: 100, domain: "residential" }),
    enabled: !!placeId,
    retry: false,
  });
  const announcements = useQuery({
    queryKey: ["residential", contextKey, "announcements", placeId, "overview"],
    queryFn: () => residentialApi.announcements({ page_size: 20 }),
    enabled: !!placeId,
    retry: false,
  });
  const attention = useOperationsAttention();
  const maintenanceAttentionCount = attentionKindCount(
    attention.data,
    "maintenance",
  );

  const scopedRelationships = (relationships.data?.items || []).filter((row) =>
    scopeIds.has(row.place.id),
  );
  const activeRelationships = scopedRelationships.filter(
    (row) =>
      row.status === "active" &&
      unitIds.has(row.place.id) &&
      occupancyRoles.includes(row.role as never),
  );
  const pendingRelationships = scopedRelationships.filter(
    (row) =>
      row.status === "pending" &&
      unitIds.has(row.place.id) &&
      occupancyRoles.includes(row.role as never),
  );
  const relationshipsComplete =
    !!relationships.data &&
    relationships.data.total <= relationships.data.items.length;
  const relationshipsByUnit = groupRelationships(activeRelationships);
  const occupiedUnitIds = new Set(
    activeRelationships.map((row) => row.place.id),
  );
  const scopedAssignments = (chargeAssignments.data || []).filter(
    (assignment) => scopeIds.has(assignment.target_place.id),
  );
  const outstandingAssignments = scopedAssignments.filter(
    (assignment) => Number(assignment.outstanding_amount || 0) > 0,
  );
  const outstandingLabel =
    formatAssignmentBalances(outstandingAssignments) || "No balance due";
  const openMaintenance = (maintenance.data?.items || []).filter(
    (request) => !["resolved", "closed"].includes(request.status),
  );
  const assignmentsByPlace = groupAssignments(scopedAssignments);
  const maintenanceByPlace = groupMaintenance(openMaintenance);
  const unitRows = units.map((unit) => {
    const unitRelationships = relationshipsByUnit.get(unit.id) || [];
    const unitAssignments = assignmentsByPlace.get(unit.id) || [];
    const unitRequests = maintenanceByPlace.get(unit.id) || [];
    const updatedAt = [
      unit.updated_at,
      ...unitRelationships.map((row) => row.updated_at),
      ...unitRequests.map((request) => request.updated_at),
    ]
      .filter(Boolean)
      .sort((left, right) => Date.parse(right) - Date.parse(left))[0];
    return {
      id: unit.id,
      name: unit.name,
      building: parentName(places, unit.parent_id),
      residents:
        unitRelationships
          .map((row) => row.party.display_name)
          .filter(Boolean)
          .join(", ") || "No active household",
      occupancyStatus: unitRelationships.length ? "occupied" : "vacant",
      balance: formatAssignmentBalances(unitAssignments),
      openRequests:
        maintenance.isPending || maintenance.isError
          ? null
          : unitRequests.length,
      updatedAt,
    } satisfies ResidentialUnitActivityRow;
  });
  const recentActivity = buildRecentActivity({
    relationships: scopedRelationships,
    maintenance: openMaintenance,
    announcements: announcements.data?.items || [],
  });
  const loading =
    tree.isPending || relationships.isPending || chargeAssignments.isPending;
  const hasLoadError =
    tree.isError ||
    relationships.isError ||
    chargeAssignments.isError ||
    maintenance.isError ||
    announcements.isError;
  const occupancyPercent =
    relationshipsComplete && units.length
      ? Math.round((occupiedUnitIds.size / units.length) * 100)
      : null;
  const firstUse = tree.isSuccess && units.length === 0;

  return (
    <ResidentialShell
      title="Overview"
      description={`Units, occupancy, finance and operations for ${selectedSite?.name || "the selected Site"}.`}
      primaryAction={
        canManageUnits ? (
          <Link
            href="/admin/residential/units?create=1"
            className={buttonVariants({ variant: "primary" })}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add unit
          </Link>
        ) : undefined
      }
    >
      <MetricStrip
        label="Residential operating summary"
        mobileColumns={2}
        metrics={[
          {
            icon: Building2,
            label: firstUse ? "Unit inventory" : "Units",
            value: firstUse ? "Not set up" : units.length,
            detail: firstUse
              ? "Add the first unit to begin tracking occupancy and households"
              : "Units in the selected Site hierarchy",
            state: tree.isPending
              ? "loading"
              : tree.isError
                ? "error"
                : "ready",
          },
          ...(firstUse
            ? []
            : [
              {
                icon: UsersRound,
                label: "Occupied",
                value: relationshipsComplete
                  ? occupiedUnitIds.size
                  : `≥${occupiedUnitIds.size}`,
                detail:
                  occupancyPercent === null
                    ? "Known occupied units; full rate unavailable"
                    : `${occupancyPercent}% of units occupied`,
                state:
                  tree.isPending || relationships.isPending
                    ? ("loading" as const)
                    : tree.isError || relationships.isError
                      ? ("error" as const)
                      : ("ready" as const),
              },
            ]),
          {
            icon: WalletCards,
            label: "Charges due",
            value: outstandingLabel,
            detail: "Outstanding assigned charges in this Site",
            state:
              tree.isPending || chargeAssignments.isPending
                ? "loading"
                : tree.isError || chargeAssignments.isError
                  ? "error"
                  : "ready",
          },
          {
            icon: Wrench,
            label: "Open requests",
            value: maintenanceAttentionCount ?? "—",
            detail: attention.isPending
              ? "Reading the site attention queue"
              : attention.isError && !attention.data
                ? "Site attention queue unavailable"
                : maintenanceAttentionCount
                  ? "Maintenance items in the site attention queue"
                  : "No maintenance items need attention",
            state: attention.isPending && !attention.data
              ? "loading"
              : attention.isError && !attention.data
                ? "error"
                : "ready",
          },
        ]}
      />

      <PluginDashboardSlot slot="site.dashboard.after_metrics" domain="residential" />

      <OperationsInsightRow
        useCase="residential"
        propertyName={selectedSite?.name || "this Site"}
      />

      <PluginDashboardSlot slot="site.dashboard.after_insights" domain="residential" />

      {hasLoadError ? (
        <section
          role="status"
          className="flex flex-col gap-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-warning)] bg-[var(--vms-warning-subtle)] p-4 text-sm text-[var(--vms-warning)] sm:flex-row sm:items-center sm:justify-between"
        >
          <span>
            Some operating data could not be refreshed. Available sections
            remain usable.
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void Promise.all([
                tree.refetch(),
                relationships.refetch(),
                chargeAssignments.refetch(),
                maintenance.refetch(),
                announcements.refetch(),
              ]);
            }}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry all
          </Button>
        </section>
      ) : null}

      <div
        className={
          firstUse
            ? "grid items-start gap-4"
            : "grid items-start gap-4 lg:grid-cols-2"
        }
      >
        {!firstUse ? (
          <PendingHouseholdsPanel
            relationships={pendingRelationships}
            isLoading={tree.isPending || relationships.isPending}
            error={
              tree.isError
                ? parseApiError(tree.error).message
                : relationships.isError
                  ? parseApiError(relationships.error).message
                  : null
            }
            isComplete={relationshipsComplete}
            onRetry={() => {
              void tree.refetch();
              void relationships.refetch();
            }}
          />
        ) : null}

        <section className="flex h-full flex-col rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                Occupancy breakdown
              </h2>
              <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                Current unit occupancy at{" "}
                {selectedSite?.name || "this Site"}.
              </p>
            </div>
          </div>
          {tree.isPending ? (
            <PanelState
              compact
              kind="loading"
              title="Loading occupancy"
              description="Checking units and household relationships."
            />
          ) : tree.isError ? (
            <PanelState
              compact
              kind="error"
              title="Occupancy is unavailable"
              description="Unit data could not be loaded."
              onRetry={() => {
                void tree.refetch();
              }}
            />
          ) : units.length === 0 ? (
            <PanelState
              compact
              kind="empty"
              title="No units configured"
              description="Add units to start tracking occupancy."
            />
          ) : relationships.isPending ? (
            <PanelState
              compact
              kind="loading"
              title="Loading occupancy"
              description="Checking household relationships for these units."
            />
          ) : relationships.isError ? (
            <PanelState
              compact
              kind="error"
              title="Occupancy is unavailable"
              description="Household data could not be loaded."
              onRetry={() => void relationships.refetch()}
            />
          ) : occupancyPercent === null ? (
            <div
              role="status"
              className="my-4 flex flex-1 flex-col justify-center gap-2 rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] p-4"
            >
              <strong className="text-sm font-semibold">
                Full occupancy rate unavailable
              </strong>
              <p className="text-sm text-[var(--vms-ink-muted)]">
                At least {occupiedUnitIds.size} of {units.length} units have
                active households in the loaded relationship page. Open
                Residents &amp; households for the complete register.
              </p>
            </div>
          ) : (
            <div className="my-4 grid flex-1 grid-cols-[112px_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[128px_minmax(0,1fr)]">
              <div
                className="relative mx-auto grid aspect-square h-28 w-28 shrink-0 place-items-center rounded-full sm:h-32 sm:w-32"
                style={{
                  background: `conic-gradient(var(--vms-success) ${occupancyPercent}%, var(--vms-surface-subtle) ${occupancyPercent}% 100%)`,
                }}
                aria-label={`${occupancyPercent}% of units occupied`}
                role="img"
              >
                <div className="grid h-20 w-20 place-items-center sm:h-24 sm:w-24 rounded-full bg-[var(--vms-surface)] text-center">
                  <div>
                    <strong className="block text-2xl font-semibold tracking-[-0.04em]">
                      {occupancyPercent}%
                    </strong>
                    <span className="text-[11px] text-[var(--vms-ink-muted)]">
                      Occupied
                    </span>
                  </div>
                </div>
              </div>
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-2 text-[var(--vms-ink-muted)]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--vms-success)]" />
                    Occupied
                  </dt>
                  <dd className="font-semibold tabular-nums">
                    {occupiedUnitIds.size}
                    <span className="ml-1.5 font-normal text-[var(--vms-ink-muted)]">
                      ({occupancyPercent}%)
                    </span>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-2 text-[var(--vms-ink-muted)]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--vms-surface-subtle)] ring-1 ring-[var(--vms-line)]" />
                    Vacant
                  </dt>
                  <dd className="font-semibold tabular-nums">
                    {Math.max(0, units.length - occupiedUnitIds.size)}
                    <span className="ml-1.5 font-normal text-[var(--vms-ink-muted)]">
                      ({units.length ? 100 - occupancyPercent : 0}%)
                    </span>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-[var(--vms-line)] pt-3">
                  <dt className="font-semibold">Total units</dt>
                  <dd className="font-semibold tabular-nums">{units.length}</dd>
                </div>
              </dl>
            </div>
          )}
          <Link
            href="/admin/residential/units"
            className="inline-flex min-h-8 items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline"
          >
            View units
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>
      </div>

      <div
        className={
          firstUse
            ? "grid items-start gap-4"
            : "grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(18rem,1fr)]"
        }
      >
        {!firstUse ? (
          <ResidentialUnitActivity
            rows={unitRows}
            loading={loading}
            timeZone={siteTimezone}
            maintenanceError={
              maintenance.isError
                ? parseApiError(maintenance.error).message
                : null
            }
            onRetry={() => maintenance.refetch()}
          />
        ) : null}
        {!firstUse || recentActivity.length || announcements.isError ? (
          <ResidentialRecentActivity
            entries={recentActivity}
            timeZone={siteTimezone}
            announcementsError={
              announcements.isError
                ? parseApiError(announcements.error).message
                : null
            }
            canManageVisitors={canManageVisitors}
          />
        ) : null}
      </div>
    </ResidentialShell>
  );
}

function groupRelationships(relationships: WorkspaceRelationship[]) {
  const grouped = new Map<string, WorkspaceRelationship[]>();
  relationships.forEach((relationship) => {
    const current = grouped.get(relationship.place.id) || [];
    current.push(relationship);
    grouped.set(relationship.place.id, current);
  });
  return grouped;
}

function groupAssignments(assignments: Assignment[]) {
  const grouped = new Map<string, Assignment[]>();
  assignments.forEach((assignment) => {
    const current = grouped.get(assignment.target_place.id) || [];
    current.push(assignment);
    grouped.set(assignment.target_place.id, current);
  });
  return grouped;
}

function formatAssignmentBalances(assignments: Assignment[]): string | null {
  const balances = new Map<string, number>();
  for (const assignment of assignments) {
    const amount = Number(assignment.outstanding_amount || 0);
    if (!(amount > 0)) continue;
    const currency = assignment.charge_definition.currency.toUpperCase();
    balances.set(currency, (balances.get(currency) || 0) + amount);
  }
  if (!balances.size) return null;
  return [...balances]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([currency, amount]) => formatMoneyWithCode(amount, currency))
    .join(" · ");
}

function groupMaintenance(requests: MaintenanceRequest[]) {
  const grouped = new Map<string, MaintenanceRequest[]>();
  requests.forEach((request) => {
    const current = grouped.get(request.place.id) || [];
    current.push(request);
    grouped.set(request.place.id, current);
  });
  return grouped;
}

function parentName(
  places: Array<{ id: string; name: string }>,
  parentId: string | null,
) {
  if (!parentId) return "Site root";
  return places.find((place) => place.id === parentId)?.name || "Unassigned";
}

function buildRecentActivity({
  relationships,
  maintenance,
  announcements,
}: {
  relationships: WorkspaceRelationship[];
  maintenance: MaintenanceRequest[];
  announcements: Announcement[];
}): ResidentialActivityEntry[] {
  const relationshipEntries: ResidentialActivityEntry[] = relationships.map(
    (relationship) => ({
      id: `relationship-${relationship.id}-${relationship.updated_at}`,
      icon: UserCheck,
      title:
        relationship.status === "pending"
          ? "Occupancy awaiting approval"
          : relationship.status === "active"
            ? "Occupancy recorded"
            : `Occupancy ${relationship.status}`,
      detail: `${relationship.party.display_name} · ${relationship.place.name}`,
      occurredAt: relationship.updated_at,
      tone: relationship.status === "pending" ? "warning" : "success",
    }),
  );
  const maintenanceEntries: ResidentialActivityEntry[] = maintenance.map((request) => ({
    id: `maintenance-${request.id}-${request.updated_at}`,
    icon: Wrench,
    title: "Maintenance request updated",
    detail: `${request.title} · ${request.place.name} · ${titleCase(request.status)}`,
    occurredAt: request.updated_at,
    tone: request.priority === "urgent" ? "warning" : "info",
  }));
  const announcementEntries: ResidentialActivityEntry[] = announcements
    .filter((announcement) => announcement.published_at)
    .map((announcement) => ({
      id: `announcement-${announcement.id}`,
      icon: Megaphone,
      title: "Announcement published",
      detail: announcement.title,
      occurredAt: announcement.published_at!,
      tone: "info",
    }));
  const entries: ResidentialActivityEntry[] = [
    ...relationshipEntries,
    ...maintenanceEntries,
    ...announcementEntries,
  ];
  return entries
    .filter((entry) => Number.isFinite(Date.parse(entry.occurredAt)))
    .sort(
      (left, right) =>
        Date.parse(right.occurredAt) - Date.parse(left.occurredAt),
    )
    .slice(0, 6);
}
