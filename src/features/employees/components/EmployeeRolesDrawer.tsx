"use client";

import { FormEvent, useState } from "react";

import { Checkbox } from "@/components/ui/Checkbox";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { ErrorMessage } from "@/components/ui/form/ErrorMessage";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { humanize } from "@/lib/strings";

import type { SiteEmployee } from "../api";
import { employeeDisplayName, permissionCountLabel } from "../lib";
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
  const mappedRoleErrors = roleError
    ? mapApiFieldErrors(roleError.fieldErrors, {
        role_ids: "employee-roles",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const roleErrorAlert =
    roleError &&
    (mappedRoleErrors.hasUnmappedErrors ||
      !Object.keys(mappedRoleErrors.errors).length)
      ? roleError.message
      : null;
  const rolesFieldError = mappedRoleErrors.errors["employee-roles"];
  const initialRoleIds = [...employee.roles.map((role) => role.id)].sort();
  const nextRoleIds = [...roleIds].sort();
  const rolesDirty =
    initialRoleIds.length !== nextRoleIds.length ||
    initialRoleIds.some((roleId, index) => roleId !== nextRoleIds[index]);

  function toggleRole(roleId: string, checked: boolean) {
    if (replaceRoles.isError) replaceRoles.reset();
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
      title="Employee roles"
      description={`Select the roles that control access and assigned work for ${employeeDisplayName(employee)}.`}
      onSubmit={submit}
      submitLabel="Save roles"
      isSubmitting={replaceRoles.isPending}
      canSubmit={rolesDirty && canListRoles && !replaceRoles.isPending}
      footerNote={
        canListRoles
          ? `${roleIds.length} role${roleIds.length === 1 ? "" : "s"} selected`
          : undefined
      }
      error={roleErrorAlert}
    >
      <FormErrorSummary errors={mappedRoleErrors.errors} />
      <div
        id="employee-roles"
        tabIndex={-1}
        aria-invalid={rolesFieldError ? true : undefined}
        aria-describedby={rolesFieldError ? "employee-roles-error" : undefined}
        aria-errormessage={rolesFieldError ? "employee-roles-error" : undefined}
        className="space-y-2 rounded-[var(--vms-radius-control)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
      >
      {!canListRoles ? (
        <p className="text-sm text-[var(--vms-ink-muted)]">
          You do not have permission to assign employee roles.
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
                onChange={(event) => toggleRole(role.id, event.target.checked)}
                aria-label={role.name}
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{role.name}</span>
                <span className="block text-xs text-[var(--vms-ink-muted)]">
                  {role.description ||
                    permissionCountLabel(role.permissions_parsed.length)}
                </span>
                {role.maintenance_categories?.length ? (
                  <span className="mt-1 block text-xs text-[var(--vms-ink-muted)]">
                    Work categories:{" "}
                    {role.maintenance_categories.map(humanize).join(", ")}
                  </span>
                ) : null}
              </span>
            </label>
          ))}
        </div>
      ) : (
        <p className="text-sm text-[var(--vms-ink-muted)]">
          No employee roles exist. Create them in Site configuration, then
          return here.
        </p>
      )}
      </div>
      <ErrorMessage id="employee-roles-error" error={rolesFieldError} />
    </FormDrawer>
  );
}
