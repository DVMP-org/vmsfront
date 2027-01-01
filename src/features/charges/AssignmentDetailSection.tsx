"use client";

import { type QueryContext } from "@/lib/query-keys";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, CheckCircle2, ReceiptText } from "lucide-react";
import { FacetPicker, type FacetItem } from "@/components/facets/FacetPicker";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import {
  FinancialAreaChart,
  type FinancialAreaPoint,
} from "@/components/ui/FinancialAreaChart";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { Modal } from "@/components/ui/Modal";
import { formatMoneyWithCode } from "@/lib/currency";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { formatCalendarDate, formatCalendarMonthYear } from "@/lib/datetime";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { chargesApi, type Assignment, type Schedule } from "./api";
import {
  ActionPanel,
  Fact,
  InlineError,
  InlineFailure,
  PageSkeleton,
  RestrictedState,
  StaleRefreshNotice,
  TableSkeleton,
} from "./ChargeWorkspacePrimitives";
import { BulkWaiverDrawer, ScheduleWaiverDrawer } from "./WaiverDrawers";
import { scheduleStatusLabel } from "./chargeWorkspaceUtils";

export function AssignmentDetail({
  id,
  contextKey,
  allow,
}: {
  id: string;
  contextKey: QueryContext;
  allow: (permission: string) => boolean;
}) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [newParty, setNewParty] = useState<FacetItem | null>(null);
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmTransfer, setConfirmTransfer] = useState(false);
  const [waiverSchedule, setWaiverSchedule] = useState<Schedule | null>(null);
  const [selectedSchedules, setSelectedSchedules] = useState<Set<string>>(
    new Set(),
  );
  const [bulkWaiverOpen, setBulkWaiverOpen] = useState(false);
  const [trendView, setTrendView] = useState<"monthly" | "cumulative">(
    "monthly",
  );
  const canLeave = useUnsavedChanges(!!newParty || !!reason);
  const query = useQuery({
    queryKey: ["charges", contextKey, "assignment", id],
    queryFn: () => chargesApi.assignment(id),
  });
  const schedules = useQuery({
    queryKey: ["charges", contextKey, "schedules", id, page],
    queryFn: () => chargesApi.schedules(id, page),
    enabled: allow("list"),
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === contextKey &&
      previousQuery.queryKey[3] === id
        ? previousData
        : undefined,
  });
  const mutation = useMutation({
    mutationFn: (operation: "transfer" | "assign") => {
      if (operation === "assign") {
        return chargesApi.assignResponsibility(id, {
          responsible_party_id: newParty!.value,
        });
      }
      return chargesApi.transfer(id, {
        responsible_party_id: newParty!.value,
        expected_responsibility_id: query.data!.current_responsibility!.id,
        reason: reason.trim(),
      });
    },
    onSuccess: () => {
      setNewParty(null);
      setReason("");
      void queryClient.invalidateQueries({
        queryKey: ["charges", contextKey],
      });
    },
  });
  const requestError = mutation.isError
    ? parseApiError(mutation.error)
    : null;
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, {
        responsible_party_id: "charge-new-responsible",
        reason: "charge-transfer-reason",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const fieldErrors = { ...mappedRequestErrors.errors, ...errors };
  const requestErrorAlert =
    requestError &&
    (mappedRequestErrors.hasUnmappedErrors ||
      !Object.keys(mappedRequestErrors.errors).length)
      ? requestError.message
      : null;
  const clearFieldError = (fieldId: string) => {
    setErrors((current) => {
      if (!current[fieldId]) return current;
      const next = { ...current };
      delete next[fieldId];
      return next;
    });
    if (mutation.isError) mutation.reset();
  };
  const scheduleTrend = useMemo<FinancialAreaPoint[]>(() => {
    const buckets = new Map<string, FinancialAreaPoint>();
    for (const schedule of schedules.data?.items ?? []) {
      if (schedule.status === "void") continue;
      const month = schedule.due_date.slice(0, 7);
      const bucket = buckets.get(month) ?? {
        label: formatCalendarMonthYear(`${month}-01`),
        currency: schedule.currency,
        primary: 0,
        secondary: 0,
      };
      bucket.primary += Number(schedule.balance);
      bucket.secondary = (bucket.secondary ?? 0) + Number(schedule.amount);
      buckets.set(month, bucket);
    }
    return [...buckets.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([, point]) => point);
  }, [schedules.data]);
  /**
   * Running totals across the term. Evenly billed schedules flatten the
   * per-month view, while the cumulative view shows the balance the payer still
   * owes at each month and the gap against what was billed.
   */
  const scheduleCumulative = useMemo<FinancialAreaPoint[]>(() => {
    let remaining = 0;
    let billed = 0;
    return scheduleTrend.map((point) => {
      remaining += point.primary;
      billed += point.secondary ?? 0;
      return { ...point, primary: remaining, secondary: billed };
    });
  }, [scheduleTrend]);

  if (query.isPending) return <PageSkeleton label="Loading assignment" />;
  if (query.isError && !query.data) {
    return (
      <InlineFailure
        title="Assignment unavailable"
        error={query.error}
        onRetry={() => query.refetch()}
      />
    );
  }

  const assignment = query.data;
  const definition = assignment.charge_definition;
  const isFlexible = Boolean(definition.is_flexible);
  const awaitingCadence = isFlexible && (schedules.data?.total ?? 0) === 0;
  const scheduleColumns: Column<Schedule>[] = [
    {
      key: "due_date",
      header: "Due date",
      accessor: (schedule) => (
        <time dateTime={schedule.due_date}>
          {formatCalendarDate(schedule.due_date)}
        </time>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      accessor: (schedule) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatMoneyWithCode(schedule.amount, schedule.currency)}
        </span>
      ),
    },
    {
      key: "balance",
      header: "Balance",
      accessor: (schedule) => (
        <span className="whitespace-nowrap font-semibold tabular-nums">
          {formatMoneyWithCode(schedule.balance, schedule.currency)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      accessor: (schedule) => (
        <Badge
          variant={
            schedule.status === "paid"
              ? "success"
              : schedule.status === "void"
                ? "danger"
                : "neutral"
          }
        >
          {scheduleStatusLabel(schedule)}
        </Badge>
      ),
    },
    ...(allow("update")
      ? [
          {
            key: "adjustment",
            header: "Adjust",
            className: "text-right",
            accessor: (schedule: Schedule) => (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setWaiverSchedule(schedule)}
              >
                History
              </Button>
            ),
          } satisfies Column<Schedule>,
        ]
      : []),
  ];
  const waivableSchedules = (schedules.data?.items ?? []).filter(
    (schedule) =>
      selectedSchedules.has(schedule.id) &&
      schedule.status === "scheduled" &&
      Number(schedule.balance) > 0,
  );
  const skippedSelectedCount = Math.max(
    selectedSchedules.size - waivableSchedules.length,
    0,
  );
  const refreshAssignmentSchedules = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["charges", contextKey, "schedules", id],
      }),
      queryClient.invalidateQueries({
        queryKey: ["charges", contextKey, "assignment", id],
      }),
    ]);
  };
  return (
    <>
      {query.isError ? (
        <StaleRefreshNotice
          subject="charge assignment"
          error={query.error}
          isRetrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : null}
      <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--vms-ink-muted)]">
              Charge assignment
            </p>
            <h2 className="mt-1 truncate text-xl font-semibold">
              {assignment.charge_definition.name}
            </h2>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 sm:gap-8">
              <div>
                <dt className="text-xs text-[var(--vms-ink-muted)]">Place</dt>
                <dd className="mt-1 font-medium">
                  {assignment.target_place.name}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--vms-ink-muted)]">
                  Responsible Party
                </dt>
                <dd className="mt-1 font-medium">
                  {assignment.current_responsibility?.responsible_party
                    .display_name || "Unassigned"}
                </dd>
              </div>
            </dl>
          </div>
          <Button asChild variant="outline" className="shrink-0">
            <Link
              href={`/admin/charges/definitions/${assignment.charge_definition_id}`}
            >
              Open definition
            </Link>
          </Button>
        </div>
        <div className="grid border-t border-[var(--vms-line)] sm:grid-cols-3">
          <Fact
            label="Outstanding"
            value={formatMoneyWithCode(
              assignment.outstanding_amount,
              assignment.charge_definition.currency,
            )}
          />
          <Fact
            label="Responsible Party"
            value={
              assignment.current_responsibility?.responsible_party
                .display_name || "Unassigned"
            }
          />
          <Fact
            label="Schedules"
            value={
              schedules.data
                ? String(schedules.data.total)
                : schedules.isError
                  ? "Unavailable"
                  : allow("list")
                    ? "Loading…"
                    : "Restricted"
            }
          />
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.65fr)]">
        <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
          <div className="border-b border-[var(--vms-line)] px-4 py-4">
            <h2 className="text-base font-semibold">Schedules and balances</h2>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              Amount, due date and remaining balance for this assignment.
            </p>
          </div>
          {!allow("list") ? (
            <RestrictedState detail="You can view the assignment, but not its schedules." />
          ) : schedules.isPending ? (
            <TableSkeleton rows={4} />
          ) : schedules.isError && !schedules.data ? (
            <InlineFailure
              title="Schedules could not be loaded"
              error={schedules.error}
              onRetry={() => schedules.refetch()}
            />
          ) : awaitingCadence ? (
            <div className="space-y-4 px-4 py-6">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--vms-surface-muted)] text-[var(--vms-ink-muted)]">
                  <ReceiptText className="h-5 w-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">No schedule yet</p>
                  <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                    This fee is acknowledged rather than billed on a fixed
                    rhythm, so nothing is scheduled when it is assigned. The
                    payer chooses how often to pay when they acknowledge it, and
                    the schedule is created at that point.
                  </p>
                </div>
              </div>
              {allow("schedule") ? (
                <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
                  The payer acknowledges a frequency in their workspace, and
                  that acknowledgement opens the billing run.
                </p>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3 p-3 sm:p-4">
              {scheduleTrend.length ? (
                <div className="space-y-2">
                  <div
                    role="tablist"
                    aria-label="Charge balance trend"
                    className="inline-flex rounded-full border border-[var(--vms-line)] bg-[var(--vms-surface)] p-0.5"
                  >
                    {(
                      [
                        { key: "monthly", label: "By due month" },
                        { key: "cumulative", label: "Cumulative" },
                      ] as const
                    ).map((view) => (
                      <button
                        key={view.key}
                        type="button"
                        role="tab"
                        id={`charge-trend-tab-${view.key}`}
                        aria-selected={trendView === view.key}
                        aria-controls="charge-trend-panel"
                        onClick={() => setTrendView(view.key)}
                        className={`min-h-8 rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] ${
                          trendView === view.key
                            ? "bg-[var(--vms-ink)] text-white"
                            : "text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]"
                        }`}
                      >
                        {view.label}
                      </button>
                    ))}
                  </div>
                  <div
                    role="tabpanel"
                    id="charge-trend-panel"
                    aria-labelledby={`charge-trend-tab-${trendView}`}
                  >
                    <FinancialAreaChart
                      title={
                        trendView === "cumulative"
                          ? "Cumulative remaining across the term"
                          : "Remaining balance by due month"
                      }
                      description={
                        trendView === "cumulative"
                          ? `Running total of what is still owed at each due month across the ${schedules.data?.items.length ?? 0} schedules on this page. The gap to the dashed line is what has been paid or waived.`
                          : `Outstanding balance against the billed total for each due month across the ${schedules.data?.items.length ?? 0} schedules on this page.`
                      }
                      points={
                        trendView === "cumulative"
                          ? scheduleCumulative
                          : scheduleTrend
                      }
                      primaryLabel="Remaining"
                      secondaryLabel="Billed"
                      emptyMessage="Schedules on this page are fully settled, so there is no remaining balance to chart."
                    />
                  </div>
                </div>
              ) : null}
              <DataTable
                data={schedules.data?.items || []}
                columns={scheduleColumns}
                searchable={false}
                serverSide
                pageSize={20}
                total={schedules.data?.total || 0}
                currentPage={schedules.data?.page ?? page}
                onPageChange={setPage}
                selectable={allow("update")}
                getRowId={(schedule) => schedule.id}
                selectedRows={selectedSchedules}
                onSelectionChange={setSelectedSchedules}
                bulkActions={
                  allow("update")
                    ? [
                        {
                          label: "Waive selected",
                          icon: Ban,
                          variant: "secondary" as const,
                          onClick: () => setBulkWaiverOpen(true),
                        },
                      ]
                    : undefined
                }
                isLoading={schedules.isFetching && !schedules.data}
                emptyMessage="No schedules yet. Generate a schedule when the assignment is ready to bill."
                tableLabel="Charge schedules"
                scrollHint="Scroll horizontally to compare due dates and balances."
                isStale={schedules.isError && !!schedules.data}
                onRetry={() => schedules.refetch()}
                mobileSummary={(schedule) => (
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[var(--vms-ink-muted)]">
                          Due date
                        </p>
                        <time
                          dateTime={schedule.due_date}
                          className="mt-1 block text-sm font-semibold"
                        >
                          {formatCalendarDate(schedule.due_date)}
                        </time>
                      </div>
                      <Badge
                        variant={
                          schedule.status === "paid"
                            ? "success"
                            : schedule.status === "void"
                              ? "danger"
                              : "neutral"
                        }
                      >
                        {scheduleStatusLabel(schedule)}
                      </Badge>
                    </div>
                    <dl className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <dt className="text-[var(--vms-ink-muted)]">Amount</dt>
                        <dd className="mt-1 font-semibold tabular-nums">
                          {formatMoneyWithCode(
                            schedule.amount,
                            schedule.currency,
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[var(--vms-ink-muted)]">Balance</dt>
                        <dd className="mt-1 font-semibold tabular-nums">
                          {formatMoneyWithCode(
                            schedule.balance,
                            schedule.currency,
                          )}
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}
              />
            </div>
          )}
        </section>

        <section className="space-y-4">
          {allow("transfer") && !assignment.current_responsibility ? (
            <ActionPanel
              title="Responsible party"
              description="Nobody is named, so any Party living at this Place can pay. Add a Party to make one payer accountable."
            >
              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (mutation.isError) mutation.reset();
                  const nextErrors: Record<string, string> = {};
                  if (!newParty) {
                    nextErrors["charge-new-responsible"] =
                      "Choose the responsible Party.";
                  }
                  setErrors(nextErrors);
                  if (!Object.keys(nextErrors).length)
                    mutation.mutate("assign");
                }}
              >
                <FormErrorSummary errors={fieldErrors} />
                <FacetPicker
                  id="charge-new-responsible"
                  facet="parties"
                  label="Responsible person or organization (optional)"
                  value={newParty}
                  onChange={(next) => {
                    setNewParty(next);
                    clearFieldError("charge-new-responsible");
                  }}
                  contextKey={contextKey}
                  placeId={assignment.target_place.id}
                  error={fieldErrors["charge-new-responsible"]}
                />
                <p className="text-[11px] leading-4 text-[var(--vms-ink-muted)]">
                  Leaving this empty keeps the charge payable by everyone at{" "}
                  {assignment.target_place.name}.
                </p>
                <Button
                  type="submit"
                  disabled={!newParty || mutation.isPending}
                  className="min-h-11 w-full"
                >
                  {mutation.isPending
                    ? "Assigning…"
                    : "Assign responsible party"}
                </Button>
              </form>
            </ActionPanel>
          ) : null}

          {allow("transfer") && assignment.current_responsibility ? (
            <ActionPanel
              title="Responsibility"
              description="Unpaid schedules follow the new responsible Party. Paid schedules retain their existing payer."
            >
              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (mutation.isError) mutation.reset();
                  const nextErrors: Record<string, string> = {};
                  if (!newParty) {
                    nextErrors["charge-new-responsible"] =
                      "Choose the new responsible Party.";
                  }
                  if (!reason.trim()) {
                    nextErrors["charge-transfer-reason"] =
                      "Explain why responsibility is changing.";
                  }
                  setErrors(nextErrors);
                  if (!Object.keys(nextErrors).length) {
                    setConfirmTransfer(true);
                  }
                }}
              >
                <FormErrorSummary errors={fieldErrors} />
                <FacetPicker
                  id="charge-new-responsible"
                  facet="parties"
                  label="New responsible person or organization"
                  value={newParty}
                  onChange={(next) => {
                    setNewParty(next);
                    clearFieldError("charge-new-responsible");
                  }}
                  contextKey={contextKey}
                  error={fieldErrors["charge-new-responsible"]}
                />
                <Field
                  id="charge-transfer-reason"
                  label="Reason"
                  error={fieldErrors["charge-transfer-reason"]}
                  required
                >
                  {(control) => (
                    <input
                      {...control}
                      maxLength={255}
                      value={reason}
                      onChange={(event) => {
                        setReason(event.target.value);
                        clearFieldError("charge-transfer-reason");
                      }}
                      placeholder="Why responsibility is changing"
                      className={fieldControlClassName}
                    />
                  )}
                </Field>
                <Button
                  type="submit"
                  disabled={!newParty || !reason.trim() || mutation.isPending}
                  className="min-h-11 w-full"
                >
                  Review and transfer
                </Button>
              </form>
            </ActionPanel>
          ) : null}
          {requestErrorAlert ? (
            <InlineError error={mutation.error} />
          ) : null}
          {mutation.isSuccess ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              Assignment updated.
            </div>
          ) : null}
        </section>
      </div>
      <ScheduleWaiverDrawer
        schedule={waiverSchedule}
        canUpdate={allow("update")}
        onClose={() => setWaiverSchedule(null)}
        onChanged={refreshAssignmentSchedules}
      />
      <BulkWaiverDrawer
        open={bulkWaiverOpen}
        schedules={waivableSchedules}
        skippedCount={skippedSelectedCount}
        onClose={() => setBulkWaiverOpen(false)}
        onChanged={async () => {
          setSelectedSchedules(new Set());
          await refreshAssignmentSchedules();
        }}
      />
      <Modal
        isOpen={confirmTransfer}
        onClose={() => setConfirmTransfer(false)}
        title="Transfer charge responsibility?"
        description="Unpaid schedules will follow the new responsible Party. Paid schedules keep their current payer and history."
      >
        <dl className="space-y-3 text-sm">
          <div className="flex items-start justify-between gap-4 border-b border-[var(--vms-line)] pb-3">
            <dt className="text-[var(--vms-ink-muted)]">Current Party</dt>
            <dd className="text-right font-semibold">
              {assignment.current_responsibility?.responsible_party
                .display_name || "Unassigned"}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4 border-b border-[var(--vms-line)] pb-3">
            <dt className="text-[var(--vms-ink-muted)]">New Party</dt>
            <dd className="text-right font-semibold">{newParty?.label}</dd>
          </div>
          <div>
            <dt className="text-[var(--vms-ink-muted)]">Reason</dt>
            <dd className="mt-1">{reason}</dd>
          </div>
        </dl>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => setConfirmTransfer(false)}>
            Keep current Party
          </Button>
          <Button
            isLoading={mutation.isPending}
            onClick={() => {
              mutation.mutate("transfer");
              setConfirmTransfer(false);
            }}
          >
            Transfer responsibility
          </Button>
        </div>
      </Modal>
    </>
  );
}
