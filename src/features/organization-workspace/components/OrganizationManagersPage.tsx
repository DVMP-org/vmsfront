"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { OrganizationAdminHeader } from "@/features/organization-admin/OrganizationAdminHeader";
import { useAdminProfile } from "@/hooks/use-admin-profile";
import { useCurrentOrganization } from "@/hooks/use-organization";
import { parseApiError } from "@/lib/error-utils";
import { hasAdminPermission } from "@/lib/permissions";

import type { OrganizationManager } from "../api";
import {
  useOrganizationManagers,
  useOrganizationSiteRoles,
  useOrganizationSites,
  useRemoveOrganizationManager,
} from "../queries";
import { AddOrganizationManagerDrawer } from "./AddOrganizationManagerDrawer";
import { OrganizationManagerRolesDrawer } from "./OrganizationManagerRolesDrawer";
import { SurfaceCard } from "./organization-ui";

export function OrganizationManagersPage() {
  const router = useRouter();
  const current = useCurrentOrganization();
  const slug = current.organization?.slug ?? null;
  const profile = useAdminProfile();
  const can = (permission: string) =>
    profile.isSuccess &&
    !profile.isError &&
    hasAdminPermission(profile.data, permission);
  const searchParams = useSearchParams();
  const siteFilter = searchParams?.get("site") || null;
  const sites = useOrganizationSites(slug);
  const managers = useOrganizationManagers(slug, siteFilter);
  const roles = useOrganizationSiteRoles(slug);
  const remove = useRemoveOrganizationManager(slug);
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<OrganizationManager | null>(null);
  const [removing, setRemoving] = useState<OrganizationManager | null>(null);
  const canCreateManager = can("admins.create");

  useEffect(() => {
    if (searchParams?.get("create") === "manager" && canCreateManager) {
      setAddOpen(true);
    }
  }, [canCreateManager, searchParams]);

  function closeAddDrawer() {
    setAddOpen(false);
    if (searchParams?.get("create") !== "manager") return;
    const next = new URLSearchParams(searchParams.toString());
    next.delete("create");
    router.replace(`/organization/managers${next.size ? `?${next}` : ""}`, {
      scroll: false,
    });
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (managers.data?.managers ?? []).filter((manager) =>
      [
        manager.user.name,
        manager.user.email,
        manager.site.name,
        ...manager.roles.map((role) => role.name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [managers.data?.managers, search]);

  const managerCountsBySite = useMemo(() => {
    const counts = new Map<string, number>();
    for (const manager of managers.data?.managers ?? []) {
      counts.set(manager.site.id, (counts.get(manager.site.id) ?? 0) + 1);
    }
    return counts;
  }, [managers.data?.managers]);

  const filteredSite = siteFilter
    ? (sites.data?.find((site) => site.id === siteFilter) ?? null)
    : null;

  const columns: Column<OrganizationManager>[] = [
    {
      key: "site",
      header: "Site",
      minWidth: 190,
      accessor: (manager) => (
        <span>
          <strong className="block">{manager.site.name}</strong>
          <span className="block text-xs text-[var(--vms-ink-muted)]">
            {manager.site.address || manager.site.slug}
          </span>
        </span>
      ),
      sortable: true,
    },
    {
      key: "manager",
      header: "Manager",
      minWidth: 210,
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
      minWidth: 180,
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
      key: "authority",
      header: "Authority",
      minWidth: 155,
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
      minWidth: 170,
      accessor: (manager) => (
        <span className="flex gap-2">
          {can("roles.update") ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditing(manager)}
            >
              Roles
            </Button>
          ) : null}
          {can("admins.update") ? (
            (managerCountsBySite.get(manager.site.id) ?? 0) <= 1 ? (
              <Badge
                variant="neutral"
                title="A Site must retain one direct manager"
                aria-label="Only manager assigned to this Site"
              >
                Only manager
              </Badge>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setRemoving(manager)}
              >
                Remove
              </Button>
            )
          ) : null}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <OrganizationAdminHeader
        eyebrow="People"
        title="Site managers"
        description="Managers hold Site management authority. They administer a Site and its child hierarchy, separately from Place parties."
        actions={
          can("admins.create") ? (
            <Button onClick={() => setAddOpen(true)} disabled={!slug}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add manager
            </Button>
          ) : null
        }
      />

      {siteFilter ? (
        <InlineAlert
          tone="info"
          title={`Showing managers for ${filteredSite?.name || "the selected Site"}`}
          action={
            <Button size="sm" variant="outline" asChild>
              <Link href="/organization/managers">Show all Sites</Link>
            </Button>
          }
        >
          Clear the Site filter to see managers across the organization.
        </InlineAlert>
      ) : null}

      {managers.isError && !managers.data ? (
        <InlineAlert
          tone="danger"
          title="Site managers could not be loaded"
          action={
            <Button
              size="sm"
              variant="outline"
              className="min-h-11"
              isLoading={managers.isFetching}
              onClick={() => void managers.refetch()}
            >
              Retry
            </Button>
          }
        >
          {parseApiError(managers.error).message}
        </InlineAlert>
      ) : (
        <>
          {managers.isError ? (
            <InlineAlert
              tone="warning"
              title="Site managers could not be refreshed"
              action={
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  isLoading={managers.isFetching}
                  onClick={() => void managers.refetch()}
                >
                  Retry
                </Button>
              }
            >
              {parseApiError(managers.error).message} Showing the last available
              assignments.
            </InlineAlert>
          ) : null}
          <SurfaceCard>
            <DataTable
              data={filtered}
              columns={columns}
              tableLabel="Organization Site managers"
              searchable
              initialSearch={search}
              onSearchChange={setSearch}
              isLoading={managers.isPending}
              emptyMessage={
                search
                  ? "No Site managers match this search"
                  : siteFilter
                    ? "No managers are assigned to this Site yet"
                    : "No Site managers assigned yet"
              }
              emptyAction={
                !search ? (
                  <p className="max-w-md text-center text-sm text-[var(--vms-ink-muted)]">
                    Assign a manager so a Site has local management authority.
                    Child Sites can inherit authority from an ancestor Site.
                  </p>
                ) : undefined
              }
              getRowId={(manager) => manager.assignment_id}
              mobileSummary={(manager) => (
                <div className="space-y-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--vms-ink)]">
                      {manager.user.name}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[var(--vms-ink-muted)]">
                      {manager.user.email || "No email"}
                    </p>
                    <p className="mt-2 truncate text-xs text-[var(--vms-ink-muted)]">
                      {manager.site.name} ·{" "}
                      {manager.site.address || manager.site.slug}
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
                  {can("roles.update") || can("admins.update") ? (
                    <div className="flex flex-wrap gap-2 border-t border-[var(--vms-line)] pt-2">
                      {can("roles.update") ? (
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
                      {can("admins.update") ? (
                        (managerCountsBySite.get(manager.site.id) ?? 0) <= 1 ? (
                          <Badge
                            variant="neutral"
                            title="A Site must retain one direct manager"
                            aria-label="Only manager assigned to this Site"
                          >
                            Only manager
                          </Badge>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="min-h-11"
                            onClick={() => setRemoving(manager)}
                          >
                            Remove
                          </Button>
                        )
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )}
            />
          </SurfaceCard>
        </>
      )}

      <AddOrganizationManagerDrawer
        isOpen={addOpen}
        onClose={closeAddDrawer}
        slug={slug}
        sites={sites.data ?? []}
        defaultSiteId={siteFilter}
      />

      <OrganizationManagerRolesDrawer
        manager={editing}
        roles={roles.data ?? []}
        rolesLoading={roles.isPending}
        rolesError={roles.isError ? parseApiError(roles.error).message : null}
        rolesStale={roles.isError && !!roles.data}
        rolesRetrying={roles.isFetching}
        onRetryRoles={() => void roles.refetch()}
        slug={slug}
        onClose={() => setEditing(null)}
      />

      <Modal
        isOpen={Boolean(removing)}
        onClose={() => (remove.isPending ? undefined : setRemoving(null))}
        title="Remove Site manager"
      >
        <div className="space-y-4 p-1">
          <p className="text-sm leading-6 text-[var(--vms-ink-muted)]">
            Remove {removing?.user.name} from {removing?.site.name}? They will
            lose Site management authority immediately. A Site must retain at
            least one manager.
          </p>
          {remove.isError ? (
            <InlineAlert tone="danger" title="Manager could not be removed">
              {parseApiError(remove.error).message}
            </InlineAlert>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              disabled={remove.isPending}
              onClick={() => setRemoving(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="min-h-11"
              isLoading={remove.isPending}
              onClick={() => {
                if (!removing) return;
                remove.mutate(removing.assignment_id, {
                  onSuccess: () => setRemoving(null),
                });
              }}
            >
              Remove manager
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
