"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, UserCog } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { FormSection } from "@/components/ui/form/FormSection";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { useSiteAccess } from "@/features/context/use-site-access";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { useAppStore } from "@/store/app-store";
import { type SiteManager, managersApi, type SiteRole } from "./api";

export function ManagersWorkspace() {
  const selectedSite = useAppStore((state) => state.selectedSite);
  const queryClient = useQueryClient();
  const access = useSiteAccess();
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<SiteManager | null>(null);
  const [removing, setRemoving] = useState<SiteManager | null>(null);
  const [notice, setNotice] = useState("");
  const siteId = selectedSite?.id;
  const canListRoles = access.isAdministrator && access.allowed("roles.list");
  const canAssignRoles =
    canListRoles && access.isAdministrator && access.allowed("roles.update");
  const managers = useQuery({
    queryKey: ["site-managers", siteId],
    queryFn: () => managersApi.list(siteId!),
    enabled: !!siteId,
    retry: false,
  });
  const roles = useQuery({
    queryKey: ["site-roles", siteId],
    queryFn: () => managersApi.roles(),
    enabled: !!siteId && canAssignRoles,
    retry: false,
  });
  const canAdd = access.isAdministrator && access.allowed("admins.create");
  const canEditRoles = canAssignRoles;
  const canRemove = access.isAdministrator && access.allowed("admins.update");
  const removeManager = useMutation({
    mutationFn: (assignmentId: string) => {
      if (!siteId) throw new Error("Select a Site before removing a manager.");
      return managersApi.remove(siteId, assignmentId);
    },
    onSuccess: async () => {
      setRemoving(null);
      setNotice("Manager access removed.");
      await queryClient.invalidateQueries({
        queryKey: ["site-managers", siteId],
      });
    },
  });
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (managers.data?.managers ?? []).filter((manager) =>
      [manager.user.name, manager.user.email || ""]
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [managers.data?.managers, search]);
  const columns: Column<SiteManager>[] = [
    {
      key: "manager",
      header: "Manager",
      minWidth: 220,
      accessor: (manager) => (
        <span>
          <strong className="block">{manager.user.name}</strong>
          <span className="block text-xs text-[var(--vms-ink-muted)]">
            {manager.user.email || "No email"}
          </span>
        </span>
      ),
      sortable: true,
    },
    {
      key: "roles",
      header: "Roles",
      minWidth: 170,
      accessor: (manager) => (
        <span className="flex flex-wrap gap-1">
          {manager.roles.length ? (
            manager.roles.map((role) => (
              <Badge key={role.id} variant="neutral">
                {role.name}
              </Badge>
            ))
          ) : (
            <span className="text-xs text-[var(--vms-ink-muted)]">
              No roles
            </span>
          )}
        </span>
      ),
    },
    {
      key: "permissions",
      header: "Authority",
      minWidth: 160,
      accessor: (manager) => (
        <span className="text-xs text-[var(--vms-ink-muted)]">
          {manager.effective_permissions.includes("*")
            ? "Full Site authority"
            : `${manager.effective_permissions.length} permissions`}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      mobileHide: true,
      minWidth: 180,
      accessor: (manager) =>
        canEditRoles || canRemove ? (
          <span className="flex gap-2">
            {canEditRoles ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditing(manager)}
              >
                Roles
              </Button>
            ) : null}
            {canRemove ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  removeManager.reset();
                  setRemoving(manager);
                }}
              >
                Remove
              </Button>
            ) : null}
          </span>
        ) : null,
    },
  ];
  if (!siteId) {
    return (
      <main className="space-y-5 pb-10">
        <EmptySite />
      </main>
    );
  }
  return (
    <main className="mx-auto w-full max-w-[1360px] space-y-5 pb-10 text-[var(--vms-ink)]">
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-2">
            <UserCog className="h-4 w-4" aria-hidden="true" />
            {selectedSite?.name} / Site administration
          </span>
        }
        title="Managers"
        description="Site managers administer this Site and its child hierarchy. They are separate from Place parties and may also hold a Party relationship at any child Place."
        primaryAction={
          canAdd ? (
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add manager
            </Button>
          ) : undefined
        }
      />
      {notice ? (
        <InlineAlert tone="success" title="Manager updated">
          {notice}
        </InlineAlert>
      ) : null}
      {managers.isError && !managers.data ? (
        <InlineAlert
          tone="danger"
          title="Managers could not be loaded"
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => managers.refetch()}
            >
              Retry
            </Button>
          }
        >
          {parseApiError(managers.error).message}
        </InlineAlert>
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          tableLabel="Site managers"
          searchable
          initialSearch={search}
          onSearchChange={setSearch}
          isLoading={managers.isPending}
          isFetching={managers.isFetching}
          errorMessage={
            managers.isError ? parseApiError(managers.error).message : null
          }
          isStale={managers.isError && Boolean(managers.data)}
          onRetry={() => void managers.refetch()}
          emptyMessage={
            search
              ? "No Site managers match this search."
              : canAdd
                ? "No Site managers are assigned to this Site yet. Add a manager to delegate Site administration."
                : "No Site managers are assigned to this Site yet. Ask an organization administrator to assign one."
          }
          mobileSummary={(manager) => (
            <div className="space-y-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--vms-ink)]">
                  {manager.user.name}
                </p>
                <p className="mt-0.5 truncate text-xs text-[var(--vms-ink-muted)]">
                  {manager.user.email || "No email"}
                </p>
              </div>
              <div className="flex flex-wrap gap-1">
                {manager.roles.length ? (
                  manager.roles.map((role) => (
                    <Badge key={role.id} variant="neutral">
                      {role.name}
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-[var(--vms-ink-muted)]">
                    No roles assigned
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--vms-ink-muted)]">
                {manager.effective_permissions.includes("*")
                  ? "Full Site authority"
                  : `${manager.effective_permissions.length} permissions`}
              </p>
              {canEditRoles || canRemove ? (
                <div className="flex flex-wrap gap-2 border-t border-[var(--vms-line)] pt-2">
                  {canEditRoles ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-11"
                      onClick={() => setEditing(manager)}
                    >
                      Roles
                    </Button>
                  ) : null}
                  {canRemove ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="min-h-11"
                      onClick={() => {
                        removeManager.reset();
                        setRemoving(manager);
                      }}
                    >
                      Remove
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
        />
      )}
      <AddManagerModal
        open={addOpen}
        siteId={siteId}
        roles={roles.data?.items ?? []}
        canAssignRoles={canAssignRoles}
        rolesLoading={roles.isPending}
        rolesError={
          roles.isError && !roles.data
            ? parseApiError(roles.error).message
            : null
        }
        onRetryRoles={() => void roles.refetch()}
        onClose={() => setAddOpen(false)}
        onSaved={async () => {
          setAddOpen(false);
          setNotice("Manager invited and assigned to this Site.");
          await queryClient.invalidateQueries({
            queryKey: ["site-managers", siteId],
          });
        }}
      />
      <ManagerRolesModal
        manager={editing}
        siteId={siteId}
        roles={roles.data?.items ?? []}
        onClose={() => setEditing(null)}
        onSaved={async () => {
          setEditing(null);
          setNotice("Manager roles replaced.");
          await queryClient.invalidateQueries({
            queryKey: ["site-managers", siteId],
          });
        }}
      />
      <Modal
        isOpen={Boolean(removing)}
        onClose={() =>
          removeManager.isPending ? undefined : setRemoving(null)
        }
        title="Remove Site manager"
      >
        <div className="space-y-4 p-1">
          <p className="text-sm leading-6 text-[var(--vms-ink-muted)]">
            Remove {removing?.user.name} from this Site? They will lose Site
            management authority immediately.
          </p>
          {removeManager.isError ? (
            <InlineAlert tone="danger" title="Manager could not be removed">
              {parseApiError(removeManager.error).message}
            </InlineAlert>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              disabled={removeManager.isPending}
              onClick={() => setRemoving(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="min-h-11"
              isLoading={removeManager.isPending}
              onClick={() => {
                if (removing) removeManager.mutate(removing.assignment_id);
              }}
            >
              Remove manager
            </Button>
          </div>
        </div>
      </Modal>
    </main>
  );
}

function EmptySite() {
  return (
    <InlineAlert
      tone="warning"
      title="Select a Site workspace"
      action={
        <Button asChild>
          <Link href="/admin/site/configuration">Open Site configuration</Link>
        </Button>
      }
    >
      Managers are administered per Site.
    </InlineAlert>
  );
}

function AddManagerModal({
  open,
  siteId,
  roles,
  canAssignRoles,
  rolesLoading,
  rolesError,
  onRetryRoles,
  onClose,
  onSaved,
}: {
  open: boolean;
  siteId: string;
  roles: SiteRole[];
  canAssignRoles: boolean;
  rolesLoading: boolean;
  rolesError: string | null;
  onRetryRoles: () => void;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [roleError, setRoleError] = useState("");
  const [errors, setErrors] = useState<
    Partial<Record<"displayName" | "email", string>>
  >({});
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const rolesRef = useRef<HTMLFieldSetElement>(null);
  const mutation = useMutation({
    mutationFn: () =>
      managersApi.add(siteId, {
        display_name: displayName.trim(),
        email: email.trim(),
        ...(canAssignRoles && roles.length
          ? { role_ids: selectedRoleIds }
          : {}),
      }),
    onSuccess: onSaved,
  });
  const requestError = mutation.isError ? parseApiError(mutation.error) : null;
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, {
        display_name: "manager-name",
        email: "manager-email",
        role_ids: "new-manager-roles",
      })
    : { errors: {}, hasUnmappedErrors: false };
  useEffect(() => {
    if (!open) return;
    setDisplayName("");
    setEmail("");
    setSelectedRoleIds([]);
    setErrors({});
    setRoleError("");
    mutation.reset();
    // A fresh invitation starts each time the add drawer opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Partial<Record<"displayName" | "email", string>> = {};
    if (!displayName.trim())
      next.displayName = "Enter the manager’s full name.";
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      next.email = "Enter the manager’s email address.";
    } else if (emailRef.current?.validity.typeMismatch) {
      next.email = "Enter a valid email address.";
    }
    if (canAssignRoles && roles.length && !selectedRoleIds.length) {
      setRoleError("Select at least one Site role for this manager.");
    } else {
      setRoleError("");
    }
    setErrors(next);
    const missingRole =
      canAssignRoles && roles.length > 0 && selectedRoleIds.length === 0;
    if (Object.keys(next).length || missingRole) {
      if (next.displayName) nameRef.current?.focus();
      else emailRef.current?.focus();
      if (!Object.keys(next).length) rolesRef.current?.focus();
      return;
    }
    mutation.mutate();
  }
  return (
    <FormDrawer
      isOpen={open}
      onClose={onClose}
      title="Add Site manager"
      description="Appoint a manager to this Site. Their authority can be refined after activation."
      onSubmit={submit}
      submitLabel="Add manager"
      isSubmitting={mutation.isPending}
      canSubmit={!canAssignRoles || (!rolesLoading && !rolesError)}
      error={
        requestError &&
        (mappedRequestErrors.hasUnmappedErrors ||
          !Object.keys(mappedRequestErrors.errors).length)
          ? requestError.message
          : null
      }
      footerNote="Managers are separate from Place parties. The same identity can also hold a party relationship."
    >
      <FormSection
        title="Manager identity"
        description="Use the name and email the manager uses to sign in."
      >
        <FormErrorSummary errors={mappedRequestErrors.errors} />
        <Field
          id="manager-name"
          label="Full name"
          required
          error={
            errors.displayName ?? mappedRequestErrors.errors["manager-name"]
          }
        >
          {(control) => (
            <input
              {...control}
              ref={nameRef}
              className={fieldControlClassName}
              maxLength={255}
              value={displayName}
              onChange={(event) => {
                setDisplayName(event.target.value);
                setErrors((current) => ({
                  ...current,
                  displayName: undefined,
                }));
                if (mutation.isError) mutation.reset();
              }}
              autoComplete="name"
            />
          )}
        </Field>
        <Field
          id="manager-email"
          label="Email address"
          required
          error={errors.email ?? mappedRequestErrors.errors["manager-email"]}
          description="We create a user for a new email or reuse the existing identity."
        >
          {(control) => (
            <input
              {...control}
              ref={emailRef}
              className={fieldControlClassName}
              type="email"
              maxLength={255}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setErrors((current) => ({ ...current, email: undefined }));
                if (mutation.isError) mutation.reset();
              }}
              autoComplete="email"
              inputMode="email"
            />
          )}
        </Field>
      </FormSection>
      {canAssignRoles ? (
        <FormSection
          title="Site roles"
          description="Choose the permissions this manager needs for this Site. You can change role assignments later."
        >
          {rolesLoading ? (
            <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
              Loading Site roles…
            </p>
          ) : rolesError ? (
            <InlineAlert
              tone="danger"
              title="Site roles could not be loaded"
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11"
                  onClick={onRetryRoles}
                >
                  Retry
                </Button>
              }
            >
              {rolesError}
            </InlineAlert>
          ) : roles.length ? (
            <fieldset
              id="new-manager-roles"
              ref={rolesRef}
              tabIndex={-1}
              aria-invalid={
                roleError || mappedRequestErrors.errors["new-manager-roles"]
                  ? true
                  : undefined
              }
              aria-describedby={
                roleError || mappedRequestErrors.errors["new-manager-roles"]
                  ? "new-manager-roles-error"
                  : undefined
              }
              className="space-y-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
            >
              <legend className="sr-only">
                Site roles for the new manager
              </legend>
              {roles.map((role) => (
                <div
                  key={role.id}
                  className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3 transition-colors hover:bg-[var(--vms-surface-subtle)]"
                >
                  <Checkbox
                    id={`new-site-manager-role-${role.id}`}
                    label={role.name}
                    description={
                      role.description ||
                      (role.permissions_parsed.includes("*")
                        ? "Full Site access"
                        : `${role.permissions_parsed.length} permissions`)
                    }
                    checked={selectedRoleIds.includes(role.id)}
                    onChange={(event) => {
                      if (mutation.isError) mutation.reset();
                      setSelectedRoleIds((current) =>
                        event.target.checked
                          ? Array.from(new Set([...current, role.id]))
                          : current.filter((id) => id !== role.id),
                      );
                      setRoleError("");
                    }}
                    className="py-2"
                  />
                </div>
              ))}
              {roleError || mappedRequestErrors.errors["new-manager-roles"] ? (
                <p
                  id="new-manager-roles-error"
                  role="alert"
                  className="text-sm text-[var(--vms-danger)]"
                >
                  {roleError || mappedRequestErrors.errors["new-manager-roles"]}
                </p>
              ) : null}
              <p className="text-xs text-[var(--vms-ink-muted)]">
                Selected: {selectedRoleIds.length} of {roles.length} roles
              </p>
            </fieldset>
          ) : (
            <p className="text-sm text-[var(--vms-ink-muted)]">
              No Site roles are available yet. The default Site administrator
              role will be assigned.
            </p>
          )}
        </FormSection>
      ) : null}
    </FormDrawer>
  );
}

function ManagerRolesModal({
  manager,
  siteId,
  roles,
  onClose,
  onSaved,
}: {
  manager: SiteManager | null;
  siteId: string;
  roles: SiteRole[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [selectionError, setSelectionError] = useState("");
  const rolesRef = useRef<HTMLFieldSetElement>(null);
  const currentId = manager?.assignment_id;
  useEffect(() => {
    setSelected(manager?.roles.map((role) => role.id) ?? []);
    setSelectionError("");
  }, [manager]);
  const mutation = useMutation({
    mutationFn: () => managersApi.replaceRoles(siteId, currentId!, selected),
    onSuccess: onSaved,
  });
  const requestError = mutation.isError ? parseApiError(mutation.error) : null;
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, {
        role_ids: "site-manager-roles",
      })
    : { errors: {}, hasUnmappedErrors: false };
  useEffect(() => {
    if (manager) mutation.reset();
    // Reset only when the active assignment changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manager?.assignment_id]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentId) return;
    if (!selected.length) {
      setSelectionError("Select at least one role to retain Site access.");
      rolesRef.current?.focus();
      return;
    }
    setSelectionError("");
    mutation.mutate();
  }
  return (
    <FormDrawer
      isOpen={!!manager}
      onClose={onClose}
      title={`Roles for ${manager?.user.name || "manager"}`}
      description="Choose the Site roles that define this manager’s authority."
      onSubmit={submit}
      submitLabel="Save roles"
      isSubmitting={mutation.isPending}
      canSubmit={roles.length > 0}
      error={
        requestError &&
        (mappedRequestErrors.hasUnmappedErrors ||
          !Object.keys(mappedRequestErrors.errors).length)
          ? requestError.message
          : null
      }
      footerNote="At least one role must remain assigned to keep Site access."
    >
      <FormSection
        title="Site role grants"
        description="These grants apply to Site administration, separately from any Place party relationship."
      >
        <FormErrorSummary errors={mappedRequestErrors.errors} />
        {roles.length ? (
          <fieldset
            id="site-manager-roles"
            ref={rolesRef}
            tabIndex={-1}
            aria-invalid={
              selectionError || mappedRequestErrors.errors["site-manager-roles"]
                ? true
                : undefined
            }
            aria-describedby={
              selectionError || mappedRequestErrors.errors["site-manager-roles"]
                ? "site-manager-role-error"
                : undefined
            }
            className="space-y-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            <legend className="sr-only">Available Site roles</legend>
            {roles.map((role) => (
              <div
                key={role.id}
                className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3 transition-colors hover:bg-[var(--vms-surface-subtle)]"
              >
                <Checkbox
                  id={`site-manager-role-${role.id}`}
                  label={role.name}
                  description={
                    role.description || role.permissions_parsed.join(", ")
                  }
                  checked={selected.includes(role.id)}
                  onChange={(event) => {
                    if (mutation.isError) mutation.reset();
                    setSelected((current) =>
                      event.target.checked
                        ? Array.from(new Set([...current, role.id]))
                        : current.filter((id) => id !== role.id),
                    );
                    setSelectionError("");
                  }}
                  className="py-2"
                />
              </div>
            ))}
          </fieldset>
        ) : (
          <InlineAlert tone="warning" title="No Site roles available">
            Create a Site role before changing this manager’s assignments.
          </InlineAlert>
        )}
        {selectionError || mappedRequestErrors.errors["site-manager-roles"] ? (
          <p
            id="site-manager-role-error"
            role="alert"
            className="text-sm text-[var(--vms-danger)]"
          >
            {selectionError || mappedRequestErrors.errors["site-manager-roles"]}
          </p>
        ) : null}
        {roles.length ? (
          <p className="text-xs text-[var(--vms-ink-muted)]">
            Selected: {selected.length} of {roles.length} roles
          </p>
        ) : null}
      </FormSection>
    </FormDrawer>
  );
}
