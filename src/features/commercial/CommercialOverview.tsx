"use client";

import Link from "next/link";
import {
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  ClipboardList,
  RefreshCw,
  WalletCards,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { OperationsInsightRow } from "@/features/dashboard/OperationsInsightRow";
import { useOperationsAttention } from "@/hooks/use-admin-analytics";
import { attentionKindCount } from "@/features/attention/lib";
import { PluginDashboardSlot } from "@/features/plugin-contributions/PluginDashboardSlot";
import { formatMoneyWithCode } from "@/lib/currency";
import { parseApiError } from "@/lib/error-utils";

import { CommercialShell, useCommercialAccess } from "./CommercialShell";
import { descendantIds, flattenPlaces, isCommercialInventory } from "./api";
import {
  useCommercialChargeAssignments,
  useCommercialContractors,
  useCommercialMaintenance,
  useCommercialRelationships,
  useCommercialTree,
} from "./queries";
import { buildLeaseAttention, buildOccupancy } from "./lib";
import {
  LeaseExpiryPanel,
  OccupancyPanel,
} from "./overview/CommercialLeasePanels";
import {
  ContractorAccessPanel,
  MaintenancePanel,
  OutstandingChargesPanel,
} from "./overview/CommercialOperationsPanels";
import { EmptyRow } from "./overview/CommercialPanelPrimitives";

export default function CommercialOverview() {
  const { selectedSite, contextKey, canManageInventory, siteTimezone } =
    useCommercialAccess();
  const placeId = selectedSite?.id || "";
  const enabled = Boolean(placeId);

  const tree = useCommercialTree(contextKey, enabled);
  const relationships = useCommercialRelationships(contextKey, enabled);
  const assignments = useCommercialChargeAssignments(contextKey, enabled);
  const maintenance = useCommercialMaintenance(contextKey, enabled);
  const contractors = useCommercialContractors(contextKey, selectedSite?.id);
  const attention = useOperationsAttention();
  const maintenanceAttentionCount = attentionKindCount(
    attention.data,
    "maintenance",
  );

  const places = tree.data ? flattenPlaces(tree.data) : [];
  const scopeIds = tree.data
    ? descendantIds(tree.data, placeId)
    : new Set<string>();
  const inventory = places.filter(
    (place) => scopeIds.has(place.id) && isCommercialInventory(place),
  );
  const scopedRelationships = (relationships.data?.items || []).filter((row) =>
    scopeIds.has(row.place.id),
  );
  const relationshipsComplete =
    !!relationships.data &&
    relationships.data.total <= relationships.data.items.length;
  const tenants = scopedRelationships.filter((row) =>
    ["tenant", "member"].includes(row.role),
  );
  const leases = buildLeaseAttention(tenants, siteTimezone);
  const leaseAttention = leases.filter(
    (lease) => lease.state === "expired" || lease.state === "expiring",
  );

  const assignmentsInScope = (assignments.data || []).filter((assignment) =>
    scopeIds.has(assignment.target_place.id),
  );
  const outstandingAssignments = assignmentsInScope
    .filter((assignment) => Number(assignment.outstanding_amount || 0) > 0)
    .sort(
      (left, right) =>
        (left.next_due_date ? Date.parse(left.next_due_date) : Infinity) -
          (right.next_due_date ? Date.parse(right.next_due_date) : Infinity) ||
        left.charge_definition.name.localeCompare(right.charge_definition.name),
    );
  const balancesByCurrency = new Map<string, number>();
  for (const assignment of outstandingAssignments) {
    const code = assignment.charge_definition.currency.toUpperCase();
    balancesByCurrency.set(
      code,
      (balancesByCurrency.get(code) ?? 0) +
        Number(assignment.outstanding_amount || 0),
    );
  }
  const outstandingLabel =
    [...balancesByCurrency]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([code, amount]) => formatMoneyWithCode(amount, code))
      .join(" · ") || "No balance due";

  const occupancy = buildOccupancy(inventory, places, scopedRelationships);
  const occupiedCount = occupancy.reduce((sum, row) => sum + row.occupied, 0);
  const occupancyRate =
    relationshipsComplete && inventory.length
      ? Math.round((occupiedCount / inventory.length) * 100)
      : null;

  const maintenanceRows = (maintenance.data?.items ?? []).filter((request) =>
    scopeIds.has(request.place.id),
  );
  const maintenanceComplete =
    !!maintenance.data &&
    maintenance.data.total <= maintenance.data.items.length;
  const openWorkOrders = maintenanceRows.filter(
    (request) => !["resolved", "closed"].includes(request.status),
  );

  const contractorRows = (contractors.data?.items ?? []).filter(
    (contractor) => contractor.site_id === placeId,
  );
  const contractorsComplete =
    !!contractors.data &&
    contractors.data.total <= contractors.data.items.length;
  const activeContractors = contractorRows.filter(
    (contractor) => contractor.status === "active",
  );
  const contractorWatch = contractorRows.filter((contractor) => {
    if (contractor.status === "revoked") return false;
    const permitExpired =
      contractor.requires_permit &&
      contractor.permit_expires_at !== null &&
      new Date(contractor.permit_expires_at).getTime() < Date.now();
    const windowEnding =
      new Date(contractor.access_to).getTime() - Date.now() < 7 * 86_400_000;
    return permitExpired || windowEnding;
  });

  const errors = [
    tree.isError ? tree.error : null,
    relationships.isError ? relationships.error : null,
    assignments.isError ? assignments.error : null,
    maintenance.isError ? maintenance.error : null,
    contractors.isError ? contractors.error : null,
  ].filter(Boolean);
  const firstUse =
    tree.isSuccess &&
    inventory.length === 0 &&
    relationships.isSuccess &&
    relationshipsComplete &&
    tenants.length === 0 &&
    assignments.isSuccess &&
    assignmentsInScope.length === 0 &&
    maintenance.isSuccess &&
    maintenanceComplete &&
    maintenanceRows.length === 0;

  return (
    <CommercialShell
      title="Overview"
      description="Occupancy, lease expiry, collections, maintenance and contractor access for the selected Site."
      primaryAction={
        <Button asChild>
          <Link href="/admin/commercial/inventory">
            {firstUse && canManageInventory
              ? "Set up spaces"
              : "Open inventory"}
            <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      }
    >
      {firstUse ? (
        <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-5 py-5 sm:px-6">
          <h2 className="text-base font-semibold">
            Set up commercial inventory
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--vms-ink-muted)]">
            {canManageInventory
              ? "Add leasable offices, retail units or standalone commercial spaces. Once spaces exist, this dashboard can show occupancy, tenancies, collections and work orders for the Site."
              : "A Site administrator can add leasable offices, retail units or standalone commercial spaces. Once spaces exist, this dashboard can show occupancy, tenancies, collections and work orders for the Site."}
          </p>
        </section>
      ) : (
        <MetricStrip
          label="Commercial operating summary"
          mobileColumns={2}
          metrics={[
            {
              icon: Building2,
              label: "Spaces",
              value: `${relationshipsComplete ? "" : "≥"}${occupiedCount}/${inventory.length}`,
              detail: inventory.length
                ? occupancyRate === null
                  ? "Known occupied spaces; full rate unavailable"
                  : `${occupancyRate}% occupied`
                : "No lettable spaces configured",
              tone: "info",
              progress:
                relationshipsComplete && inventory.length
                  ? {
                      value: occupiedCount,
                      max: inventory.length,
                      label: `${occupiedCount} of ${inventory.length} spaces occupied`,
                    }
                  : undefined,
              state:
                tree.isPending || relationships.isPending
                  ? "loading"
                  : tree.isError || relationships.isError
                    ? "error"
                    : "ready",
            },
            {
              icon: BriefcaseBusiness,
              label: "Tenancies",
              value: relationshipsComplete
                ? tenants.length
                : `≥${tenants.length}`,
              detail: relationshipsComplete
                ? `${leases.length} active relationships`
                : "Active relationships in loaded results",
              tone: "info",
              status: leaseAttention.length
                ? {
                    label: `${leaseAttention.length} expiring`,
                    tone: "warning" as const,
                  }
                : undefined,
              state:
                tree.isPending || relationships.isPending
                  ? "loading"
                  : tree.isError || relationships.isError
                    ? "error"
                    : "ready",
            },
            {
              icon: WalletCards,
              label: "Outstanding",
              value: outstandingLabel,
              detail: `${outstandingAssignments.length} assignments with a positive balance`,
              attention: outstandingAssignments.length > 0,
              tone: outstandingAssignments.length ? "warning" : "success",
              status: outstandingAssignments.length
                ? {
                    label: `${outstandingAssignments.length} open`,
                    tone: "warning" as const,
                  }
                : undefined,
              state:
                tree.isPending || assignments.isPending
                  ? "loading"
                  : tree.isError || assignments.isError
                    ? "error"
                    : "ready",
            },
            {
              icon: ClipboardList,
              label: "Work orders",
              value: maintenanceAttentionCount ?? "—",
              detail: attention.isPending
                ? "Reading the site attention queue"
                : attention.isError && !attention.data
                  ? "Site attention queue unavailable"
                  : maintenanceAttentionCount
                    ? "Maintenance items in the site attention queue"
                    : "No maintenance items need attention",
              attention: (maintenanceAttentionCount ?? 0) > 0,
              tone:
                (maintenanceAttentionCount ?? 0) > 0 ? "warning" : "success",
              state:
                attention.isPending && !attention.data
                  ? "loading"
                  : attention.isError && !attention.data
                    ? "error"
                    : "ready",
            },
          ]}
        />
      )}

      <PluginDashboardSlot
        slot="site.dashboard.after_metrics"
        domain="commercial"
      />

      <OperationsInsightRow
        useCase="commercial"
        propertyName={selectedSite?.name || "this Site"}
      />

      <PluginDashboardSlot
        slot="site.dashboard.after_insights"
        domain="commercial"
      />

      {errors.length ? (
        <section
          role="status"
          className="flex flex-col gap-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-warning)] bg-[var(--vms-warning-subtle)] p-4 text-sm text-[var(--vms-warning)] sm:flex-row sm:items-center sm:justify-between"
        >
          <span>
            Some commercial data could not be refreshed. Available sections
            remain usable.
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void Promise.all([
                tree.refetch(),
                relationships.refetch(),
                assignments.refetch(),
                maintenance.refetch(),
                contractors.refetch(),
              ]);
            }}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry all
          </Button>
        </section>
      ) : null}

      {!firstUse ? (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            <OccupancyPanel
              rows={occupancy}
              complete={relationshipsComplete}
              isPending={tree.isPending || relationships.isPending}
              isError={tree.isError || relationships.isError}
              onRetry={() => {
                void tree.refetch();
                void relationships.refetch();
              }}
            />
            <LeaseExpiryPanel
              leases={leases}
              complete={relationshipsComplete}
              isPending={relationships.isPending}
              isError={relationships.isError}
              errorMessage={
                relationships.isError
                  ? parseApiError(relationships.error).message
                  : ""
              }
              onRetry={() => void relationships.refetch()}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <OutstandingChargesPanel
              assignments={outstandingAssignments}
              isPending={tree.isPending || assignments.isPending}
              isError={tree.isError || assignments.isError}
              errorMessage={
                parseApiError(tree.error || assignments.error).message
              }
              onRetry={() => {
                void tree.refetch();
                void assignments.refetch();
              }}
            />
            <MaintenancePanel
              requests={openWorkOrders}
              complete={maintenanceComplete}
              isPending={tree.isPending || maintenance.isPending}
              isError={tree.isError || maintenance.isError}
              errorMessage={
                parseApiError(tree.error || maintenance.error).message
              }
              onRetry={() => {
                void tree.refetch();
                void maintenance.refetch();
              }}
            />
          </div>
        </>
      ) : null}

      {!firstUse ||
      contractorRows.length > 0 ||
      contractors.isPending ||
      contractors.isError ? (
        <ContractorAccessPanel
          activeCount={activeContractors.length}
          attentionCount={contractorWatch.length}
          permitCount={
            contractorRows.filter((item) => item.requires_permit).length
          }
          complete={contractorsComplete}
          hasContractors={contractorRows.length > 0}
          isPending={contractors.isPending}
          isError={contractors.isError}
          errorMessage={
            contractors.isError ? parseApiError(contractors.error).message : ""
          }
          onRetry={() => void contractors.refetch()}
        />
      ) : null}
    </CommercialShell>
  );
}
