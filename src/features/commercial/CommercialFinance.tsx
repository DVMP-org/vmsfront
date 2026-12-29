"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CircleDollarSign,
  Copy,
  FilePlus2,
  Landmark,
  ReceiptText,
  WalletCards,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import {
  DataTable,
  type BulkAction,
  type Column,
  type FilterDefinition,
} from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  MetricStrip,
  type MetricDefinition,
} from "@/features/dashboard/MetricStrip";
import { formatMoneyWithCode } from "@/lib/currency";
import { formatCalendarDate } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import type { Assignment } from "@/features/charges/api";
import { CommercialShell, useCommercialAccess } from "./CommercialShell";
import { descendantIds, flattenPlaces, isCommercialInventory } from "./api";
import { RentRollSection } from "./components/RentRollSection";
import { titleCase } from "@/lib/strings";
import { buildRentRoll } from "./lib";
import {
  useCommercialChargeAssignments,
  useCommercialRelationships,
  useCommercialTree,
} from "./queries";

type FinanceRow = {
  id: string;
  assignment: Assignment;
  target_id: string;
  target: string;
  charge: string;
  payer: string;
  outstanding: number;
  currency: string;
  state: "outstanding" | "clear";
  status: string;
};

export default function CommercialFinance() {
  return <CommercialFinanceView view="register" />;
}

export function CommercialArrears() {
  return <CommercialFinanceView view="arrears" />;
}

