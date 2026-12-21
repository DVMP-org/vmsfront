"use client";

import { FormEvent, useState } from "react";

import { Checkbox } from "@/components/ui/Checkbox";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { parseApiError } from "@/lib/error-utils";

import type { SiteEmployee } from "../api";
import { employeeDisplayName } from "../lib";
import { useEmployeeRoles, useReplaceSiteEmployeeRoles } from "../queries";

/** Assign employee-audience roles. Shared by the register and detail hub. */
export function EmployeeRolesDrawer({
  siteId,
  employee,
  canListRoles,
  onClose,
}: {
  siteId: string | undefined;
  employee: SiteEmployee | null;
  canListRoles: boolean;
  onClose: () => void;
}) {
  if (!employee) return null;
  return (
    <EmployeeRolesDrawerContent
      key={employee.id}
      siteId={siteId}
      employee={employee}
      canListRoles={canListRoles}
      onClose={onClose}
    />
  );
}

function EmployeeRolesDrawerContent({
  siteId,
  employee,
  canListRoles,
  onClose,
}: {
  siteId: string | undefined;
  employee: SiteEmployee;
  canListRoles: boolean;
  onClose: () => void;
}) {
  const roles = useEmployeeRoles(siteId, canListRoles);
  const replaceRoles = useReplaceSiteEmployeeRoles(siteId);
  const [roleIds, setRoleIds] = useState<string[]>(
    employee.roles.map((role) => role.id),
  );
  const roleError = replaceRoles.isError
    ? parseApiError(replaceRoles.error)
    : null;

  function toggleRole(roleId: string, checked: boolean) {
    setRoleIds((current) =>
      checked
        ? [...new Set([...current, roleId])]
        : current.filter((id) => id !== roleId),
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    replaceRoles.mutate(
      { employeeId: employee.id, roleIds },
      { onSuccess: onClose },
    );
  }

  return (
    <FormDrawer
      isOpen
      onClose={onClose}
      title="Assign employee roles"
      description={`Choose what ${employeeDisplayName(employee)} can work on.`}
      onSubmit={submit}
      submitLabel="Save roles"
      isSubmitting={replaceRoles.isPending}
      error={roleError?.message ?? null}
    >
      <FormErrorSummary errors={roleError?.fieldErrors ?? {}} />
      {!canListRoles ? (
        <p className="text-sm text-[var(--vms-ink-muted)]">
          Role assignment requires roles.list and roles.update.
        </p>
      ) : roles.isPending ? (
        <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
          Loading employee roles…
        </p>
      ) : roles.isError ? (
        <p role="alert" className="text-sm text-[var(--vms-danger)]">
          {parseApiError(roles.error).message}
        </p>
      ) : roles.data?.length ? (
        <div className="space-y-2">
          {roles.data.map((role) => (
            <label
              key={role.id}
              className="flex items-start gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3 py-2"
            >
              <Checkbox
                checked={roleIds.includes(role.id)}
                onChange={(event) =>
                  toggleRole(role.id, event.target.checked)
                }
                aria-label={role.name}
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{role.name}</span>
                <span className="block text-xs text-[var(--vms-ink-muted)]">
                  {role.description ||
                    `${role.permissions_parsed.length} explicit permissions`}
                </span>
                {role.maintenance_categories?.length ? (
                  <span className="mt-1 block text-xs text-[var(--vms-ink-muted)]">
                    Work: {role.maintenance_categories.join(", ")}
                  </span>
                ) : null}
              </span>
            </label>
          ))}
        </div>
      ) : (
        <p className="text-sm text-[var(--vms-ink-muted)]">
          No employee roles are available. Create employee roles in Site
          configuration first.
        </p>
      )}
    </FormDrawer>
  );
}
