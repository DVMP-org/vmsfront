import { Badge } from "@/components/ui/Badge";
import { formatDate, formatDateTime } from "@/lib/datetime";
import { humanize } from "@/lib/strings";
import { groupedPermissions } from "@/features/staff/lib";

import type { SiteEmployee } from "../api";
import { employeeDisplayName } from "../lib";
import { EmployeeStatusBadge } from "./EmployeeStatusBadge";

export function EmployeeProfileSection({
  employee,
  timeZone = null,
}: {
  employee: SiteEmployee;
  timeZone?: string | null;
}) {
  const permissionGroups = groupedPermissions(employee.effective_permissions);
  const name = employeeDisplayName(employee);

  return (
    <section
      aria-labelledby="employee-profile-heading"
      className="space-y-4 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5"
    >
      <div>
        <h2
          id="employee-profile-heading"
          className="text-lg font-semibold text-[var(--vms-ink)]"
        >
          Profile and lifecycle
        </h2>
        <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
          Employment record facts and the grants that decide this
          employee&apos;s work.
        </p>
      </div>

      <dl className="grid gap-3 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Full name
          </dt>
          <dd className="mt-0.5 text-sm font-medium">{name}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Email
          </dt>
          <dd className="mt-0.5 break-all text-sm font-medium">
            {employee.user.email || "—"}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Phone
          </dt>
          <dd className="mt-0.5 text-sm font-medium">
            {employee.user.phone || "—"}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Employee number
          </dt>
          <dd className="mt-0.5 text-sm font-medium">
            {employee.employee_number || "—"}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Status
          </dt>
          <dd className="mt-0.5">
            <EmployeeStatusBadge status={employee.status} />
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Started
          </dt>
          <dd className="mt-0.5 text-sm font-medium">
            {formatDate(employee.started_at, timeZone)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Ended
          </dt>
          <dd className="mt-0.5 text-sm font-medium">
            {employee.ended_at
              ? formatDate(employee.ended_at, timeZone)
              : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Last updated
          </dt>
          <dd className="mt-0.5 text-sm font-medium">
            {formatDateTime(employee.updated_at, timeZone)}
          </dd>
        </div>
      </dl>

      <div className="border-t border-[var(--vms-line)] pt-4">
        <h3 className="text-sm font-semibold text-[var(--vms-ink)]">
          Employee roles
        </h3>
        {employee.roles.length ? (
          <div className="mt-2 grid gap-3 lg:grid-cols-2">
            {employee.roles.map((role) => (
              <article
                key={role.id}
                className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{role.name}</p>
                    <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                      {role.code}
                    </p>
                  </div>
                  {role.domain ? (
                    <Badge variant="neutral">{humanize(role.domain)}</Badge>
                  ) : null}
                </div>
                {role.maintenance_categories.length ? (
                  <p className="mt-2 text-xs text-[var(--vms-ink-muted)]">
                    Work categories:{" "}
                    {role.maintenance_categories.map(humanize).join(", ")}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-[var(--vms-ink-muted)]">
            No employee roles are assigned. This employee has no Site staff
            permissions until a role is added.
          </p>
        )}
      </div>

      <div className="border-t border-[var(--vms-line)] pt-4">
        <h3 className="text-sm font-semibold text-[var(--vms-ink)]">
          Maintenance work categories
        </h3>
        {employee.maintenance_categories.length ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {employee.maintenance_categories.map((category) => (
              <Badge key={category} variant="neutral">
                {humanize(category)}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-[var(--vms-ink-muted)]">
            No maintenance work categories are assigned.
          </p>
        )}
      </div>

      <div className="border-t border-[var(--vms-line)] pt-4">
        <h3 className="text-sm font-semibold text-[var(--vms-ink)]">
          Effective permissions
        </h3>
        {permissionGroups.length ? (
          <dl className="mt-2 space-y-3">
            {permissionGroups.map((group) => (
              <div key={group.label}>
                <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
                  {group.label}
                </dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {group.actions.map((action) => (
                    <Badge key={action} variant="outline">
                      {action}
                    </Badge>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-2 text-sm text-[var(--vms-ink-muted)]">
            No explicit permissions are granted yet.
          </p>
        )}
      </div>
    </section>
  );
}
