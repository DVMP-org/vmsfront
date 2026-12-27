import Link from "next/link";
import {
  PanelState,
  SeeAllLink,
} from "@/features/dashboard/DashboardPrimitives";
import type { Assignment } from "@/features/charges/api";
import type { Contractor } from "@/features/contractors/api";
import type { MaintenanceRequest } from "@/features/maintenance/api";
import { formatMoneyWithCode } from "@/lib/currency";
import { formatCalendarDate, relativeTime } from "@/lib/datetime";
import { titleCase } from "@/lib/strings";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  EmptyRow,
  PanelSkeleton,
  ReportPanel,
  Stat,
} from "./CommercialPanelPrimitives";

export function OutstandingChargesPanel({
  assignments,
  isPending,
  isError,
  errorMessage,
  onRetry,
}: {
  assignments: Assignment[];
  isPending: boolean;
  isError: boolean;
  errorMessage: string;
  onRetry: () => void;
}) {
  const visibleAssignments = assignments.slice(0, 5);
  return (
    <ReportPanel
      title="Outstanding charges"
      description="Positive assignment balances at this property, due dates first."
      action={
        <SeeAllLink href="/admin/commercial/finance">Collections</SeeAllLink>
      }
      bodyClassName="p-4 sm:p-5"
      footer={
        !isPending && !isError && assignments.length
          ? `Showing ${visibleAssignments.length} of ${assignments.length} outstanding assignments.`
          : undefined
      }
    >
      {isPending ? (
        <PanelSkeleton rows={3} />
      ) : isError ? (
        <PanelState
          compact
          kind="error"
          title="Outstanding charges are unavailable"
          description={errorMessage}
          onRetry={onRetry}
        />
      ) : visibleAssignments.length ? (
        <ul className="divide-y divide-[var(--vms-line)]">
          {visibleAssignments.map((assignment) => (
            <li
              key={assignment.id}
              className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
            >
              <div className="min-w-0">
                <Link
                  href={`/admin/charges/assignments/${assignment.id}`}
                  className="block truncate text-sm font-semibold underline-offset-4 hover:underline"
                >
                  {assignment.charge_definition.name}
                </Link>
                <p className="truncate text-xs text-[var(--vms-ink-muted)]">
                  {assignment.target_place.name}
                  {assignment.current_responsibility?.responsible_party
                    .display_name
                    ? ` · Responsible: ${assignment.current_responsibility.responsible_party.display_name}`
                    : ""}
                  {assignment.next_due_date
                    ? ` · Due ${formatCalendarDate(assignment.next_due_date)}`
                    : ""}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-[var(--vms-warning)]">
                {formatMoneyWithCode(
                  assignment.outstanding_amount,
                  assignment.charge_definition.currency,
                )}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyRow message="No outstanding balances." />
      )}
    </ReportPanel>
  );
}

export function MaintenancePanel({
  requests,
  complete,
  isPending,
  isError,
  errorMessage,
  onRetry,
}: {
  requests: MaintenanceRequest[];
  complete: boolean;
  isPending: boolean;
  isError: boolean;
  errorMessage: string;
  onRetry: () => void;
}) {
  const visibleRequests = requests.slice(0, 5);
  return (
    <ReportPanel
      title="Maintenance"
      description="Work orders from the shared maintenance register."
      action={
        <SeeAllLink href="/admin/commercial/maintenance">
          Work orders
        </SeeAllLink>
      }
      bodyClassName="p-4 sm:p-5"
      footer={
        !isPending && !isError && requests.length
          ? `Showing ${visibleRequests.length} of ${requests.length} open work orders${complete ? "" : " from the loaded result"}.`
          : undefined
      }
    >
      {isPending ? (
        <PanelSkeleton rows={3} />
      ) : isError ? (
        <PanelState
          compact
          kind="error"
          title="Work orders are unavailable"
          description={errorMessage}
          onRetry={onRetry}
        />
      ) : visibleRequests.length ? (
        <ul className="divide-y divide-[var(--vms-line)]">
          {visibleRequests.map((request) => {
            const owner =
              request.assigned_to_employee?.display_name || "Unassigned";
            const opened = request.created_at
              ? relativeTime(request.created_at)
              : null;
            return (
              <li
                key={request.id}
                className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {request.title}
                  </p>
                  <p className="truncate text-xs text-[var(--vms-ink-muted)]">
                    {request.place.name} · {titleCase(request.priority)}
                  </p>
                  <p className="truncate text-xs text-[var(--vms-ink-muted)]">
                    Owner: {owner}
                    {opened ? ` · Opened ${opened}` : ""}
                  </p>
                </div>
                <StatusBadge
                  tone={
                    request.due_at && new Date(request.due_at) < new Date()
                      ? "danger"
                      : "neutral"
                  }
                >
                  {titleCase(request.status)}
                </StatusBadge>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyRow
          message={
            complete
              ? "No open work orders."
              : "No open work orders in the loaded results."
          }
        />
      )}
    </ReportPanel>
  );
}

export function ContractorAccessPanel({
  activeCount,
  attentionCount,
  permitCount,
  complete,
  hasContractors,
  isPending,
  isError,
  errorMessage,
  onRetry,
}: {
  activeCount: number;
  attentionCount: number;
  permitCount: number;
  complete: boolean;
  hasContractors: boolean;
  isPending: boolean;
  isError: boolean;
  errorMessage: string;
  onRetry: () => void;
}) {
  return (
    <ReportPanel
      title="Contractor access"
      description="Selected Site registrations and access or permit records needing attention."
      action={<SeeAllLink href="/admin/contractors">Contractors</SeeAllLink>}
      bodyClassName="p-4 sm:p-5"
    >
      {isPending ? (
        <PanelSkeleton rows={2} />
      ) : isError ? (
        <PanelState
          compact
          kind="error"
          title="Contractor access is unavailable"
          description={errorMessage}
          onRetry={onRetry}
        />
      ) : hasContractors ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat
            label="Active registrations"
            value={complete ? activeCount : `≥${activeCount}`}
          />
          <Stat
            label="Access or permit attention"
            value={complete ? attentionCount : `≥${attentionCount}`}
            attention={attentionCount > 0}
          />
          <Stat
            label="Under permit"
            value={`${complete ? "" : "≥"}${permitCount}`}
          />
        </div>
      ) : (
        <EmptyRow
          message={
            complete
              ? "No contractors registered for this Site."
              : "No contractors for this Site in the loaded results."
          }
          href="/admin/contractors"
          label="Register one"
        />
      )}
    </ReportPanel>
  );
}
