"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { FormSection } from "@/components/ui/form/FormSection";
import { Checkbox } from "@/components/ui/Checkbox";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Skeleton } from "@/components/ui/Skeleton";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { ErrorMessage } from "@/components/ui/form/ErrorMessage";

import type { OrganizationManager, OrganizationSiteRole } from "../api";
import { useReplaceOrganizationManagerRoles } from "../queries";

export function OrganizationManagerRolesDrawer({
  manager,
  roles,
  rolesLoading,
  rolesError,
  rolesStale,
  rolesRetrying,
  onRetryRoles,
  slug,
  onClose,
}: {
  manager: OrganizationManager | null;
  roles: OrganizationSiteRole[];
  rolesLoading: boolean;
  rolesError: string | null;
  rolesStale: boolean;
  rolesRetrying: boolean;
  onRetryRoles: () => void;
  slug?: string | null;
  onClose: () => void;
}) {
  const mutation = useReplaceOrganizationManagerRoles(slug);
  const [selected, setSelected] = useState<string[]>([]);
  const initialIds = manager?.roles.map((role) => role.id).sort() ?? [];
  const selectedIds = [...selected].sort();
  const hasChanges =
    initialIds.length !== selectedIds.length ||
    initialIds.some((id, index) => id !== selectedIds[index]);
  const selectedRoles = roles.filter((role) => selected.includes(role.id));
  const hasFullAuthority = selectedRoles.some((role) =>
    role.permissions.includes("*"),
  );
  const effectivePermissionCount = new Set(
    selectedRoles.flatMap((role) => role.permissions),
  ).size;

  useEffect(() => {
    setSelected(manager?.roles.map((role) => role.id) ?? []);
    mutation.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manager?.assignment_id]);

  function toggle(roleId: string) {
    if (mutation.isError) mutation.reset();
    setSelected((current) =>
      current.includes(roleId)
        ? current.filter((id) => id !== roleId)
        : [...current, roleId],
    );
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!manager || selected.length === 0) return;
    if (mutation.isError) mutation.reset();
    mutation.mutate(
      { assignmentId: manager.assignment_id, roleIds: selected },
      { onSuccess: onClose },
    );
  }

  const requestError = mutation.isError ? parseApiError(mutation.error) : null;
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, {
        role_ids: "organization-manager-roles",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const roleFieldError = mappedRequestErrors.errors["organization-manager-roles"];
  const errorMessage =
    requestError &&
    (mappedRequestErrors.hasUnmappedErrors ||
      !Object.keys(mappedRequestErrors.errors).length)
      ? requestError.message
      : null;

  return (
    <FormDrawer
      isOpen={Boolean(manager)}
      onClose={() => (mutation.isPending ? undefined : onClose())}
      title={`Roles for ${manager?.user.name || "manager"}`}
      description={`${manager?.site.name || "Site"} · replace the effective Site role grants.`}
      onSubmit={submit}
      submitLabel="Save roles"
      isSubmitting={mutation.isPending}
      canSubmit={Boolean(
        manager &&
        roles.length > 0 &&
        selected.length > 0 &&
        hasChanges &&
        !mutation.isPending,
      )}
      error={errorMessage}
      footerNote="A manager must keep at least one role. Save activates only after the selection changes."
    >
      <FormSection
        title="Role grants"
        description="Roles control what the manager can read and change inside the Site."
      >
        <div
          id="organization-manager-roles"
          tabIndex={-1}
          aria-invalid={roleFieldError ? true : undefined}
          aria-describedby={
            roleFieldError ? "organization-manager-roles-error" : undefined
          }
          aria-errormessage={
            roleFieldError ? "organization-manager-roles-error" : undefined
          }
          className="space-y-2 rounded-[var(--vms-radius-control)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
        >
        {rolesError ? (
          <InlineAlert
            tone={rolesStale ? "warning" : "danger"}
            title={
              rolesStale
                ? "Site roles could not be refreshed"
                : "Site roles could not be loaded"
            }
            action={
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="min-h-11"
                isLoading={rolesRetrying}
                onClick={onRetryRoles}
              >
                Retry
              </Button>
            }
          >
            {rolesError}
            {rolesStale
              ? " The last available role choices remain visible."
              : null}
          </InlineAlert>
        ) : null}
        {rolesLoading && roles.length === 0 ? (
          <div
            className="space-y-2"
            role="status"
            aria-label="Loading Site roles"
          >
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} className="h-[4.5rem] w-full" />
            ))}
          </div>
        ) : roles.length > 0 ? (
          <div className="space-y-2">
            {roles.map((role) => {
              const checked = selected.includes(role.id);
              return (
                <div
                  key={role.id}
                  className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3 transition-colors hover:bg-[var(--vms-surface-subtle)]"
                >
                  <Checkbox
                    id={`organization-manager-role-${role.id}`}
                    label={role.name}
                    description={
                      role.permissions.includes("*")
                        ? "Full Site authority"
                        : `${role.permissions.length} permissions`
                    }
                    checked={checked}
                    onChange={() => toggle(role.id)}
                    className="mt-0.5"
                  />
                </div>
              );
            })}
          </div>
        ) : !rolesError ? (
          <InlineAlert tone="warning" title="No Site roles configured">
            Create a Site role before assigning a manager. No role grants can be
            changed until the organization has a role catalog.
          </InlineAlert>
        ) : null}
        </div>
        <ErrorMessage
          id="organization-manager-roles-error"
          error={roleFieldError}
        />
        {roles.length > 0 ? (
          <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-3 py-2.5">
            <p className="text-xs font-semibold text-[var(--vms-ink-muted)]">
              Authority in selected roles
            </p>
            <p className="mt-1 text-sm font-semibold text-[var(--vms-ink)]">
              {hasFullAuthority
                ? "Full Site authority"
                : `${effectivePermissionCount} distinct permission${effectivePermissionCount === 1 ? "" : "s"}`}
            </p>
          </div>
        ) : null}
      </FormSection>
    </FormDrawer>
  );
}
