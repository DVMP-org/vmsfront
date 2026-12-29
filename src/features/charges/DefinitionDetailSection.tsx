"use client";

import { type QueryContext } from "@/lib/query-keys";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ReceiptText, Search, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  DataTable,
  type Column,
  type FilterConfig,
} from "@/components/ui/DataTable";
import { formatMoneyWithCode } from "@/lib/currency";
import { formatCalendarDate } from "@/lib/datetime";
import { humanize } from "@/lib/strings";
import { chargesApi, type Assignment } from "./api";
import { DefinitionActivity } from "./DefinitionActivity";
import {
  Fact,
  InlineError,
  InlineFailure,
  PageSkeleton,
  RestrictedState,
  StaleRefreshNotice,
  StatusBadge,
  TableSkeleton,
} from "./ChargeWorkspacePrimitives";
import { AssignCharge } from "./AssignChargeDrawer";
import { useChargeDefinitionActivity } from "./queries";
import { recurrenceLabel } from "./chargeWorkspaceUtils";

export function DefinitionDetail({
  id,
  contextKey,
  allow,
}: {
  id: string;
  contextKey: QueryContext;
  allow: (permission: string) => boolean;
}) {
  const [page, setPage] = useState(1);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignmentStatus, setAssignmentStatus] = useState("");
  const [assignmentSearch, setAssignmentSearch] = useState("");
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["charges", contextKey, "definition", id],
    queryFn: () => chargesApi.definition(id),
  });
  const assignments = useQuery({
    queryKey: [
      "charges",
      contextKey,
      "assignments",
      id,
      assignmentStatus,
      assignmentSearch,
      page,
    ],
    queryFn: () =>
      chargesApi.assignments(
        id,
        page,
        assignmentStatus || undefined,
        assignmentSearch || undefined,
      ),
    enabled: allow("list"),
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === contextKey &&
      previousQuery.queryKey[3] === id &&
      previousQuery.queryKey[4] === assignmentStatus &&
      previousQuery.queryKey[5] === assignmentSearch
        ? previousData
        : undefined,
  });
  const activity = useChargeDefinitionActivity(contextKey, id, allow("list"));
  useEffect(() => {
    setPage(1);
    setAssignmentStatus("");
    setAssignmentSearch("");
  }, [id]);
  const toggle = useMutation({
    mutationFn: () =>
      chargesApi.update(id, { is_active: !query.data?.is_active }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["charges", contextKey] }),
  });

  if (query.isPending) return <PageSkeleton label="Loading charge" />;
  if (query.isError && !query.data) {
    return (
      <InlineFailure
        title="Charge unavailable"
        error={query.error}
        onRetry={() => query.refetch()}
      />
    );
  }

  const definition = query.data;
  const assignmentTotal = activity.data?.assignment_count;
  const shownAssignments =
    assignments.data?.total ?? assignments.data?.items.length ?? 0;
  const assignmentFiltered = Boolean(assignmentStatus || assignmentSearch);
  const assignmentBadge =
    assignmentFiltered && assignmentTotal !== undefined
      ? `${shownAssignments} of ${assignmentTotal} Places`
      : `${shownAssignments} ${shownAssignments === 1 ? "Place" : "Places"}`;
  const assignmentColumns: Column<Assignment>[] = [
    {
      key: "place",
      header: "Place",
      accessor: (assignment) => (
        <Link
          href={`/admin/charges/assignments/${assignment.id}`}
          className="font-semibold text-[var(--vms-ink)] underline-offset-4 hover:underline"
        >
          {assignment.target_place.name}
        </Link>
      ),
    },
    {
      key: "status",
      header: "Status",
      accessor: (assignment) => (
        <Badge
          variant={
            assignment.status === "active"
              ? "success"
              : assignment.status === "suspended"
                ? "warning"
                : "secondary"
          }
        >
          {humanize(assignment.status || "active")}
        </Badge>
      ),
      sortValue: (assignment) => assignment.status || "active",
    },
    {
      key: "responsible",
      header: "Responsible Party",
      accessor: (assignment) =>
        assignment.current_responsibility?.responsible_party.display_name ||
        "No responsible person",
    },
    {
      key: "next-due",
      header: "Next due",
      accessor: (assignment) =>
        assignment.next_due_date ? (
          formatCalendarDate(assignment.next_due_date)
        ) : (
          <span className="text-[var(--vms-ink-muted)]">
            No upcoming schedule
          </span>
        ),
      sortValue: (assignment) => assignment.next_due_date || "",
      responsiveHide: "sm",
    },
    {
      key: "outstanding",
      header: "Outstanding",
      accessor: (assignment) => (
        <span className="whitespace-nowrap font-semibold tabular-nums">
          {formatMoneyWithCode(
            assignment.outstanding_amount,
            assignment.charge_definition.currency,
          )}
        </span>
      ),
    },
  ];
  return (
    <>
      {query.isError ? (
        <StaleRefreshNotice
          subject="charge definition"
          error={query.error}
          isRetrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : null}
      <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
          <div className="flex min-w-0 gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-[var(--vms-surface-subtle)] text-[var(--vms-action)]">
              <ReceiptText className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-lg font-semibold">
                  {definition.name}
                </h2>
                <StatusBadge active={definition.is_active} />
              </div>
              {definition.description ? (
                <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                  {definition.description}
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {allow("create") && definition.is_active ? (
              <Button onClick={() => setAssignOpen(true)}>
                <UserRound className="h-4 w-4" aria-hidden="true" />
                Assign charge
              </Button>
            ) : null}
            {allow("update") ? (
              <Button
                variant="secondary"
                isLoading={toggle.isPending}
                onClick={() => toggle.mutate()}
              >
                {definition.is_active
                  ? "Deactivate future assignments"
                  : "Activate charge"}
              </Button>
            ) : null}
          </div>
        </div>
        <div
          className={
            definition.end_date
              ? "grid border-t border-[var(--vms-line)] sm:grid-cols-2 lg:grid-cols-3"
              : "grid border-t border-[var(--vms-line)] sm:grid-cols-2"
          }
        >
          <Fact
            label="Amount"
            value={formatMoneyWithCode(definition.amount, definition.currency)}
          />
          <Fact
            label="Recurrence"
            value={
              definition.is_flexible
                ? `${recurrenceLabel(definition.recurrence)} · flexible`
                : recurrenceLabel(definition.recurrence)
            }
          />
          {definition.end_date ? (
            <Fact
              label="Runs until"
              value={formatCalendarDate(definition.end_date)}
            />
          ) : null}
        </div>
        {toggle.isError ? (
          <div className="border-t border-[var(--vms-line)] p-4">
            <InlineError error={toggle.error} />
          </div>
        ) : null}
      </section>

      {allow("list") ? <DefinitionActivity query={activity} /> : null}

      <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
        <div className="flex flex-col gap-1 border-b border-[var(--vms-line)] px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold">Assignments</h2>
              {assignments.data ? (
                <Badge variant="secondary">{assignmentBadge}</Badge>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              Places carrying this charge, their current status and next due
              date.
            </p>
          </div>
        </div>
        {!allow("list") ? (
          <RestrictedState detail="You can view the definition, but not its Place assignments." />
        ) : assignments.isPending ? (
          <TableSkeleton rows={3} />
        ) : assignments.isError && !assignments.data ? (
          <InlineFailure
            title="Assignments could not be loaded"
            error={assignments.error}
            onRetry={() => assignments.refetch()}
          />
        ) : (
          <DataTable
            data={assignments.data?.items || []}
            columns={assignmentColumns}
            serverSide
            searchPlaceholder="Search Place or responsible Party"
            initialSearch={assignmentSearch}
            onSearchChange={(value) => {
              setAssignmentSearch(value);
              setPage(1);
            }}
            availableFilters={[
              {
                field: "status",
                label: "Status",
                type: "select",
                options: [
                  { value: "active", label: "Active" },
                  { value: "suspended", label: "Suspended" },
                  { value: "ended", label: "Ended" },
                ],
              },
            ]}
            onFiltersChange={(filters: FilterConfig[]) => {
              setAssignmentStatus(
                String(
                  filters.find((filter) => filter.field === "status")?.value ??
                    "",
                ),
              );
              setPage(1);
            }}
            urlStateKey={`charge-definition-assignments-${id}`}
            pageSize={20}
            total={assignments.data?.total || 0}
            currentPage={assignments.data?.page ?? page}
            onPageChange={setPage}
            isFetching={assignments.isFetching}
            isLoading={assignments.isPending}
            emptyMessage={
              assignmentSearch
                ? "No assignments match this search."
                : assignmentStatus
                  ? `No ${humanize(assignmentStatus).toLowerCase()} assignments match this filter.`
                  : "No assignments yet. Assign this charge to a Place and responsible Party."
            }
            emptyAction={
              !assignmentFiltered && allow("create") && definition.is_active ? (
                <Button onClick={() => setAssignOpen(true)}>
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                  Assign charge
                </Button>
              ) : undefined
            }
            tableLabel="Charge Place assignments"
            scrollHint="Scroll horizontally to compare assignment details."
            isStale={assignments.isError && !!assignments.data}
            onRetry={() => assignments.refetch()}
            mobileSummary={(assignment) => (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <Link
                    href={`/admin/charges/assignments/${assignment.id}`}
                    className="font-semibold underline-offset-4 hover:underline"
                  >
                    {assignment.target_place.name}
                  </Link>
                  <Button asChild variant="ghost" size="sm">
                    <Link href={`/admin/charges/assignments/${assignment.id}`}>
                      Open
                    </Link>
                  </Button>
                </div>
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-[var(--vms-ink-muted)]">Responsible</dt>
                    <dd className="mt-1 font-semibold">
                      {assignment.current_responsibility?.responsible_party
                        .display_name || "No responsible person"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--vms-ink-muted)]">Outstanding</dt>
                    <dd className="mt-1 font-semibold tabular-nums">
                      {formatMoneyWithCode(
                        assignment.outstanding_amount,
                        assignment.charge_definition.currency,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--vms-ink-muted)]">Status</dt>
                    <dd className="mt-1 font-semibold">
                      {humanize(assignment.status || "active")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--vms-ink-muted)]">Next due</dt>
                    <dd className="mt-1 font-semibold">
                      {assignment.next_due_date
                        ? formatCalendarDate(assignment.next_due_date)
                        : "No upcoming schedule"}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          />
        )}
      </section>

      {assignOpen ? (
        <AssignCharge
          id={id}
          contextKey={contextKey}
          open={assignOpen}
          onClose={() => setAssignOpen(false)}
          onAssigned={(result) => {
            setAssignOpen(false);
            queryClient.invalidateQueries({
              queryKey: ["charges", contextKey],
            });
            if (result.created.length === 1) {
              router.push(`/admin/charges/assignments/${result.created[0].id}`);
            }
          }}
        />
      ) : null}
    </>
  );
}