function CommercialFinanceView({ view }: { view: "register" | "arrears" }) {
  const { selectedSite, contextKey, canManageFinance } = useCommercialAccess();
  const placeId = selectedSite?.id || "";
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const tree = useCommercialTree(contextKey, !!placeId);
  const relationships = useCommercialRelationships(contextKey, !!placeId);
  const assignments = useCommercialChargeAssignments(contextKey, !!placeId);
  const scopeIds = useMemo(
    () => (tree.data ? descendantIds(tree.data, placeId) : new Set<string>()),
    [placeId, tree.data],
  );
  const places = useMemo(
    () => (tree.data ? flattenPlaces(tree.data) : []),
    [tree.data],
  );
  const lettableSpaces = useMemo(
    () =>
      places.filter(
        (place) => scopeIds.has(place.id) && isCommercialInventory(place),
      ),
    [places, scopeIds],
  );
  const rentRoll = useMemo(
    () =>
      buildRentRoll(
        lettableSpaces,
        (relationships.data?.items || []).filter((row) =>
          scopeIds.has(row.place.id),
        ),
        (assignments.data || []).map((assignment) => ({
          target_place: assignment.target_place,
          outstanding_amount: assignment.outstanding_amount,
          currency: assignment.charge_definition.currency,
          next_due_date: assignment.next_due_date,
        })),
      ),
    [assignments.data, lettableSpaces, relationships.data?.items, scopeIds],
  );
  const rows = useMemo<FinanceRow[]>(
    () =>
      (assignments.data || [])
        .filter((assignment) => scopeIds.has(assignment.target_place.id))
        .map((assignment) => {
          const outstanding = Number(assignment.outstanding_amount || 0);
          return {
            id: assignment.id,
            assignment,
            target_id: assignment.target_place.id,
            target: assignment.target_place.name,
            charge: assignment.charge_definition.name,
            payer:
              assignment.current_responsibility?.responsible_party
                .display_name || "Unassigned",
            outstanding,
            currency: assignment.charge_definition.currency,
            state: outstanding > 0 ? "outstanding" : "clear",
            status: assignment.status || "active",
          };
        }),
    [assignments.data, scopeIds],
  );
  const openBalances = new Map<string, number>();
  for (const row of rows) {
    openBalances.set(
      row.currency,
      (openBalances.get(row.currency) ?? 0) + row.outstanding,
    );
  }
  const openBalanceLabel = [...openBalances]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([code, amount]) => formatMoneyWithCode(amount, code))
    .join(" · ");
  const columns: Column<FinanceRow>[] = [
    {
      key: "charge",
      header: "Charge",
      sortable: true,
      minWidth: 190,
      accessor: (row) => (
        <span>
          <Link
            href={`/admin/charges/assignments/${row.id}`}
            className="block font-semibold underline-offset-4 hover:underline"
          >
            {row.charge}
          </Link>
          <span className="text-xs text-[var(--vms-ink-muted)]">
            {titleCase(row.assignment.charge_definition.recurrence)}
          </span>
        </span>
      ),
    },
    {
      key: "target",
      header: "Commercial space",
      sortable: true,
      minWidth: 165,
      accessor: (row) => (
        <Link
          href={`/admin/places/${row.target_id}`}
          className="underline-offset-4 hover:underline"
        >
          {row.target}
        </Link>
      ),
    },
    {
      key: "payer",
      header: "Responsible Party",
      sortable: true,
      minWidth: 165,
      accessor: (row) => row.payer,
    },
    {
      key: "outstanding",
      header: "Balance",
      sortable: true,
      minWidth: 155,
      className: "text-right",
      accessor: (row) => (
        <span className="whitespace-nowrap font-semibold tabular-nums">
          {formatMoneyWithCode(row.outstanding, row.currency)}
        </span>
      ),
    },
    {
      key: "state",
      header: "Collection",
      sortable: true,
      minWidth: 120,
      accessor: (row) => (
        <StatusBadge tone={row.state === "outstanding" ? "warning" : "success"}>
          {titleCase(row.state)}
        </StatusBadge>
      ),
    },
    {
      key: "status",
      header: "Assignment",
      sortable: true,
      minWidth: 115,
      accessor: (row) => titleCase(row.status),
    },
    {
      key: "open",
      header: "Actions",
      mobileHide: true,
      mobileAction: true,
      className: "w-28 text-right",
      minWidth: 104,
      accessor: (row) => (
        <Button asChild variant="ghost" size="sm">
          <Link href={`/admin/charges/assignments/${row.id}`}>
            Open assignment
          </Link>
        </Button>
      ),
    },
  ];
  const filters: FilterDefinition[] = [
    {
      field: "target_id",
      label: "Commercial space",
      type: "select",
      isSearchable: true,
      options: lettableSpaces.map((place) => ({
        value: place.id,
        label: place.name,
      })),
    },
    {
      field: "state",
      label: "Balance",
      type: "select",
      options: [
        { value: "outstanding", label: "Outstanding" },
        { value: "clear", label: "Clear" },
      ],
    },
    {
      field: "status",
      label: "Assignment status",
      type: "select",
      options: Array.from(new Set(rows.map((row) => row.status))).map(
        (status) => ({ value: status, label: titleCase(status) }),
      ),
    },
  ];
  const bulkActions: BulkAction[] = [
    {
      label: "Copy assignment IDs",
      icon: Copy,
      onClick: async (ids) => {
        try {
          await navigator.clipboard.writeText(ids.join("\n"));
          toast.success(`${ids.length} assignment IDs copied.`);
        } catch {
          toast.error("The browser could not copy the selected assignments.");
        }
      },
    },
  ];
  const summaryQueries =
    view === "arrears"
      ? [tree, relationships, assignments]
      : [tree, assignments];
  const summaryState: MetricDefinition["state"] = summaryQueries.some(
    (query) => query.isError && !query.data,
  )
    ? "error"
    : summaryQueries.some((query) => query.isPending)
      ? "loading"
      : "ready";
  const summaryStale = summaryQueries.some(
    (query) => query.isError && Boolean(query.data),
  );

  return (
    <CommercialShell
      title={view === "arrears" ? "Rent roll & arrears" : "Assignments"}
      description={
        view === "arrears"
          ? "Review occupied commercial spaces and prioritize balances by how long they have been outstanding."
          : "Review charge assignments, responsible business Parties, balances and collection status across this Site."
      }
      primaryAction={
        view === "register" && canManageFinance ? (
          <Button asChild>
            <Link href="/admin/charges/new">
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              Create charge
            </Link>
          </Button>
        ) : undefined
      }
    >
      {view === "arrears" ? (
        <>
          <MetricStrip
            label="Commercial rent roll metrics"
            metrics={[
              {
                icon: Landmark,
                label: "Spaces on rent roll",
                value: String(rentRoll.length),
                detail: summaryStale
                  ? "Last loaded; refresh failed"
                  : "Occupied spaces and vacant spaces with a balance",
                state: summaryState,
              },
              {
                icon: WalletCards,
                label: "Spaces with arrears",
                value: String(rentRoll.filter((row) => row.balance > 0).length),
                detail: summaryStale
                  ? "Last loaded; refresh failed"
                  : "Balances still needing collection",
                state: summaryState,
              },
              {
                icon: ReceiptText,
                label: "Past-due spaces",
                value: String(
                  rentRoll.filter(
                    (row) => row.bucket !== "current" && row.balance > 0,
                  ).length,
                ),
                detail: summaryStale
                  ? "Last loaded; refresh failed"
                  : "At least one balance is past its due date",
                state: summaryState,
              },
            ]}
          />
          <RentRollSection
            rows={rentRoll}
            isLoading={
              tree.isPending || relationships.isPending || assignments.isPending
            }
            errorMessage={
              tree.isError || relationships.isError || assignments.isError
                ? parseApiError(
                    tree.error || relationships.error || assignments.error,
                  ).message
                : null
            }
            isStale={
              (tree.isError && Boolean(tree.data)) ||
              (relationships.isError && Boolean(relationships.data)) ||
              (assignments.isError && Boolean(assignments.data))
            }
            onRetry={() => {
              void tree.refetch();
              void relationships.refetch();
              void assignments.refetch();
            }}
          />
        </>
      ) : (
        <>
          <MetricStrip
            label="Commercial finance metrics"
            metrics={[
              {
                icon: ReceiptText,
                label: "Assignments",
                value: String(rows.length),
                detail: summaryStale
                  ? "Last loaded; refresh failed"
                  : "For the selected Site hierarchy",
                state: summaryState,
              },
              {
                icon: WalletCards,
                label: "Outstanding",
                value: String(
                  rows.filter((row) => row.state === "outstanding").length,
                ),
                detail: summaryStale
                  ? "Last loaded; refresh failed"
                  : "Assignments with a positive balance",
                state: summaryState,
              },
              {
                icon: CircleDollarSign,
                label: "Open balance by currency",
                value: openBalanceLabel || "—",
                detail: summaryStale
                  ? "Last loaded; refresh failed"
                  : "Each charge currency is totaled separately",
                state: summaryState,
              },
            ]}
          />
          <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3 sm:p-4">
            <div className="mb-3 flex flex-col gap-3 border-b border-[var(--vms-line)] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold">Assignments</h2>
                <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                  Review each assigned charge, responsible Party, balance and
                  collection status for this commercial Site.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href="/admin/charges">
                    <Landmark className="h-4 w-4" aria-hidden="true" />
                    Definitions
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/admin/transactions">
                    <WalletCards className="h-4 w-4" aria-hidden="true" />
                    Payments
                  </Link>
                </Button>
              </div>
            </div>
            <DataTable
              data={rows}
              columns={columns}
              availableFilters={filters}
              searchPlaceholder="Search charges, spaces or responsible parties"
              selectable
              selectedRows={selected}
              onSelectionChange={setSelected}
              bulkActions={bulkActions}
              isLoading={tree.isPending || assignments.isPending}
              errorMessage={
                tree.isError || assignments.isError
                  ? parseApiError(tree.error || assignments.error).message
                  : null
              }
              isStale={
                (tree.isError || assignments.isError) &&
                (Boolean(tree.data) || Boolean(assignments.data))
              }
              onRetry={() => {
                void tree.refetch();
                void assignments.refetch();
              }}
              emptyMessage="No commercial charge assignments match this Site."
              tableLabel="Commercial charge assignments"
              mobileSummary={(row) => (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <strong className="block">{row.charge}</strong>
                      <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                        {row.target} · {row.payer}
                      </p>
                    </div>
                    <StatusBadge
                      tone={row.state === "outstanding" ? "warning" : "success"}
                    >
                      {titleCase(row.state)}
                    </StatusBadge>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[var(--vms-line)] pt-3 text-xs">
                    <div className="min-w-0">
                      <dt className="text-[var(--vms-ink-muted)]">Balance</dt>
                      <dd className="mt-0.5 truncate font-semibold tabular-nums">
                        {formatMoneyWithCode(row.outstanding, row.currency)}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[var(--vms-ink-muted)]">Next due</dt>
                      <dd className="mt-0.5 truncate font-medium">
                        {row.assignment.next_due_date
                          ? formatCalendarDate(row.assignment.next_due_date)
                          : "No open schedule"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-[var(--vms-ink-muted)]">
                        Assignment
                      </dt>
                      <dd className="mt-0.5 truncate font-medium">
                        {titleCase(row.status)}
                      </dd>
                    </div>
                  </dl>
                  <div className="border-t border-[var(--vms-line)] pt-2">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="min-h-11"
                    >
                      <Link href={`/admin/charges/assignments/${row.id}`}>
                        Open assignment
                        <ArrowRight
                          className="ml-2 h-4 w-4"
                          aria-hidden="true"
                        />
                      </Link>
                    </Button>
                  </div>
                </div>
              )}
            />
          </section>
        </>
      )}
    </CommercialShell>
  );
}
