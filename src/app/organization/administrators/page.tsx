"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Download,
  Mail,
  MoreHorizontal,
  Plus,
  ShieldAlert,
  Trash2,
  UserCog,
} from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  DataTable,
  type Column,
  type BulkAction,
} from "@/components/ui/DataTable";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { SlideOver } from "@/components/ui/SlideOver";
import {
  useAdminRoles,
  useAdmins,
  useCreateAdmin,
  useDeleteAdmin,
  useUpdateAdminRole,
} from "@/hooks/use-admin-access";
import { parseApiError } from "@/lib/error-utils";
import { hasAdminPermission } from "@/lib/permissions";
import { initials } from "@/lib/strings";
import { adminService } from "@/services/admin-service";
import type { Admin, AdminRole, CreateAdminRequest } from "@/types";
import { OrganizationAdminHeader } from "@/features/organization-admin/OrganizationAdminHeader";
import { OrganizationRolesPanel } from "@/features/organization-admin/OrganizationRolesPanel";

const PAGE_SIZE = 10;

type CreateDraft = CreateAdminRequest & {
  confirmEmail: string;
};

const emptyDraft: CreateDraft = {
  first_name: "",
  last_name: "",
  email: "",
  confirmEmail: "",
  role_id: "",
};

function displayName(admin: Admin) {
  const name = [admin.user?.first_name, admin.user?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  return name || admin.name || admin.user?.email || "Administrator";
}

function roleLabel(admin: Admin) {
  return (
    admin.roles?.map((role) => role.name).join(", ") ||
    admin.role?.name ||
    "No role"
  );
}

function isProtected(admin: Admin) {
  return [admin.role, ...(admin.roles || [])].some(
    (role) => role?.code === "super_admin",
  );
}

export default function OrganizationAdministratorsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("created_at|desc");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<Admin | null>(null);
  const [deletingAdmin, setDeletingAdmin] = useState<Admin | null>(null);
  const [draft, setDraft] = useState<CreateDraft>(emptyDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [section, setSection] = useState<"members" | "roles">("members");
  const membersTabRef = useRef<HTMLButtonElement>(null);
  const rolesTabRef = useRef<HTMLButtonElement>(null);

  function selectSection(next: "members" | "roles") {
    setSection(next);
    (next === "members" ? membersTabRef : rolesTabRef).current?.focus();
  }

  const profile = useQuery({
    queryKey: ["organization-admin-profile"],
    queryFn: async () => (await adminService.getAdminProfile()).data,
  });
  const admins = useAdmins({
    page,
    pageSize: PAGE_SIZE,
    search: search || undefined,
    sort,
  });
  const roles = useAdminRoles({ page: 1, pageSize: 100 });
  const createAdmin = useCreateAdmin();
  const updateRole = useUpdateAdminRole();
  const deleteAdmin = useDeleteAdmin();

  const items = useMemo(() => admins.data?.items ?? [], [admins.data?.items]);
  const roleItems = roles.data?.items ?? [];
  const canCreate = hasAdminPermission(profile.data, "admins.create");
  const canUpdate = hasAdminPermission(profile.data, "admins.update");
  const canDelete = hasAdminPermission(profile.data, "admins.delete");
  const canListRoles = hasAdminPermission(profile.data, "roles.list");
  const canCreateRole = hasAdminPermission(profile.data, "roles.create");
  const canUpdateRole = hasAdminPermission(profile.data, "roles.update");
  const canDeleteRole = hasAdminPermission(profile.data, "roles.delete");
  const readOnly = !canCreate && !canUpdate && !canDelete;
  const parsedCreateError = createAdmin.isError
    ? parseApiError(createAdmin.error)
    : null;
  const createFieldErrors: Record<string, string> = {};
  if (parsedCreateError) {
    const map: Record<string, string> = {
      first_name: "admin_first_name",
      last_name: "admin_last_name",
      email: "admin_email",
      confirm_email: "admin_confirm_email",
      role_id: "admin_role",
      role: "admin_role",
    };
    for (const [field, message] of Object.entries(
      parsedCreateError.fieldErrors,
    )) {
      const key = map[field];
      if (key) createFieldErrors[key] = message;
    }
  }
  const hasUnmappedCreateError =
    parsedCreateError !== null &&
    Object.keys(parsedCreateError.fieldErrors).some(
      (field) => !["first_name", "last_name", "email", "confirm_email", "role_id", "role"].includes(field),
    );
  const createFormError =
    parsedCreateError &&
    (Object.keys(parsedCreateError.fieldErrors).length === 0 ||
      hasUnmappedCreateError)
      ? parsedCreateError.message
      : null;
  const createErrors = { ...errors, ...createFieldErrors };

  function clearCreateError(field: string) {
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    if (createAdmin.isError) createAdmin.reset();
  }

  useEffect(() => {
    if (searchParams?.get("create") === "administrator" && canCreate) {
      setDraft(emptyDraft);
      setErrors({});
      setCreateOpen(true);
    }
  }, [canCreate, searchParams]);

  function closeCreate() {
    setCreateOpen(false);
    if (searchParams?.get("create") !== "administrator") return;
    const next = new URLSearchParams(searchParams.toString());
    next.delete("create");
    router.replace(
      `/organization/administrators${next.size ? `?${next}` : ""}`,
      {
        scroll: false,
      },
    );
  }

  function openCreate() {
    setDraft(emptyDraft);
    setErrors({});
    createAdmin.reset();
    setCreateOpen(true);
  }

  function validateCreate() {
    const next: Record<string, string> = {};
    if (!draft.first_name.trim()) {
      next.admin_first_name = "Enter the administrator's first name.";
    }
    if (!draft.last_name.trim()) {
      next.admin_last_name = "Enter the administrator's last name.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      next.admin_email = "Enter a valid work email address.";
    }
    if (
      draft.email.trim().toLowerCase() !==
      draft.confirmEmail.trim().toLowerCase()
    ) {
      next.admin_confirm_email = "The email addresses do not match.";
    }
    if (!draft.role_id) next.admin_role = "Choose an organization role.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function submitCreate(event: React.FormEvent) {
    event.preventDefault();
    if (!validateCreate()) return;
    const { confirmEmail: _confirmEmail, ...payload } = draft;
    createAdmin.mutate(
      {
        ...payload,
        first_name: payload.first_name.trim(),
        last_name: payload.last_name.trim(),
        email: payload.email.trim(),
      },
      {
        onSuccess: (result) => {
          setNotice(
            `${displayName(result.data)} was added as an organization administrator.`,
          );
          closeCreate();
          setDraft(emptyDraft);
          setErrors({});
        },
      },
    );
  }

  function exportSelected(ids: string[]) {
    const selectedItems = items.filter((item) => ids.includes(item.id));
    const rows = [
      ["Name", "Email", "Role"],
      ...selectedItems.map((item) => [
        displayName(item),
        item.user?.email || "",
        roleLabel(item),
      ]),
    ];
    const csv = rows
      .map((row) =>
        row
          .map((value) => `"${String(value).replaceAll('"', '""')}"`)
          .join(","),
      )
      .join("\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "organization-administrators.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function removeSelected(ids: string[]) {
    const removable = items.filter(
      (item) => ids.includes(item.id) && !isProtected(item),
    );
    if (!removable.length) {
      setNotice("Protected owners must be changed by another owner.");
      return;
    }
    const results = await Promise.allSettled(
      removable.map((item) => deleteAdmin.mutateAsync(item.id)),
    );
    const removed = results.filter(
      (result) => result.status === "fulfilled",
    ).length;
    await admins.refetch();
    setNotice(
      `${removed} administrator${removed === 1 ? "" : "s"} removed${
        removable.length > removed
          ? "; protected or failed records remain"
          : "."
      }`,
    );
  }

  const columns = useMemo<Column<Admin>[]>(
    () => [
      {
        key: "name",
        header: "Administrator",
        minWidth: 280,
        sortable: true,
        accessor: (admin) => (
          <div className="flex min-w-0 items-center gap-3">
            <Avatar admin={admin} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {displayName(admin)}
              </p>
              <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-[var(--vms-ink-muted)]">
                <Mail className="h-3 w-3" aria-hidden="true" />
                {admin.user?.email || "No email"}
              </p>
            </div>
          </div>
        ),
      },
      {
        key: "role",
        header: "Role",
        minWidth: 160,
        accessor: (admin) => (
          <Badge variant="neutral">{roleLabel(admin)}</Badge>
        ),
      },
      {
        key: "access",
        header: "Access",
        minWidth: 190,
        accessor: (admin) => (
          <span className="text-sm text-[var(--vms-ink-muted)]">
            {isProtected(admin)
              ? "Protected owner"
              : `${admin.effective_permissions?.length ?? admin.role?.permissions_parsed.length ?? 0} effective grants`}
          </span>
        ),
      },
      {
        key: "actions",
        header: "Actions",
        minWidth: 200,
        mobileHide: true,
        accessor: (admin) => (
          <div className="flex justify-end gap-1">
            {canUpdate && !isProtected(admin) ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setEditingAdmin(admin)}
              >
                Change role
              </Button>
            ) : null}
            {canDelete && !isProtected(admin) ? (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${displayName(admin)}`}
                onClick={() => setDeletingAdmin(admin)}
              >
                <Trash2
                  className="h-4 w-4 text-[var(--vms-danger)]"
                  aria-hidden="true"
                />
              </Button>
            ) : isProtected(admin) ? (
              <MoreHorizontal
                className="h-4 w-4 text-[var(--vms-ink-muted)]"
                aria-label="Protected owner"
              />
            ) : null}
          </div>
        ),
      },
    ],
    [canDelete, canUpdate],
  );

  const bulkActions: BulkAction[] = [
    {
      label: "Export selected",
      icon: Download,
      onClick: exportSelected,
    },
    ...(canDelete
      ? [
          {
            label: "Remove selected",
            icon: Trash2,
            variant: "destructive" as const,
            requiresConfirmation: true,
            confirmationMessage:
              "Remove the selected organization administrators? Protected owners will be skipped.",
            onClick: removeSelected,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <OrganizationAdminHeader
        eyebrow="Organization administration"
        title="Members & Roles"
        description="Manage organization-level members and the roles that delegate administration. Site administration and occupancy relationships remain separate in Places and People."
        actions={
          section === "members" && canCreate ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add administrator
            </Button>
          ) : undefined
        }
      />

      <div
        role="tablist"
        aria-label="Members and roles"
        className="flex gap-1 border-b border-[var(--vms-line)]"
      >
        <button
          ref={membersTabRef}
          id="organization-administrators-tab"
          type="button"
          role="tab"
          aria-selected={section === "members"}
          aria-controls="organization-administrators-panel"
          tabIndex={section === "members" ? 0 : -1}
          onClick={() => selectSection("members")}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight" && canListRoles) {
              event.preventDefault();
              selectSection("roles");
            }
          }}
          className={`px-4 py-3 text-sm font-medium transition-colors ${section === "members" ? "border-b-2 border-[var(--vms-ink)] text-[var(--vms-ink)]" : "text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]"}`}
        >
          Administrators
        </button>
        {canListRoles ? (
          <button
            ref={rolesTabRef}
            id="organization-roles-tab"
            type="button"
            role="tab"
            aria-selected={section === "roles"}
            aria-controls="organization-roles-panel"
            tabIndex={section === "roles" ? 0 : -1}
            onClick={() => selectSection("roles")}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") {
                event.preventDefault();
                selectSection("members");
              }
            }}
            className={`px-4 py-3 text-sm font-medium transition-colors ${section === "roles" ? "border-b-2 border-[var(--vms-ink)] text-[var(--vms-ink)]" : "text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]"}`}
          >
            Roles
          </button>
        ) : null}
      </div>

      {section === "roles" ? (
        <div
          role="tabpanel"
          id="organization-roles-panel"
          aria-labelledby="organization-roles-tab"
        >
          <OrganizationRolesPanel
            canCreate={canCreateRole}
            canUpdate={canUpdateRole}
            canDelete={canDeleteRole}
          />
        </div>
      ) : (
        <div
          role="tabpanel"
          id="organization-administrators-panel"
          aria-labelledby="organization-administrators-tab"
          className="space-y-5"
        >
          {notice ? (
            <div
              role="status"
              className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-success)] bg-[var(--vms-success-subtle)] px-4 py-3 text-sm text-[var(--vms-success)]"
            >
              {notice}
            </div>
          ) : null}

          {readOnly && profile.isSuccess ? (
            <div className="flex gap-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-warning)] bg-[var(--vms-warning-subtle)] p-4 text-sm text-[var(--vms-warning)]">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <p>
                You can review administrators, but your role does not allow
                changes.
              </p>
            </div>
          ) : null}

          <DataTable
            data={items}
            columns={columns}
            tableLabel="Organization administrators"
            searchPlaceholder="Search name or email"
            initialSearch={search}
            initialSort="created_at:desc"
            onSearchChange={(value) => {
              setSearch(value.trim());
              setPage(1);
            }}
            onSortChange={(value) =>
              setSort(value ? value.replace(":", "|") : "created_at|desc")
            }
            serverSide
            total={admins.data?.total ?? 0}
            currentPage={admins.data?.page ?? page}
            onPageChange={setPage}
            pageSize={PAGE_SIZE}
            pageSizeOptions={[PAGE_SIZE]}
            isLoading={profile.isPending || admins.isPending}
            isFetching={admins.isFetching}
            errorMessage={
              profile.isError
                ? parseApiError(profile.error).message
                : admins.isError && !admins.data
                  ? parseApiError(admins.error).message
                  : undefined
            }
            isStale={admins.isError && !!admins.data}
            onRetry={() => {
              if (profile.isError) void profile.refetch();
              if (admins.isError) void admins.refetch();
            }}
            emptyMessage={
              search
                ? "No administrators match this search."
                : canCreate
                  ? "No organization administrators are listed yet. Use Add administrator above to delegate organization-level access."
                  : "No organization administrators are listed yet. Ask an organization administrator with member-creation access to add one."
            }
            selectable
            getRowId={(admin) => admin.id}
            bulkActions={bulkActions}
            mobileSummary={(admin) => (
              <div className="flex items-start gap-3">
                <Avatar admin={admin} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {displayName(admin)}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[var(--vms-ink-muted)]">
                    {admin.user?.email}
                  </p>
                  <div className="mt-3 grid gap-2">
                    <Detail label="Role" value={roleLabel(admin)} />
                    <Detail
                      label="Access"
                      value={
                        isProtected(admin)
                          ? "Protected owner"
                          : `${admin.effective_permissions?.length ?? admin.role?.permissions_parsed.length ?? 0} effective grants`
                      }
                    />
                  </div>
                  {canUpdate || canDelete ? (
                    <div className="mt-3 flex gap-2">
                      {canUpdate && !isProtected(admin) ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setEditingAdmin(admin)}
                        >
                          Change role
                        </Button>
                      ) : null}
                      {canDelete && !isProtected(admin) ? (
                        <Button
                          size="sm"
                          variant="destructive-outlined"
                          onClick={() => setDeletingAdmin(admin)}
                        >
                          Remove
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            )}
          />

          <Modal
            isOpen={createOpen}
            onClose={closeCreate}
            title="Add organization administrator"
            description="This grants tenant administration. It does not grant a Site workspace or occupancy relationship."
            size="lg"
            footer={
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="secondary" onClick={closeCreate}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  form="create-organization-administrator-form"
                  isLoading={createAdmin.isPending}
                  loadingLabel="Adding administrator"
                >
                  Add administrator
                </Button>
              </div>
            }
          >
            <form
              id="create-organization-administrator-form"
              className="space-y-5"
              onSubmit={submitCreate}
              noValidate
            >
              <FormErrorSummary errors={createErrors} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  id="admin_first_name"
                  label="First name"
                  required
                  error={createErrors.admin_first_name}
                >
                  {(control) => (
                    <input
                      {...control}
                      autoComplete="given-name"
                      value={draft.first_name}
                      onChange={(event) => {
                        setDraft((current) => ({
                          ...current,
                          first_name: event.target.value,
                        }));
                        clearCreateError("admin_first_name");
                      }}
                      className={fieldControlClassName}
                    />
                  )}
                </Field>
                <Field
                  id="admin_last_name"
                  label="Last name"
                  required
                  error={createErrors.admin_last_name}
                >
                  {(control) => (
                    <input
                      {...control}
                      autoComplete="family-name"
                      value={draft.last_name}
                      onChange={(event) => {
                        setDraft((current) => ({
                          ...current,
                          last_name: event.target.value,
                        }));
                        clearCreateError("admin_last_name");
                      }}
                      className={fieldControlClassName}
                    />
                  )}
                </Field>
              </div>
              <Field
                id="admin_email"
                label="Work email"
                required
                description="An onboarding email is queued when this identity is new."
                error={createErrors.admin_email}
              >
                {(control) => (
                  <input
                    {...control}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={draft.email}
                    onChange={(event) => {
                      setDraft((current) => ({
                        ...current,
                        email: event.target.value,
                      }));
                      clearCreateError("admin_email");
                    }}
                    className={fieldControlClassName}
                  />
                )}
              </Field>
              <Field
                id="admin_confirm_email"
                label="Confirm email"
                required
                error={createErrors.admin_confirm_email}
              >
                {(control) => (
                  <input
                    {...control}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={draft.confirmEmail}
                    onChange={(event) => {
                      setDraft((current) => ({
                        ...current,
                        confirmEmail: event.target.value,
                      }));
                      clearCreateError("admin_confirm_email");
                    }}
                    className={fieldControlClassName}
                  />
                )}
              </Field>
              <Field
                id="admin_role"
                label="Role"
                required
                error={createErrors.admin_role}
              >
                {(control) => (
                  <select
                    {...control}
                    value={draft.role_id}
                    onChange={(event) => {
                      setDraft((current) => ({
                        ...current,
                        role_id: event.target.value,
                      }));
                      clearCreateError("admin_role");
                    }}
                    className={fieldControlClassName}
                  >
                    <option value="">Select a role</option>
                    {roleItems.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              {roles.isError ? (
                <InlineAlert tone="danger">
                  Roles could not be loaded. Retry before adding an
                  administrator.
                </InlineAlert>
              ) : null}
              {createFormError ? (
                <InlineAlert tone="danger">{createFormError}</InlineAlert>
              ) : null}
            </form>
          </Modal>

          <SlideOver
            isOpen={!!editingAdmin}
            onClose={() => setEditingAdmin(null)}
            title="Change administrator role"
            description={editingAdmin ? displayName(editingAdmin) : undefined}
            size="sm"
          >
            {editingAdmin ? (
              <RoleAssignmentForm
                admin={editingAdmin}
                roles={roleItems}
                busy={updateRole.isPending}
                error={updateRole.error}
                onClearError={() => {
                  if (updateRole.isError) updateRole.reset();
                }}
                onCancel={() => setEditingAdmin(null)}
                onSubmit={(roleId) => {
                  updateRole.mutate(
                    { adminId: editingAdmin.id, roleId },
                    {
                      onSuccess: () => {
                        setNotice(
                          `The role for ${displayName(editingAdmin)} was updated.`,
                        );
                        setEditingAdmin(null);
                      },
                    },
                  );
                }}
              />
            ) : null}
          </SlideOver>

          <Modal
            isOpen={!!deletingAdmin}
            onClose={() => setDeletingAdmin(null)}
            title="Remove organization administrator?"
            description={
              deletingAdmin
                ? `${displayName(deletingAdmin)} will lose organization administration access. Site workspaces and occupancy relationships are not removed automatically.`
                : undefined
            }
            size="sm"
          >
            {deleteAdmin.isError ? (
              <InlineAlert tone="danger" className="mb-4">
                {parseApiError(deleteAdmin.error).message}
              </InlineAlert>
            ) : null}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                onClick={() => setDeletingAdmin(null)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                isLoading={deleteAdmin.isPending}
                loadingLabel="Removing"
                onClick={() => {
                  if (!deletingAdmin) return;
                  deleteAdmin.mutate(deletingAdmin.id, {
                    onSuccess: () => {
                      setNotice(
                        `${displayName(deletingAdmin)} was removed from organization administration.`,
                      );
                      setDeletingAdmin(null);
                    },
                  });
                }}
              >
                Remove administrator
              </Button>
            </div>
          </Modal>
        </div>
      )}
    </div>
  );
}

function Avatar({ admin }: { admin: Admin }) {
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] text-xs font-semibold text-[var(--vms-ink)]">
      {initials(displayName(admin))}
    </span>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[5rem_minmax(0,1fr)] gap-2 text-sm">
      <span className="text-[var(--vms-ink-muted)]">{label}</span>
      <span className="truncate font-medium">{value}</span>
    </div>
  );
}

function RoleAssignmentForm({
  admin,
  roles,
  busy,
  error,
  onClearError,
  onCancel,
  onSubmit,
}: {
  admin: Admin;
  roles: AdminRole[];
  busy: boolean;
  error: unknown;
  onClearError: () => void;
  onCancel: () => void;
  onSubmit: (roleId: string) => void;
}) {
  const [roleId, setRoleId] = useState(
    admin.role_id || admin.roles?.[0]?.id || "",
  );
  const parsedError = error ? parseApiError(error) : null;
  const fieldErrors = parsedError?.fieldErrors ?? {};
  const roleError = fieldErrors.role_id || fieldErrors.role;
  const hasUnmappedError = Object.keys(fieldErrors).some(
    (field) =>
      field !== "role_id" && field !== "role" && field !== "roleId",
  );
  const formError =
    parsedError &&
    (Object.keys(fieldErrors).length === 0 || hasUnmappedError)
      ? parsedError.message
      : null;
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (roleId) onSubmit(roleId);
      }}
    >
      <Field
        id="edit_admin_role"
        label="Organization role"
        required
        error={roleError}
      >
        {(control) => (
          <select
            {...control}
            value={roleId}
            onChange={(event) => {
              setRoleId(event.target.value);
              onClearError();
            }}
            className={fieldControlClassName}
          >
            <option value="">Select a role</option>
            {roles
              .filter((role) => role.code !== "super_admin")
              .map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
          </select>
        )}
      </Field>
      {formError ? <InlineAlert tone="danger">{formError}</InlineAlert> : null}
      <div className="flex flex-col-reverse gap-2 border-t border-[var(--vms-line)] pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={!roleId}
          isLoading={busy}
          loadingLabel="Updating"
        >
          Update role
        </Button>
      </div>
    </form>
  );
}
