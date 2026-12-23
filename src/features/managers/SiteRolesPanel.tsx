"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";

import { useDeleteSiteRole, useSiteRoles } from "./role-queries";
import { SiteRoleEditor } from "./SiteRoleEditor";
import type { SiteRole } from "./api";

const PAGE_SIZE = 10;

export function SiteRolesPanel({
  siteId,
  canList,
  canCreate,
  canUpdate,
  canDelete,
  canEditPermissions,
  canManageAdmins,
  audience = "admin",
}: {
  siteId: string;
  canList: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canEditPermissions: boolean;
  canManageAdmins: boolean;
  audience?: "admin" | "employee";
}) {
  const isEmployee = audience === "employee";
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<SiteRole | null | "new">(null);
  const [deleting, setDeleting] = useState<SiteRole | null>(null);
  const [notice, setNotice] = useState("");
  const roles = useSiteRoles(
    siteId,
    { page, pageSize: PAGE_SIZE, search: search || undefined, audience },
    canList,
  );
  const remove = useDeleteSiteRole(siteId);

  function rolePermissionsLabel(role: SiteRole): string {
    if (role.permissions_parsed.includes("*")) return "Full Site access";
    const count = role.permissions_parsed.length;
    return `${count} permission${count === 1 ? "" : "s"}`;
  }

  const columns: Column<SiteRole>[] = [
    {
      key: "name",
      header: "Role",
      minWidth: 230,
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
      minWidth: 150,
      accessor: (role) => <Badge variant="neutral">{role.code}</Badge>,
    },
    ...(isEmployee
      ? [
          {
            key: "domain",
            header: "Domain",
            minWidth: 110,
            accessor: (role: SiteRole) => (
              <span className="text-sm text-[var(--vms-ink-muted)]">
                {role.domain ? humanize(role.domain) : "—"}
              </span>
            ),
          },
        ]
      : []),
    {
      key: "permissions",
      header: "Permissions",
      minWidth: 165,
      accessor: (role) => (
        <span className="text-sm text-[var(--vms-ink-muted)]">
          {rolePermissionsLabel(role)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      minWidth: 160,
      mobileHide: true,
      accessor: (role) => (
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
              onClick={() => {
                remove.reset();
                setDeleting(role);
              }}
            >
              <Trash2 className="h-4 w-4 text-[var(--vms-danger)]" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  function openEditor(role: SiteRole | null) {
    setEditing(role ?? "new");
  }

  function savedRole(name: string, isNew: boolean) {
    setNotice(
      `${name} ${isEmployee ? "employee role" : "Site role"} ${
        isNew ? "created" : "updated"
      }.`,
    );
    setEditing(null);
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[var(--vms-ink)]">
            {isEmployee ? "Employee roles" : "Site roles"}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[var(--vms-ink-muted)]">
            {isEmployee
              ? "Define what Site employees can do. Employee roles use explicit permissions and are separate from Site administrator roles."
              : "Define access for Site administrators. These roles do not change Organization administrator or Place party permissions."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canManageAdmins ? (
            <Button asChild variant="outline">
              <Link href={isEmployee ? "/admin/employees" : "/admin/managers"}>
                {isEmployee
                  ? "Manage Site employees"
                  : "Manage Site administrators"}
              </Link>
            </Button>
          ) : null}
          {canCreate ? (
            <Button onClick={() => openEditor(null)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {isEmployee ? "Create employee role" : "Create role"}
            </Button>
          ) : null}
        </div>
      </div>

      {notice ? (
        <p
          role="status"
          className="rounded-[var(--vms-radius-control)] bg-[var(--vms-success-subtle)] px-4 py-3 text-sm text-[var(--vms-success)]"
        >
          {notice}
        </p>
      ) : null}

      {canList ? (
        <DataTable
          data={roles.data?.items ?? []}
          columns={columns}
          tableLabel={isEmployee ? "Employee roles" : "Site roles"}
          searchPlaceholder={
            isEmployee ? "Search employee roles" : "Search Site roles"
          }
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
              ? isEmployee
                ? "No employee roles match."
                : "No Site roles match."
              : isEmployee
                ? "No employee roles yet. Each Site starts with default roles that you can edit here."
                : "No custom Site roles yet. New Site administrators use the default Site administrator role until a custom role is assigned."
          }
          getRowId={(role) => role.id}
          mobileSummary={(role) => (
            <div className="space-y-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{role.name}</p>
                <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                  {role.code}
                </p>
              </div>
              <p className="text-xs text-[var(--vms-ink-muted)]">
                {rolePermissionsLabel(role)}
              </p>
              {canUpdate || canDelete ? (
                <div className="flex flex-wrap gap-2 border-t border-[var(--vms-line)] pt-2">
                  {canUpdate ? (
                    <Button
                      size="sm"
                      variant="outline"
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
                      onClick={() => {
                        remove.reset();
                        setDeleting(role);
                      }}
                    >
                      Delete role
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
        />
      ) : (
        <EmptyState
          title="Role list access required"
          description="You can change roles but do not have permission to view the role list."
        />
      )}

      <SiteRoleEditor
        key={editing === "new" ? `new-${audience}` : editing?.id ?? "closed"}
        siteId={siteId}
        role={editing}
        audience={audience}
        canEditPermissions={canEditPermissions}
        onClose={() => setEditing(null)}
        onSaved={savedRole}
      />

      <Modal
        isOpen={Boolean(deleting)}
        onClose={() => (remove.isPending ? undefined : setDeleting(null))}
        title={isEmployee ? "Delete employee role?" : "Delete Site role?"}
        description={
          deleting
            ? `Delete ${deleting.name}? Roles that are still assigned cannot be deleted.`
            : undefined
        }
        size="sm"
      >
        {remove.isError ? (
          <InlineAlert tone="danger" title="Role could not be deleted">
            {parseApiError(remove.error).message}
          </InlineAlert>
        ) : null}
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="outline"
            className="min-h-11"
            disabled={remove.isPending}
            onClick={() => setDeleting(null)}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            className="min-h-11"
            isLoading={remove.isPending}
            onClick={() => {
              if (!deleting) return;
              remove.mutate(deleting.id, {
                onSuccess: () => {
                  setNotice(
                    `${deleting.name} ${
                      isEmployee ? "employee role" : "Site role"
                    } deleted.`,
                  );
                  setDeleting(null);
                },
              });
            }}
          >
            Delete role
          </Button>
        </div>
      </Modal>
    </section>
  );
}
