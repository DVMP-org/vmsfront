"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Download, MapPin, Plus } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  DataTable,
  type BulkAction,
  type Column,
} from "@/components/ui/DataTable";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { useAdminProfile } from "@/hooks/use-admin-profile";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { hasAdminPermission } from "@/lib/permissions";
import { queryKeys } from "@/lib/query-keys";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import { useAppStore } from "@/store/app-store";
import { useAuthStore } from "@/store/auth-store";
import { type Place } from "@/features/places/api";
import { type Site, sitesApi } from "@/features/sites/api";
import PageLoader from "@/components/ui/PageLoader";
import { AddPlaceModal } from "./AddPlaceModal";
import { Places, SiteDetails, SiteForm } from "./SiteSections";
import type { PlaceRoute } from "./siteTypes";

export type { PlaceRoute };

type DirectoryValues = {
  search: string;
  status: "active" | "archived" | "all";
};

export default function PlacesPage({
  route = {},
  basePath = "/organization/sites",
}: {
  route?: PlaceRoute;
  basePath?: string;
}) {
  const organization = useAppStore((state) => state.organization);
  const user = useAuthStore((state) => state.user);
  const context = `${organization?.id}:${user?.id}`;
  return (
    <SitesWorkspace
      key={context}
      context={context}
      organizationName={organization?.name || "Organization"}
      route={route}
      basePath={basePath}
    />
  );
}

