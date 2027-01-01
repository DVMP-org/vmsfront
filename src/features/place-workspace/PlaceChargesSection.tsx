"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { myChargesApi } from "@/features/charges/my-charges/api";
import { ChargesActivityChart } from "@/features/charges/my-charges/ChargesActivityChart";
import {
  ALL_CHARGE_SERIES_KEYS,
  type ChargeSeriesKey,
} from "@/features/charges/my-charges/chart";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { qualifiedPlaceName } from "@/features/workspaces/catalog";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { formatMoney } from "@/lib/currency";
import { formatCalendarDate, formatCalendarMonthYear } from "@/lib/datetime";
import { titleCase } from "@/lib/strings";
import { cn } from "@/lib/utils";
import { allowedCadences, cadenceLabel } from "./cadence";
import {
  placeWorkspaceApi,
  type PlaceCharge,
  type PlaceChargeDefinition,
} from "./api";
import { usePlaceWorkspace } from "./PlaceWorkspaceShell";
import { StatusPill, Tabs, surfaceClass } from "./ui";

export function PlaceChargesSection() {
  const { place, party } = usePlaceWorkspace();
  const queryConfig = useMemo(
    () => ({
      charges_definition: { defaultValue: "" },
      charge: { defaultValue: "" },
      charges_tab: {
        defaultValue: "outstanding",
        deserialize: (value: string | null) =>
          value && ["outstanding", "paid", "all"].includes(value)
            ? value
            : "outstanding",
      },
    }),
    [],
  );
  const { initializeFromUrl, syncToUrl } = useUrlQuerySync({
    config: queryConfig,
    skipInitialSync: true,
  });
  const [definitionId, setDefinitionId] = useState<string | null>(
    () => initializeFromUrl("charges_definition") || null,
  );
  const [tab, setTab] = useState<"outstanding" | "paid" | "all">(
    () => initializeFromUrl("charges_tab") || "outstanding",
  );
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initializeFromUrl("charge") || null,
  );
  const [acknowledging, setAcknowledging] = useState<PlaceCharge | null>(null);
  useEffect(() => {
    syncToUrl({
      charges_definition: definitionId ?? "",
      charges_tab: tab,
    });
  }, [definitionId, syncToUrl, tab]);
  useEffect(() => {
    const linkedChargeId = initializeFromUrl("charge");
    if (!linkedChargeId) return;
    setTab("all");
    setSelectedId(linkedChargeId);
    const url = new URL(window.location.href);
    url.searchParams.delete("charge");
    window.history.replaceState({}, "", url);
  }, [initializeFromUrl]);
  const definitions = useQuery({
    queryKey: ["place-charge-definitions", place.id, party.id],
    queryFn: () => placeWorkspaceApi.chargeDefinitions(place.id),
    retry: false,
  });
  /** All schedules, not just one table page, so chart totals stay true. */
  const history = useQuery({
    queryKey: ["place-charge-activity", place.id, party.id, definitionId],
    queryFn: () =>
      placeWorkspaceApi.chargeHistory(place.id, definitionId ?? undefined),
    retry: false,
  });
  const [visibleSeries, setVisibleSeries] = useState<Set<ChargeSeriesKey>>(
    () => new Set(ALL_CHARGE_SERIES_KEYS),
  );
  const toggleSeries = (key: ChargeSeriesKey) =>
    setVisibleSeries((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const historyItems = useMemo(() => history.data?.items ?? [], [history.data]);
  const historyGroups = useMemo(() => {
    const byCurrency = new Map<string, PlaceCharge[]>();
    for (const item of historyItems) {
      const key = item.currency || "NGN";
      const bucket = byCurrency.get(key) ?? [];
      bucket.push(item);
      byCurrency.set(key, bucket);
    }
    return [...byCurrency.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([groupCurrency, items]) => ({
        currency: groupCurrency,
        items,
      }));
  }, [historyItems]);
  const pay = useMutation({
    mutationFn: myChargesApi.pay,
    onSuccess: (checkout) => window.location.assign(checkout.authorization_url),
  });
  const items = historyItems;
  const definitionRows = useMemo(
    () => definitions.data?.items ?? [],
    [definitions.data],
  );
  const selectedDefinition = definitionRows.find(
    (row) => row.definition_id === definitionId,
  );
  const currency = items[0]?.currency ?? definitionRows[0]?.currency;
  const isOpen = (item: PlaceCharge) =>
    Number(item.balance) > 0 && item.status !== "void";
  // One ledger for the Place. The caller's own charges drive the headline
  // figure and the Pay affordances; every row names who is responsible.
  const mineItems = items.filter((item) => item.is_mine !== false);
  const openItems = items.filter(isOpen);
  const ownOpenItems = mineItems.filter(isOpen);
  const outstanding = ownOpenItems.reduce(
    (total, item) => total + Number(item.balance),
    0,
  );
  const nextDue = [...ownOpenItems].sort(
    (left, right) =>
      new Date(left.due_date).getTime() - new Date(right.due_date).getTime(),
  )[0];
  const types = Array.from(
    new Set(items.map((item) => item.recurrence).filter(Boolean)),
  ) as string[];
  const statuses = Array.from(
    new Set(items.map((item) => item.status).filter(Boolean)),
  ).sort();
  const definitionTypes = Array.from(
    new Set(definitionRows.map((row) => row.recurrence).filter(Boolean)),
  ).sort();
  const definitionStatuses = Array.from(
    new Set(definitionRows.map((row) => row.status).filter(Boolean)),
  ).sort();
  const filtered = items.filter((item) =>
    tab === "all" ? true : tab === "outstanding" ? isOpen(item) : !isOpen(item),
  );
  const selected =
    filtered.find((item) => item.id === selectedId) ?? filtered[0] ?? null;
  const owed = (item: PlaceCharge) =>
    Number(item.amount) - Number(item.balance);
  const canPayItem = (item: PlaceCharge) =>
    item.can_pay && item.status === "scheduled" && Number(item.balance) > 0;
  /** Who holds this charge, in the caller's own terms. */
  const responsibilityCopy = (item: PlaceCharge) => {
    const ended = Boolean(
      item.responsible_party_status &&
      item.responsible_party_status !== "active",
    );
    if (!item.responsible_party_name) {
      return "This charge belongs to the Place, so anyone living here can pay it.";
    }
    if (item.is_mine !== false) {
      return ended
        ? "You were responsible for this charge; the agreement that billed it has ended."
        : "You are responsible for this charge.";
    }
    return ended
      ? `Was ${item.responsible_party_name}'s charge; that responsibility has ended.`
      : `Responsible: ${item.responsible_party_name}.`;
  };
  const selectDefinition = (id: string) => {
    setDefinitionId(id);
    setSelectedId(null);
    setTab("outstanding");
  };
  const definitionColumns: Column<PlaceChargeDefinition>[] = [
    {
      key: "title",
      header: "Charge",
      sortable: true,
      minWidth: 220,
      accessor: (row) => (
        <span className="min-w-0">
          <button
            type="button"
            onClick={() => selectDefinition(row.definition_id)}
            className="block max-w-[18rem] truncate text-left font-semibold text-[var(--vms-ink)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            {row.title}
          </button>
          <span className="mt-0.5 block text-[11px] text-[var(--vms-ink-muted)]">
            {cadenceLabel(
              row.is_flexible
                ? (row.acknowledged_cadence ?? row.recurrence)
                : row.recurrence,
            )}
            {row.is_flexible ? " · acknowledged" : ""}
          </span>
        </span>
      ),
    },
    {
      key: "outstanding",
      header: "Outstanding",
      sortable: true,
      className: "text-right",
      accessor: (row) => (
        <span className="whitespace-nowrap font-semibold tabular-nums">
          {formatMoney(row.outstanding, row.currency)}
        </span>
      ),
    },
    {
      key: "outstanding_mine",
      header: "Yours",
      sortable: true,
      className: "text-right",
      sortValue: (row) => Number(row.outstanding_mine ?? 0),
      accessor: (row) => (
        <span className="whitespace-nowrap tabular-nums text-[var(--vms-ink)]">
          {Number(row.outstanding_mine ?? 0) > 0
            ? formatMoney(row.outstanding_mine ?? 0, row.currency)
            : "—"}
        </span>
      ),
    },
    {
      key: "next_due_date",
      header: "Next due",
      sortable: true,
      responsiveHide: "sm",
      accessor: (row) =>
        row.next_due_date ? formatCalendarDate(row.next_due_date) : "—",
    },
    {
      key: "open_count",
      header: "Schedules",
      sortable: true,
      responsiveHide: "md",
      className: "text-center",
      accessor: (row) => `${row.open_count} open / ${row.schedule_count}`,
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      accessor: (row) => <StatusPill status={row.status} />,
    },
    {
      key: "actions",
      header: "Open",
      className: "text-right",
      minWidth: 72,
      mobileHide: true,
      mobileAction: true,
      accessor: (row) => (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Open ${row.title}`}
          onClick={() => selectDefinition(row.definition_id)}
        >
          <ChevronRight aria-hidden className="h-4 w-4" />
        </Button>
      ),
    },
  ];
  const scheduleColumns: Column<PlaceCharge>[] = [
    {
      key: "due_date",
      header: "Due date",
      sortable: true,
      minWidth: 130,
      accessor: (item) => (
        <span className="whitespace-nowrap">
          <span className="block text-xs text-[var(--vms-ink)]">
            {formatCalendarDate(item.due_date)}
          </span>
          <span className="block text-[11px] text-[var(--vms-ink-muted)]">
            {formatCalendarMonthYear(item.due_date)}
          </span>
        </span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      sortable: true,
      className: "text-right",
      accessor: (item) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatMoney(item.amount, item.currency)}
        </span>
      ),
    },
    {
      key: "paidAmount",
      header: "Paid",
      sortable: true,
      responsiveHide: "md",
      className: "text-right",
      sortValue: (item) => owed(item),
      accessor: (item) =>
        item.display_status === "closed" ? (
          <span className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
            Closed
          </span>
        ) : (
          <span className="whitespace-nowrap tabular-nums">
            {formatMoney(owed(item), item.currency)}
          </span>
        ),
    },
    {
      key: "balance",
      header: "Balance",
      sortable: true,
      className: "text-right",
      sortValue: (item) => Number(item.balance),
      accessor: (item) => (
        <span className="whitespace-nowrap font-semibold tabular-nums">
          {formatMoney(item.balance, item.currency)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      accessor: (item) => (
        <StatusPill status={item.display_status ?? item.status} />
      ),
    },
    {
      key: "actions",
      header: "View",
      className: "text-right",
      minWidth: 72,
      mobileHide: true,
      mobileAction: true,
      accessor: (item) => (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`View charge due ${formatCalendarDate(item.due_date)}`}
          onClick={() => setSelectedId(item.id)}
        >
          <ChevronRight aria-hidden className="h-4 w-4" />
        </Button>
      ),
    },
  ];
  const definitionOutstanding = definitionRows.reduce(
    (total, row) => total + Number(row.outstanding || 0),
    0,
  );
  const definitionPaid = definitionRows.reduce(
    (total, row) => total + Number(row.paid || 0),
    0,
  );
  const openDefinitionCount = definitionRows.filter(
    (row) => Number(row.outstanding || 0) > 0,
  ).length;
  const nextDefinitionDue = [...definitionRows]
    .filter((row) => row.next_due_date)
    .sort(
      (left, right) =>
        new Date(left.next_due_date!).getTime() -
        new Date(right.next_due_date!).getTime(),
    )[0];
  const overdueCount = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return historyItems.filter(
      (item) =>
        item.status !== "void" &&
        Number(item.balance) > 0 &&
        new Date(item.due_date).getTime() < startOfToday.getTime(),
    ).length;
  }, [historyItems]);
  const definitionsState = definitions.isPending
    ? "loading"
    : definitions.isError
      ? "error"
      : "ready";
  const historyState = history.isPending
    ? "loading"
    : history.isError
      ? "error"
      : "ready";

  if (!definitionId) {
    return (
      <div className="space-y-4">
        <MetricStrip
          label="Charge summary"
          metrics={[
            {
              label: "Outstanding",
              value: formatMoney(definitionOutstanding, currency),
              detail: `Across ${openDefinitionCount} open charge definition${openDefinitionCount === 1 ? "" : "s"}`,
              attention: definitionOutstanding > 0,
              state: definitionsState,
            },
            {
              label: "Paid to date",
              value: formatMoney(definitionPaid, currency),
              detail: "Settled against this Place",
              state: definitionsState,
            },
            {
              label: "Next due",
              value: nextDefinitionDue
                ? formatCalendarDate(nextDefinitionDue.next_due_date)
                : "Nothing scheduled",
              detail: nextDefinitionDue
                ? `${nextDefinitionDue.title} · ${formatMoney(nextDefinitionDue.outstanding, nextDefinitionDue.currency)}`
                : "No upcoming due date",
              state: definitionsState,
            },
            {
              label: "Overdue",
              value: String(overdueCount),
              detail:
                overdueCount === 0
                  ? "Nothing past due"
                  : `Charge${overdueCount === 1 ? "" : "s"} past their due date`,
              attention: overdueCount > 0,
              state: historyState,
            },
          ]}
        />

        {history.isPending && !history.data ? (
          <div
            role="status"
            aria-label="Loading charge activity"
            className="h-72 animate-pulse motion-reduce:animate-none rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)]"
          />
        ) : history.isError && !history.data ? (
          <p
            role="alert"
            className="rounded-lg border border-[var(--vms-warning-accent)] bg-[var(--vms-warning-subtle)] px-3 py-2.5 text-sm text-[var(--vms-ink)]"
          >
            Charge activity could not be loaded.{" "}
            {parseApiError(history.error).message}
          </p>
        ) : historyGroups.length ? (
          <div className="space-y-4">
            {historyGroups.map((group) => (
              <ChargesActivityChart
                key={group.currency}
                items={group.items}
                currency={group.currency}
                visible={visibleSeries}
                onToggle={toggleSeries}
                title={`Charge activity · ${group.currency}`}
                description="Monthly billed, paid and outstanding balances across every charge for this Place."
              />
            ))}
          </div>
        ) : null}

        <DataTable
          data={definitionRows}
          columns={definitionColumns}
          searchPlaceholder="Search charge definitions..."
          initialSort="outstanding:desc"
          pageSize={10}
          getRowId={(row) => row.definition_id}
          onRowClick={(row) => selectDefinition(row.definition_id)}
          emptyMessage="No charges assigned. Bills raised against this Place will appear here."
          isLoading={definitions.isPending && !definitions.data}
          isFetching={definitions.isFetching}
          isStale={definitions.isError && Boolean(definitions.data)}
          errorMessage={
            definitions.isError
              ? parseApiError(definitions.error).message
              : null
          }
          onRetry={() => void definitions.refetch()}
          availableFilters={[
            {
              field: "status",
              label: "Status",
              type: "select",
              options: definitionStatuses.map((status) => ({
                value: status,
                label: titleCase(status),
              })),
            },
            {
              field: "recurrence",
              label: "Cadence",
              type: "select",
              options: definitionTypes.map((recurrence) => ({
                value: recurrence,
                label: cadenceLabel(recurrence),
              })),
            },
          ]}
          tableLabel={`Charge definitions for ${qualifiedPlaceName(place)}`}
          urlStateKey="charges-definitions"
          stickyFirstColumn
          enableCardView={false}
          mobileSummary={(row) => (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-[var(--vms-ink)]">
                    {row.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                    {cadenceLabel(
                      row.is_flexible
                        ? (row.acknowledged_cadence ?? row.recurrence)
                        : row.recurrence,
                    )}
                    {row.is_flexible ? " · acknowledged" : ""}
                  </p>
                </div>
                <StatusPill status={row.status} />
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[var(--vms-line)] pt-2 text-sm">
                <div>
                  <dt className="text-xs text-[var(--vms-ink-muted)]">
                    Outstanding
                  </dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">
                    {formatMoney(row.outstanding, row.currency)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--vms-ink-muted)]">Yours</dt>
                  <dd className="mt-0.5 tabular-nums">
                    {Number(row.outstanding_mine ?? 0) > 0
                      ? formatMoney(row.outstanding_mine ?? 0, row.currency)
                      : "—"}
                  </dd>
                </div>
              </dl>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--vms-line)] pt-2">
                <span className="text-xs text-[var(--vms-ink-muted)]">
                  {row.next_due_date
                    ? `Next due ${formatCalendarDate(row.next_due_date)}`
                    : "No due date"}{" "}
                  · {row.open_count} open / {row.schedule_count}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  aria-label={`Open ${row.title}`}
                  onClick={() => selectDefinition(row.definition_id)}
                >
                  View charges
                </Button>
              </div>
            </div>
          )}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setDefinitionId(null);
            setSelectedId(null);
          }}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--vms-radius-control)] px-2 text-xs font-semibold text-[var(--vms-ink-muted)] transition-colors hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)]"
        >
          <ArrowLeft aria-hidden className="h-3.5 w-3.5" />
          All charges
        </button>
        <p className="text-xs text-[var(--vms-ink-muted)]">
          {selectedDefinition?.title ?? "Charge detail"} ·{" "}
          {cadenceLabel(
            selectedDefinition?.is_flexible
              ? (selectedDefinition.acknowledged_cadence ??
                  selectedDefinition.recurrence)
              : (selectedDefinition?.recurrence ?? items[0]?.recurrence),
          )}
        </p>
      </div>
      <div
        className={cn(
          surfaceClass,
          "flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5",
        )}
      >
        <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--vms-ink-muted)]">
              Outstanding balance
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-[var(--vms-ink)]">
              {formatMoney(outstanding, currency)}
            </p>
            <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
              across {openItems.length} charge
              {openItems.length === 1 ? "" : "s"}
            </p>
          </div>
          <div className="border-l border-[var(--vms-line)] pl-5 sm:pl-10">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--vms-ink-muted)]">
              Next due
            </p>
            <p className="mt-1 text-lg font-semibold tracking-[-0.02em] text-[var(--vms-ink)]">
              {nextDue
                ? formatCalendarDate(nextDue.due_date)
                : "Nothing scheduled"}
            </p>
            {nextDue ? (
              <>
                <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                  Next payment {formatMoney(nextDue.balance, nextDue.currency)}{" "}
                  ·{" "}
                  {cadenceLabel(
                    nextDue.acknowledged_cadence ?? nextDue.recurrence,
                  )}
                  {nextDue.is_recurring ? " · recurring" : " · one-off"}
                </p>
                {nextDue.is_flexible ? (
                  <p className="mt-0.5 text-[11px] leading-4 text-[var(--vms-ink-muted)]">
                    Baseline {cadenceLabel(nextDue.recurrence)} ·{" "}
                    {nextDue.acknowledged_cadence
                      ? `acknowledged ${cadenceLabel(nextDue.acknowledged_cadence)}`
                      : "not acknowledged yet"}
                  </p>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
        {nextDue && canPayItem(nextDue) ? (
          <Button
            isLoading={pay.isPending && pay.variables === nextDue.id}
            onClick={() => pay.mutate(nextDue.id)}
          >
            Pay now
          </Button>
        ) : null}
      </div>

      {pay.isError ? (
        <p
          role="alert"
          className="rounded-lg border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] px-3 py-2 text-sm text-[var(--vms-danger)]"
        >
          {parseApiError(pay.error).message}
        </p>
      ) : null}

      <Tabs
        label="Charge filters"
        value={tab}
        onChange={(value) => {
          setTab(value);
          setSelectedId(null);
        }}
        tabs={[
          {
            value: "outstanding",
            label: "Outstanding",
            count: openItems.length,
          },
          {
            value: "paid",
            label: "Settled",
            count: items.length - openItems.length,
          },
          { value: "all", label: "All", count: items.length },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,23rem)] lg:items-start">
        <div className="min-w-0">
          <DataTable
            data={filtered}
            columns={scheduleColumns}
            searchPlaceholder="Search due dates, amounts or status..."
            initialSort="due_date:asc"
            pageSize={20}
            getRowId={(item) => item.id}
            onRowClick={(item) => setSelectedId(item.id)}
            emptyMessage="No due dates yet for this charge."
            isLoading={history.isPending && !history.data}
            isFetching={history.isFetching}
            isStale={history.isError && Boolean(history.data)}
            errorMessage={
              history.isError ? parseApiError(history.error).message : null
            }
            onRetry={() => void history.refetch()}
            availableFilters={[
              {
                field: "due_date",
                label: "Due date",
                type: "date-range",
              },
              {
                field: "recurrence",
                label: "Type",
                type: "select",
                options: types.map((recurrence) => ({
                  value: recurrence,
                  label: cadenceLabel(recurrence),
                })),
              },
            ]}
            tableLabel={`Charges for ${qualifiedPlaceName(place)}`}
            urlStateKey="charges-schedules"
            stickyFirstColumn
            enableCardView={false}
            mobileSummary={(item) => (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--vms-ink)]">
                      {formatCalendarDate(item.due_date)}
                    </p>
                    <p className="text-xs text-[var(--vms-ink-muted)]">
                      {formatCalendarMonthYear(item.due_date)}
                    </p>
                  </div>
                  <StatusPill status={item.display_status ?? item.status} />
                </div>
                <dl className="grid grid-cols-3 gap-3 border-t border-[var(--vms-line)] pt-2 text-xs">
                  <div className="min-w-0">
                    <dt className="text-[var(--vms-ink-muted)]">Amount</dt>
                    <dd className="mt-0.5 break-words font-semibold tabular-nums">
                      {formatMoney(item.amount, item.currency)}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[var(--vms-ink-muted)]">Paid</dt>
                    <dd className="mt-0.5 break-words tabular-nums">
                      {item.display_status === "closed"
                        ? "Closed"
                        : formatMoney(owed(item), item.currency)}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[var(--vms-ink-muted)]">Balance</dt>
                    <dd className="mt-0.5 break-words font-semibold tabular-nums">
                      {formatMoney(item.balance, item.currency)}
                    </dd>
                  </div>
                </dl>
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  aria-label={`View charge due ${formatCalendarDate(item.due_date)}`}
                  onClick={() => setSelectedId(item.id)}
                >
                  View details
                </Button>
              </div>
            )}
            rowClassName={(item) =>
              selected?.id === item.id ? "bg-[var(--vms-surface-subtle)]" : ""
            }
          />
        </div>

        {selected ? (
          <aside className="min-w-0 lg:sticky lg:top-4">
            <div className={cn(surfaceClass, "px-4 py-4 sm:px-5 sm:py-5")}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-semibold leading-6 tracking-[-0.01em] text-[var(--vms-ink)]">
                    {selected.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                    {cadenceLabel(selected.recurrence)} ·{" "}
                    {qualifiedPlaceName(place)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Close charge details"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)]"
                >
                  ×
                </button>
              </div>
              <div className="mt-2">
                <StatusPill
                  status={selected.display_status ?? selected.status}
                />
              </div>
              <p className="mt-2 text-xs leading-5 text-[var(--vms-ink-muted)]">
                {responsibilityCopy(selected)}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-3 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--vms-ink-muted)]">
                    Balance due
                  </p>
                  <p className="mt-0.5 text-base font-semibold tabular-nums text-[var(--vms-ink)]">
                    {formatMoney(selected.balance, selected.currency)}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-3 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--vms-ink-muted)]">
                    Due date
                  </p>
                  <p className="mt-0.5 text-base font-semibold text-[var(--vms-ink)]">
                    {formatCalendarDate(selected.due_date)}
                  </p>
                </div>
              </div>

              <dl className="mt-4 space-y-1.5 border-t border-[var(--vms-line)] pt-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[var(--vms-ink-muted)]">Charge amount</dt>
                  <dd className="font-semibold tabular-nums text-[var(--vms-ink)]">
                    {formatMoney(selected.amount, selected.currency)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[var(--vms-ink-muted)]">Amount paid</dt>
                  <dd className="font-semibold tabular-nums text-[var(--vms-ink)]">
                    {formatMoney(owed(selected), selected.currency)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-[var(--vms-line)] pt-1.5">
                  <dt className="font-semibold text-[var(--vms-ink)]">
                    Balance due
                  </dt>
                  <dd className="font-semibold tabular-nums text-[var(--vms-ink)]">
                    {formatMoney(selected.balance, selected.currency)}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 border-t border-[var(--vms-line)] pt-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--vms-ink-muted)]">
                  Billing frequency
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[var(--vms-ink)]">
                  {cadenceLabel(selected.recurrence)}
                  {selected.is_recurring ? " · recurring" : " · one-off"}
                </p>
                {selected.is_flexible ? (
                  <p className="mt-1 text-[11px] leading-4 text-[var(--vms-ink-muted)]">
                    Baseline {cadenceLabel(selected.recurrence)}
                    {selected.acknowledged_cadence
                      ? ` · acknowledged ${cadenceLabel(selected.acknowledged_cadence)}`
                      : " · frequency not acknowledged"}
                    {selected.cadence_changeable === false ? (
                      <span className="ml-2">
                        Payments have started, so the frequency is fixed.
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAcknowledging(selected)}
                        className="ml-2 font-semibold text-[var(--vms-action)] underline underline-offset-4"
                      >
                        {selected.acknowledged_cadence
                          ? "Change frequency"
                          : "Acknowledge frequency"}
                      </button>
                    )}
                  </p>
                ) : null}
              </div>

              {canPayItem(selected) ? (
                <Button
                  className="mt-4 w-full"
                  isLoading={pay.isPending && pay.variables === selected.id}
                  onClick={() => pay.mutate(selected.id)}
                >
                  Pay {formatMoney(selected.balance, selected.currency)}
                </Button>
              ) : selected.pay_blocked_reason ? (
                <p className="mt-4 rounded-md bg-[var(--vms-surface-subtle)] px-3 py-2 text-xs leading-5 text-[var(--vms-ink-muted)]">
                  {selected.pay_blocked_reason}
                </p>
              ) : null}

              <div className="mt-4 border-t border-[var(--vms-line)] pt-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--vms-ink-muted)]">
                  Payments
                </p>
                <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
                  {selected.display_status === "paid" ||
                  selected.display_status === "closed"
                    ? "Settled by a waiver. No payment was received for this charge."
                    : Number(owed(selected)) > 0
                      ? `${formatMoney(owed(selected), selected.currency)} received against this charge.`
                      : "No payments recorded for this charge yet."}
                </p>
              </div>
            </div>
          </aside>
        ) : null}
      </div>

      {acknowledging ? (
        <ChargeCadenceModal
          placeId={place.id}
          charge={acknowledging}
          onClose={() => setAcknowledging(null)}
        />
      ) : null}
    </div>
  );
}

function ChargeCadenceModal({
  placeId,
  charge,
  onClose,
}: {
  placeId: string;
  charge: PlaceCharge;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const selectable = charge.cadence_selectable !== false;
  const options = selectable
    ? allowedCadences(charge.recurrence)
    : [charge.recurrence ?? allowedCadences(charge.recurrence)[0]];
  const [cadence, setCadence] = useState(
    charge.acknowledged_cadence ?? charge.recurrence ?? options[0],
  );
  const [note, setNote] = useState("");
  const mutation = useMutation({
    mutationFn: () =>
      placeWorkspaceApi.acknowledgeCharge(placeId, charge.assignment_id!, {
        cadence,
        note: note.trim() || null,
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["place-charges"] });
      client.invalidateQueries({ queryKey: ["place-charge-definitions"] });
      client.invalidateQueries({ queryKey: ["place-charge-activity"] });
      onClose();
    },
  });
  const changed = cadence !== charge.acknowledged_cadence;
  const requestError = mutation.isError ? parseApiError(mutation.error) : null;
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, {
        ...(selectable ? { cadence: "charge-cadence" } : {}),
        note: "charge-cadence-note",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const requestErrorAlert =
    requestError &&
    (mappedRequestErrors.hasUnmappedErrors ||
      !Object.keys(mappedRequestErrors.errors).length)
      ? requestError.message
      : null;
  const plan = useQuery({
    queryKey: ["place-charge-plan", placeId, charge.assignment_id],
    queryFn: () =>
      placeWorkspaceApi.chargeInstallmentPlan(placeId, charge.assignment_id!),
    enabled: Boolean(charge.assignment_id),
    retry: false,
  });
  const option = plan.data?.options.find((item) => item.cadence === cadence);
  const preview = option
    ? `${option.installment_count} ${cadenceLabel(option.cadence).toLowerCase()} ${
        option.installment_count === 1 ? "payment" : "payments"
      } of ${formatMoney(option.installment_amount, plan.data?.currency)}`
    : null;
  const rounding =
    option && option.last_installment_amount !== option.installment_amount
      ? `Final payment ${formatMoney(option.last_installment_amount, plan.data?.currency)}.`
      : null;

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="sm"
      title="Acknowledge this fee"
      description={`${charge.title} totals ${
        plan.data
          ? formatMoney(plan.data.tenure_total, plan.data.currency)
          : formatMoney(charge.amount, charge.currency)
      } for the tenure. The frequency only decides how that total is paid.`}
    >
      <div className="space-y-4">
        <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-3 py-2.5 text-xs leading-5">
          <span className="text-[var(--vms-ink-muted)]">Baseline </span>
          <span className="font-semibold text-[var(--vms-ink)]">
            {cadenceLabel(charge.recurrence)}
          </span>
          <span className="text-[var(--vms-ink-muted)]"> · Acknowledged </span>
          <span className="font-semibold text-[var(--vms-ink)]">
            {cadenceLabel(cadence)}
          </span>
        </div>
        {preview ? (
          <div
            aria-live="polite"
            className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3 py-2.5 text-sm"
          >
            <p className="font-semibold text-[var(--vms-ink)]">{preview}</p>
            <p className="mt-0.5 text-xs leading-5 text-[var(--vms-ink-muted)]">
              {rounding ??
                "Same total every cycle; only the number of payments changes."}
            </p>
          </div>
        ) : null}
        {selectable ? (
          <Field
            id="charge-cadence"
            label="How often will you pay?"
            description="Only the same or a longer cycle than the baseline is allowed."
            required
            error={mappedRequestErrors.errors["charge-cadence"]}
          >
            {(control) => (
              <select
                {...control}
                value={cadence}
                onChange={(event) => {
                  setCadence(event.target.value);
                  if (mutation.isError) mutation.reset();
                }}
                className={fieldControlClassName}
              >
                {options.map((option) => (
                  <option key={option} value={option}>
                    {cadenceLabel(option)}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ) : (
          <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
            This Site bills the charge at the office&apos;s cadence. Acknowledge
            it to open the schedule.
          </p>
        )}
        <Field
          id="charge-cadence-note"
          label="Note"
          description="Optional. Visible to the place administrator."
          error={mappedRequestErrors.errors["charge-cadence-note"]}
        >
          {(control) => (
            <textarea
              {...control}
              rows={2}
              maxLength={500}
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
                if (mutation.isError) mutation.reset();
              }}
              placeholder="Anything the administrator should know"
              className={fieldControlClassName}
            />
          )}
        </Field>
        {plan.data && !plan.data.changeable ? (
          <p className="rounded-[var(--vms-radius-control)] border border-[var(--vms-warning)] bg-[var(--vms-warning-subtle)] px-3 py-2 text-xs leading-5 text-[var(--vms-ink)]">
            A payment or adjustment already exists on this charge, so its
            frequency can no longer change.
          </p>
        ) : null}
        {requestErrorAlert ? (
          <InlineAlert tone="danger" title="Fee could not be acknowledged">
            {requestErrorAlert}
          </InlineAlert>
        ) : null}
        <div className="flex flex-col-reverse gap-2 border-t border-[var(--vms-line)] pt-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => mutation.mutate()}
            isLoading={mutation.isPending}
            disabled={!changed || plan.data?.changeable === false}
          >
            {changed
              ? `Acknowledge ${cadenceLabel(cadence)}`
              : "Already acknowledged"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
