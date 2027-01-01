"use client";

import { useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { PermissionSelector } from "@/components/admin/PermissionSelector";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { SlideOver } from "@/components/ui/SlideOver";
import {
  useAdminDeleteRole,
  useAdminPermissions,
  useAdminRoles,
  useCreateRole,
  useUpdateRole,
} from "@/hooks/use-admin-access";
import { parseApiError } from "@/lib/error-utils";
import type { AdminRole } from "@/types";

const PAGE_SIZE = 10;

type RoleDraft = {
  name: string;
  code: string;
  description: string;
  permissions: string[];
};

type RoleValidation = Partial<Record<"name" | "code" | "permissions", string>>;

function draftFor(role: AdminRole | null): RoleDraft {
  return {
    name: role?.name ?? "",
    code: role?.code ?? "",
    description: role?.description ?? "",
    permissions: role?.permissions_parsed ?? [],
  };
}

export function OrganizationRolesPanel({
  canCreate,
  canUpdate,
  canDelete,
}: {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<AdminRole | null | "new">(null);
  const [deleting, setDeleting] = useState<AdminRole | null>(null);
  const [draft, setDraft] = useState<RoleDraft>(() => draftFor(null));
  const [validation, setValidation] = useState<RoleValidation>({});
  const [notice, setNotice] = useState("");
  const nameRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const permissionsRef = useRef<HTMLFieldSetElement>(null);
  const roles = useAdminRoles({
    page,
    pageSize: PAGE_SIZE,
    search: search || undefined,
  });
  const permissions = useAdminPermissions();
  const create = useCreateRole();
  const update = useUpdateRole();
  const remove = useAdminDeleteRole();

  function openEditor(role: AdminRole | null) {
    setDraft(draftFor(role));
    setValidation({});
    create.reset();
    update.reset();
    setEditing(role ?? "new");
  }

  function clearMutationErrors() {
    if (create.isError) create.reset();
    if (update.isError) update.reset();
  }

  const parsedServerError =
    create.isError || update.isError
      ? parseApiError(create.error || update.error)
      : null;
  const serverFieldErrors = parsedServerError?.fieldErrors ?? {};
  const knownRoleFields = ["name", "code", "description", "permissions"];
  const hasUnmappedServerError = Object.keys(serverFieldErrors).some(
    (field) => !knownRoleFields.includes(field),
  );
  const formError =
    parsedServerError &&
    (Object.keys(serverFieldErrors).length === 0 || hasUnmappedServerError)
      ? parsedServerError.message
      : null;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const name = draft.name.trim();
    const code = draft.code.trim().toLowerCase().replace(/\s+/g, "_");
    const nextValidation: RoleValidation = {};
    if (!name) nextValidation.name = "Enter a role name.";
    if (!code) {
      nextValidation.code = "Enter a role code.";
    } else if (!/^[a-z][a-z0-9_]*$/.test(code)) {
      nextValidation.code =
        "Use lowercase letters, numbers, and underscores. Start with a letter.";
    }
    if (!draft.permissions.length) {
      nextValidation.permissions = "Select at least one permission.";
    }
    if (Object.keys(nextValidation).length) {
      setValidation(nextValidation);
      if (nextValidation.name) nameRef.current?.focus();
      else if (nextValidation.code) codeRef.current?.focus();
      else permissionsRef.current?.focus();
      return;
    }
    setValidation({});
    const payload = {
      name,
      code,
      description: draft.description.trim(),
      permissions: draft.permissions,
    };
    if (editing === "new") {
      create.mutate(payload, {
        onSuccess: () => {
          setNotice(`${name} role created.`);
          setEditing(null);
        },
      });
    } else if (editing) {
      update.mutate(
        { roleId: editing.id, data: payload },
        {
          onSuccess: () => {
            setNotice(`${name} role updated.`);
            setEditing(null);
          },
        },
      );
    }
  }

  const columns: Column<AdminRole>[] = [
    {
      key: "name",
      header: "Role",
      minWidth: 240,
      accessor: (role) => (
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{role.name}</p>
          {role.description ? (
            <p className="mt-0.5 truncate text-xs text-[var(--vms-ink-muted)]">
              {role.description}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "code",
      header: "Code",
      minWidth: 140,
      accessor: (role) => <Badge variant="neutral">{role.code}</Badge>,
    },
    {
      key: "permissions",
      header: "Access",
      minWidth: 160,
      accessor: (role) => (
        <span className="text-sm text-[var(--vms-ink-muted)]">
          {role.permissions_parsed.includes("*")
            ? "Full access"
            : `${role.permissions_parsed.length} permissions`}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      minWidth: 200,
      mobileHide: true,
      accessor: (role) =>
        role.code === "super_admin" ? (
          <span className="text-xs text-[var(--vms-ink-muted)]">
            Protected owner role
          </span>
        ) : (
          <div className="flex justify-end gap-1">
            {canUpdate ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => openEditor(role)}
              >
                Edit
              </Button>
            ) : null}
            {canDelete ? (
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Delete ${role.name}`}
                onClick={() => setDeleting(role)}
              >
                <Trash2 className="h-4 w-4 text-[var(--vms-danger)]" />
              </Button>
            ) : null}
          </div>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Organization roles</h2>
          <p className="text-sm text-[var(--vms-ink-muted)]">
            Define the permissions available to organization administrators.
          </p>
        </div>
        {canCreate ? (
          <Button onClick={() => openEditor(null)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create role
          </Button>
        ) : null}
      </div>
      {notice ? (
        <InlineAlert tone="success" onDismiss={() => setNotice("")}>
          {notice}
        </InlineAlert>
      ) : null}
      <DataTable
        data={roles.data?.items ?? []}
        columns={columns}
        tableLabel="Organization roles"
        searchPlaceholder="Search roles"
        initialSearch={search}
        onSearchChange={(value) => {
          setSearch(value.trim());
          setPage(1);
        }}
        serverSide
        total={roles.data?.total ?? 0}
        currentPage={roles.data?.page ?? page}
        onPageChange={setPage}
        pageSize={PAGE_SIZE}
        pageSizeOptions={[PAGE_SIZE]}
        isLoading={roles.isPending}
        isFetching={roles.isFetching}
        errorMessage={
          roles.isError && !roles.data
            ? parseApiError(roles.error).message
            : undefined
        }
        isStale={roles.isError && !!roles.data}
        onRetry={() => void roles.refetch()}
        emptyMessage={
          search
            ? "No roles match this search"
            : canCreate
              ? "No organization roles are configured yet. Create the first role to define which permissions organization administrators receive."
              : "No organization roles are configured yet. Contact an organization administrator with role-management access to create roles."
        }
        mobileSummary={(role) => (
          <div className="space-y-2">
            <div className="min-w-0">
              <p className="truncate font-semibold">{role.name}</p>
              <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                {role.code}
              </p>
            </div>
            <p className="text-sm text-[var(--vms-ink-muted)]">
              {role.permissions_parsed.includes("*")
                ? "Full organization access"
                : `${role.permissions_parsed.length} permission${role.permissions_parsed.length === 1 ? "" : "s"}`}
            </p>
            {role.code !== "super_admin" && (canUpdate || canDelete) ? (
              <div className="flex flex-wrap gap-2 border-t border-[var(--vms-line)] pt-2">
                {canUpdate ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="min-h-11"
                    onClick={() => openEditor(role)}
                  >
                    Edit role
                  </Button>
                ) : null}
                {canDelete ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="min-h-11 text-[var(--vms-danger)]"
                    onClick={() => setDeleting(role)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Delete role
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      />
      <SlideOver
        isOpen={editing !== null}
        onClose={() => setEditing(null)}
        title={
          editing === "new"
            ? "Create organization role"
            : "Edit organization role"
        }
        description="Role permissions apply only to organization administration."
        size="lg"
      >
        <form className="space-y-5" onSubmit={submit}>
          <Field
            id="org_role_name"
            label="Role name"
            required
            error={validation.name || serverFieldErrors.name}
          >
            {(control) => (
              <input
                {...control}
                ref={nameRef}
                className={fieldControlClassName}
                value={draft.name}
                onChange={(event) => {
                  setDraft((current) => ({
                    ...current,
                    name: event.target.value,
                  }));
                  setValidation((current) => ({ ...current, name: undefined }));
                  clearMutationErrors();
                }}
              />
            )}
          </Field>
          <Field
            id="org_role_code"
            label="Role code"
            required
            description="Lowercase letters, numbers, and underscores."
            error={validation.code || serverFieldErrors.code}
          >
            {(control) => (
              <input
                {...control}
                ref={codeRef}
                className={fieldControlClassName}
                value={draft.code}
                onChange={(event) => {
                  setDraft((current) => ({
                    ...current,
                    code: event.target.value,
                  }));
                  setValidation((current) => ({ ...current, code: undefined }));
                  clearMutationErrors();
                }}
              />
            )}
          </Field>
          <Field
            id="org_role_description"
            label="Description"
            error={serverFieldErrors.description}
          >
            {(control) => (
              <textarea
                {...control}
                className={`${fieldControlClassName} min-h-20`}
                value={draft.description}
                onChange={(event) => {
                  setDraft((current) => ({
                    ...current,
                    description: event.target.value,
                  }));
                  clearMutationErrors();
                }}
              />
            )}
          </Field>
          <fieldset
            ref={permissionsRef}
            tabIndex={-1}
            aria-invalid={
              validation.permissions || serverFieldErrors.permissions
                ? true
                : undefined
            }
            aria-describedby={
              validation.permissions || serverFieldErrors.permissions
                ? "org-role-permissions-error"
                : undefined
            }
            className="space-y-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            <legend className="text-sm font-medium">Permissions</legend>
            <Checkbox
              label="Grant all organization permissions"
              checked={draft.permissions.includes("*")}
              onChange={(event) => {
                setDraft((current) => ({
                  ...current,
                  permissions: event.target.checked ? ["*"] : [],
                }));
                setValidation((current) => ({
                  ...current,
                  permissions: undefined,
                }));
                clearMutationErrors();
              }}
            />
            {!draft.permissions.includes("*") ? (
              permissions.isPending ? (
                <p className="text-sm text-[var(--vms-ink-muted)]">
                  Loading permissions…
                </p>
              ) : permissions.isError && !permissions.data ? (
                <div role="alert" className="text-sm text-[var(--vms-danger)]">
                  Permissions could not be loaded.{" "}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={permissions.isFetching}
                    onClick={() => void permissions.refetch()}
                  >
                    {permissions.isFetching ? "Retrying…" : "Retry"}
                  </Button>
                </div>
              ) : permissions.data ? (
                <div className="space-y-2">
                  {permissions.isError ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--vms-warning)]/30 bg-[var(--vms-warning-subtle)] px-3 py-2 text-xs text-[var(--vms-ink)]">
                      <p role="status">
                        Permission choices could not be refreshed. The last
                        loaded choices remain available.
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="min-h-11 shrink-0"
                        disabled={permissions.isFetching}
                        onClick={() => void permissions.refetch()}
                      >
                        {permissions.isFetching ? "Retrying…" : "Retry"}
                      </Button>
                    </div>
                  ) : null}
                  <PermissionSelector
                    permissions={permissions.data}
                    value={draft.permissions}
                    onChange={(value) => {
                      setDraft((current) => ({
                        ...current,
                        permissions: value,
                      }));
                      setValidation((current) => ({
                        ...current,
                        permissions: undefined,
                      }));
                      clearMutationErrors();
                    }}
                  />
                </div>
              ) : null
            ) : null}
          </fieldset>
          {validation.permissions || serverFieldErrors.permissions ? (
            <p
              id="org-role-permissions-error"
              role="alert"
              className="text-sm text-[var(--vms-danger)]"
            >
              {validation.permissions || serverFieldErrors.permissions}
            </p>
          ) : null}
          {formError ? (
            <InlineAlert tone="danger">{formError}</InlineAlert>
          ) : null}
          <div className="flex justify-end gap-2 border-t border-[var(--vms-line)] pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditing(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={create.isPending || update.isPending}
              disabled={
                create.isPending ||
                update.isPending ||
                (!draft.permissions.includes("*") && !permissions.data)
              }
            >
              {editing === "new" ? "Create role" : "Save role"}
            </Button>
          </div>
        </form>
      </SlideOver>
      <Modal
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete organization role?"
        description={
          deleting
            ? `Delete ${deleting.name}? Administrators assigned this role may lose access.`
            : undefined
        }
        size="sm"
      >
        {remove.isError ? (
          <InlineAlert tone="danger" className="mb-4">
            {parseApiError(remove.error).message}
          </InlineAlert>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleting(null)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            isLoading={remove.isPending}
            onClick={() => {
              if (deleting)
                remove.mutate(deleting.id, {
                  onSuccess: () => {
                    setNotice(`${deleting.name} role deleted.`);
                    setDeleting(null);
                  },
                });
            }}
          >
            Delete role
          </Button>
        </div>
      </Modal>
    </div>
  );
}