function SitesWorkspace({
  context,
  organizationName,
  route,
  basePath,
}: {
  context: string;
  organizationName: string;
  route: PlaceRoute;
  basePath: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const profile = useAdminProfile();
  const queryConfig = useMemo(
    () => ({
      search: { defaultValue: "" },
      status: { defaultValue: "active" },
      page: { defaultValue: 1 },
    }),
    [],
  );
  const { initializeFromUrl, syncToUrl } = useUrlQuerySync({
    config: queryConfig,
    skipInitialSync: true,
  });
  const initialSearch = String(
    initializeFromUrl("search") || searchParams?.get("search") || "",
  );
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [status, setStatus] = useState<DirectoryValues["status"]>(
    () => initializeFromUrl("status") || "active",
  );
  const [page, setPage] = useState(() => initializeFromUrl("page"));
  const [addPlaceOpen, setAddPlaceOpen] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    syncToUrl({ search, status, page });
  }, [page, search, status, syncToUrl]);
  const setSelectedSite = useAppStore((state) => state.setSelectedSite);
  const selectedId = route.id;
  const creating = route.action === "new";
  const allowed = (action: string) =>
    profile.isSuccess &&
    !profile.isError &&
    hasAdminPermission(profile.data, `places.${action}`);
  const list = useQuery({
    queryKey: ["sites", context, page, search, status],
    queryFn: () =>
      sitesApi.list({
        page,
        page_size: 10,
        ...(search ? { search } : {}),
        ...(status !== "all" ? { is_active: status === "active" } : {}),
      }),
    enabled: allowed("list"),
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === context &&
      previousQuery.queryKey[3] === search &&
      previousQuery.queryKey[4] === status
        ? previousData
        : undefined,
  });
  const detail = useQuery({
    queryKey: ["sites", context, "detail", selectedId],
    queryFn: () => sitesApi.get(selectedId!),
    enabled: !!selectedId && allowed("show"),
  });
  useEffect(() => {
    if (detail.data) {
      setSelectedSite({ id: detail.data.id, name: detail.data.name });
    }
  }, [detail.data, setSelectedSite]);
  const parent = useQuery({
    queryKey: ["sites", context, "detail", route.parentId],
    queryFn: () => sitesApi.get(route.parentId!),
    enabled: !!route.parentId && creating,
  });
  const siteNames = new Map(
    (list.data?.items ?? []).map((site) => [site.id, site.name]),
  );
  const columns: Column<Site>[] = [
    {
      key: "site",
      header: "Site",
      minWidth: 225,
      accessor: (site) => (
        <span className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)]">
            <Building2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <span>
            <strong className="block">{site.name}</strong>
            <span className="block text-xs text-[var(--vms-ink-muted)]">
              {humanize(site.use_case)}
            </span>
          </span>
        </span>
      ),
      sortable: true,
    },
    {
      key: "address",
      header: "Location",
      minWidth: 220,
      accessor: (site) => (
        <span className="flex items-center gap-2 text-sm text-[var(--vms-ink-muted)]">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          {site.address || "No address recorded"}
        </span>
      ),
    },
    {
      key: "hierarchy",
      header: "Hierarchy",
      minWidth: 155,
      accessor: (site) =>
        site.parent_site_id
          ? siteNames.get(site.parent_site_id) || "Child Site"
          : "Root Site",
    },
    {
      key: "status",
      header: "Status",
      minWidth: 110,
      accessor: (site) => (
        <Badge variant={site.is_active ? "success" : "neutral"}>
          {site.is_active ? "Active" : "Archived"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Action",
      mobileHide: true,
      minWidth: 200,
      accessor: (site) => (
        <div className="flex justify-end gap-1">
          <Button asChild size="sm" variant="ghost" disabled={!allowed("show")}>
            <Link href={`${basePath}/${site.id}`}>Details</Link>
          </Button>
          <Button
            asChild
            size="sm"
            variant="ghost"
            disabled={!allowed("update")}
          >
            <Link href={`${basePath}/${site.id}/edit`}>Edit</Link>
          </Button>
          <Button
            asChild
            size="sm"
            variant="outline"
            disabled={!allowed("create")}
          >
            <Link href={`${basePath}/new?parent=${site.id}`}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Child
            </Link>
          </Button>
        </div>
      ),
    },
  ];
  const bulkActions: BulkAction[] = [
    {
      label: "Export selected",
      icon: Download,
      onClick: (ids) => {
        const rows = (list.data?.items ?? []).filter((site) =>
          ids.includes(site.id),
        );
        const csv = [
          ["Site", "Use case", "Address", "Status"],
          ...rows.map((site) => [
            site.name,
            site.use_case,
            site.address,
            site.is_active ? "Active" : "Archived",
          ]),
        ]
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
        anchor.download = "sites.csv";
        anchor.click();
        URL.revokeObjectURL(url);
      },
    },
  ];
  if (profile.isPending)
    return (
      <main className="mx-auto w-full max-w-[1440px] pb-10 pt-3 text-[var(--vms-ink)]">
        <PageLoader message="Loading Site permissions…" />
      </main>
    );
  if (profile.isError) {
    return (
      <InlineAlert
        tone="danger"
        title="Permissions could not be loaded"
        action={
          <Button size="sm" variant="outline" onClick={() => profile.refetch()}>
            Retry
          </Button>
        }
      >
        {parseApiError(profile.error).message}
      </InlineAlert>
    );
  }
  if (!allowed("list")) {
    return (
      <InlineAlert tone="warning" title="Site directory unavailable">
        Your current role cannot view organization Sites.
      </InlineAlert>
    );
  }
  return (
    <main className="place-workspace">
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-2">
            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
            {organizationName} / Organization
          </span>
        }
        title="Sites"
        description="Sites are organization-owned management boundaries. Each Site owns its child Sites and the buildings, units, rooms and spaces beneath them."
        primaryAction={
          allowed("create") ? (
            <Button onClick={() => router.push(`${basePath}/new`)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Site
            </Button>
          ) : undefined
        }
      />
      {notice ? (
        <InlineAlert tone="success" title="Places updated">
          {notice}
        </InlineAlert>
      ) : null}
      {!selectedId && !creating ? (
        <>
          <section className="flex flex-col gap-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:flex-row sm:items-end sm:justify-between">
            <form
              className="flex min-h-11 w-full max-w-xl items-center gap-2 rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3"
              onSubmit={(event) => {
                event.preventDefault();
                setSearch(searchInput.trim());
                setPage(1);
              }}
            >
              <input
                type="search"
                className="min-h-9 flex-1 bg-transparent text-base outline-none sm:text-sm"
                placeholder="Search Sites, addresses or context…"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                maxLength={100}
              />
              <button type="submit" className="text-sm font-semibold">
                Search
              </button>
            </form>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <span className="text-xs font-semibold text-[var(--vms-ink-muted)]">
                Status
              </span>
              <select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value as DirectoryValues["status"]);
                  setPage(1);
                }}
                className="min-h-11 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3"
              >
                <option value="active">Active</option>
                <option value="archived">Archived</option>
                <option value="all">All</option>
              </select>
            </label>
          </section>
          {list.isError && !list.data ? (
            <InlineAlert
              tone="danger"
              title="Sites could not be loaded"
              action={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => list.refetch()}
                >
                  Retry
                </Button>
              }
            >
              {parseApiError(list.error).message}
            </InlineAlert>
          ) : list.isError && list.data ? (
            <InlineAlert tone="warning" title="Showing last available Sites">
              The latest refresh failed.{" "}
              <button
                className="font-semibold underline"
                onClick={() => list.refetch()}
              >
                Retry
              </button>
            </InlineAlert>
          ) : null}
          <DataTable
            data={list.data?.items ?? []}
            columns={columns}
            searchable={false}
            tableLabel="Organization Sites"
            serverSide
            total={list.data?.total ?? 0}
            currentPage={list.data?.page ?? page}
            onPageChange={setPage}
            pageSize={10}
            pageSizeOptions={[10]}
            isLoading={list.isPending}
            selectable
            getRowId={(site) => site.id}
            bulkActions={bulkActions}
            emptyMessage="No Sites match these filters"
            mobileSummary={(site) => (
              <span>
                <strong className="block">{site.name}</strong>
                <span className="block text-xs text-[var(--vms-ink-muted)]">
                  {site.address || "No address"} ·{" "}
                  {site.is_active ? "Active" : "Archived"}
                </span>
              </span>
            )}
          />
        </>
      ) : creating && allowed("create") ? (
        parent.isPending && route.parentId ? (
          <p role="status">Loading parent Site…</p>
        ) : (
          <SiteForm
            context={context}
            parent={parent.data}
            onCancel={() => router.push(basePath)}
            onSaved={async (site) => {
              await queryClient.invalidateQueries({
                queryKey: ["sites", context],
              });
              router.push(`${basePath}/${site.id}`);
            }}
          />
        )
      ) : selectedId ? (
        detail.isPending ? (
          <p role="status">Loading Site…</p>
        ) : detail.isError ? (
          <InlineAlert tone="danger" title="Site could not be loaded">
            {parseApiError(detail.error).message}
          </InlineAlert>
        ) : detail.data ? (
          <SiteDetails
            site={detail.data}
            context={context}
            routeAction={route.action}
            allowed={allowed}
            basePath={basePath}
            onAddPlace={() => setAddPlaceOpen(true)}
            onSaved={async (message) => {
              setNotice(message);
              await Promise.all([detail.refetch(), list.refetch()]);
            }}
          />
        ) : null
      ) : null}
      {detail.data ? (
        <AddPlaceModal
          open={addPlaceOpen}
          site={detail.data}
          context={context}
          onClose={() => setAddPlaceOpen(false)}
          onSaved={async () => {
            setAddPlaceOpen(false);
            setNotice("Place added to the Site.");
            await Promise.all([
              detail.refetch(),
              queryClient.invalidateQueries({ queryKey: queryKeys.places.all }),
            ]);
          }}
        />
      ) : null}
    </main>
  );
}
