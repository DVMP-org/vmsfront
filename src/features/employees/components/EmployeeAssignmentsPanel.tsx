import { ListChecks, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { formatDateTime } from "@/lib/datetime";

import type {
  SiteEmployeeCheckpointAssignment,
  SiteEmployeeMaintenanceSummary,
} from "../api";

export function EmployeeAssignmentsPanel({
  checkpointAssignments,
  maintenance,
  timeZone = null,
}: {
  checkpointAssignments: SiteEmployeeCheckpointAssignment[];
  maintenance: SiteEmployeeMaintenanceSummary;
  timeZone?: string | null;
}) {
  return (
    <div className="space-y-4">
      <section
        aria-labelledby="employee-checkpoints-heading"
        className="space-y-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4"
      >
        <h2
          id="employee-checkpoints-heading"
          className="flex items-center gap-2 text-base font-semibold text-[var(--vms-ink)]"
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Checkpoint assignments
        </h2>
        {checkpointAssignments.length ? (
          <ul className="space-y-2">
            {checkpointAssignments.map((assignment) => (
              <li
                key={assignment.id}
                className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-3"
              >
                <p className="text-sm font-semibold">{assignment.gate_name}</p>
                <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                  Assigned {formatDateTime(assignment.assigned_at, timeZone)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[var(--vms-ink-muted)]">
            Not assigned to a checkpoint.
          </p>
        )}
      </section>

      <section
        aria-labelledby="employee-maintenance-heading"
        className="space-y-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4"
      >
        <h2
          id="employee-maintenance-heading"
          className="flex items-center gap-2 text-base font-semibold text-[var(--vms-ink)]"
        >
          <ListChecks className="h-4 w-4" aria-hidden="true" />
          Maintenance work
        </h2>
        <dl className="grid grid-cols-3 gap-2">
          <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-2.5">
            <dt className="text-xs text-[var(--vms-ink-muted)]">
              Assigned open
            </dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">
              {maintenance.assigned_open}
            </dd>
          </div>
          <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-2.5">
            <dt className="text-xs text-[var(--vms-ink-muted)]">
              In progress
            </dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">
              {maintenance.in_progress}
            </dd>
          </div>
          <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-2.5">
            <dt className="text-xs text-[var(--vms-ink-muted)]">Overdue</dt>
            <dd className="mt-1 flex items-center gap-2 text-xl font-semibold tabular-nums">
              {maintenance.overdue}
              {maintenance.overdue > 0 ? (
                <Badge variant="danger">Needs attention</Badge>
              ) : null}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
