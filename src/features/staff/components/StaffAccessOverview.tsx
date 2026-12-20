import { KeyRound, ShieldCheck, UserRound } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { humanize } from "@/lib/strings";

import type { StaffContext } from "../api";
import { groupedPermissions, permissionLabel } from "../lib";

export function StaffAccessOverview({ context }: { context: StaffContext }) {
  const permissionGroups = groupedPermissions(context.effective_permissions);
  const hasRoles = context.roles.length > 0;

  return (
    <section
      id="staff-access"
      className="scroll-mt-24 space-y-5"
      aria-labelledby="staff-access-heading"
    >
      <div>
        <h2
          id="staff-access-heading"
          className="flex items-center gap-2 text-lg font-semibold"
        >
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          Access overview
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[var(--vms-ink-muted)]">
          This employee role does not map to a dedicated work area yet. These
          are the roles and explicit permissions granted to you at this Site.
        </p>
      </div>

      {hasRoles ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {context.roles.map((role) => (
            <article
              key={role.id}
              className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="flex items-center gap-2 text-sm font-semibold">
                    <UserRound className="h-4 w-4" aria-hidden="true" />
                    {role.name}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                    {role.code}
                  </p>
                </div>
                {role.domain ? (
                  <Badge variant="neutral">{humanize(role.domain)}</Badge>
                ) : null}
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {role.permissions.length ? (
                  role.permissions.map((permission) => (
                    <Badge key={permission} variant="outline">
                      {permissionLabel(permission)}
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-[var(--vms-ink-muted)]">
                    No permissions on this role
                  </span>
                )}
              </div>
              {role.maintenance_categories.length ? (
                <p className="mt-3 text-xs text-[var(--vms-ink-muted)]">
                  Work categories: {role.maintenance_categories.join(", ")}
                </p>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No employee roles assigned"
          description="A Site administrator needs to assign an employee role before any staff access is available."
        />
      )}

      <div className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          Effective permissions
        </h3>
        {permissionGroups.length ? (
          <dl className="mt-3 space-y-3">
            {permissionGroups.map((group) => (
              <div key={group.label}>
                <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
                  {group.label}
                </dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {group.actions.map((action) => (
                    <Badge key={action} variant="neutral">
                      {action}
                    </Badge>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-2 text-sm text-[var(--vms-ink-muted)]">
            No explicit permissions are assigned yet.
          </p>
        )}
      </div>
    </section>
  );
}
