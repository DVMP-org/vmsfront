"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CircleDashed,
  Hourglass,
  Plus,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import {
  DataTable,
  type Column,
  type FilterConfig,
  type FilterDefinition,
} from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { domainExperience, type DomainUseCase } from "@/config/domains";
import { useSiteAccess } from "@/features/context/use-site-access";
import { useAppStore } from "@/store/app-store";
import { formatDateTime as formatTimestamp } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import { MaintenanceEvidence } from "./MaintenanceEvidence";
import { type MaintenanceRequest } from "./api";
import {
  useCreateMaintenanceRequest,
  useMaintenanceDetail,
  useMaintenanceRequests,
  useMaintenanceSummary,
  useMaintenanceTree,
  useUpdateMaintenanceRequest,
} from "./queries";
import {
  filterValue,
  findProperty,
  flatten,
  priorityTone,
  sameFilters,
  statusTone,
  ticketReference,
} from "./maintenancePresentation";
import { MaintenanceForm } from "./MaintenanceForm";
import { MaintenanceDetailDialog } from "./MaintenanceDetailDialog";

export function MaintenanceWorkspace({ domain }: { domain: DomainUseCase }) {
  const experience = domainExperience(domain)!;
  const access = useSiteAccess();
  const canCreate =
    access.isAdministrator || access.allowed("maintenance.create");
  const canEdit =
    access.isAdministrator ||
    access.allowed([
      "maintenance.update",
      "maintenance.manage",
      "places.update",
    ]);
  const selectedSite = useAppStore((state) => state.selectedSite);
  const [filters, setFilters] = useState<FilterConfig[]>([]);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [activeRequest, setActiveRequest] = useState<MaintenanceRequest | null>(
    null,
  );
  const [linkedIssueId, setLinkedIssueId] = useState("");
  useEffect(() => {
    if (typeof window === "undefined") return;
    setLinkedIssueId(
      new URLSearchParams(window.location.search).get("issue") ?? "",
    );
  }, []);
  const tree = useMaintenanceTree(selectedSite?.id);
  const spaces = useMemo(() => {
    const roots = tree.data ?? [];
    const selectedRoot = findProperty(roots, selectedSite?.id);
    return selectedRoot
      ? flatten(selectedRoot)
      : roots.flatMap((root) => flatten(root));
  }, [tree.data, selectedSite?.id]);
  const requestParams = useMemo(
    () => ({
      page,
      page_size: 20,
      search: search || undefined,
      domain,
      status: filterValue(filters, "status"),
      priority: filterValue(filters, "priority"),
      category: filterValue(filters, "category"),
      place_id: filterValue(filters, "place"),
    }),
    [domain, filters, page, search],
  );
  const query = useMaintenanceRequests(selectedSite?.id, requestParams);
  const summary = useMaintenanceSummary(selectedSite?.id, domain);
  const linkedIssue = useMaintenanceDetail(
    selectedSite?.id ?? "",
    linkedIssueId || undefined,
  );
  useEffect(() => {
    const request = linkedIssue.data;
    if (
      !request ||
      request.site_id !== selectedSite?.id ||
      request.domain !== domain
    ) {
      return;
    }
    setActiveRequest(request);
  }, [linkedIssue.data, selectedSite?.id, domain]);
  const create = useCreateMaintenanceRequest(
    experience.terminology.maintenance,
  );
  const update = useUpdateMaintenanceRequest();

  const columns = useMemo<Column<MaintenanceRequest>[]>(
    () => [
      {
        key: "ticket",
        header: "Ticket",
        sortable: true,
        minWidth: 105,
        accessor: (item) => (
          <span className="whitespace-nowrap font-mono text-xs font-semibold">
            {ticketReference(item)}
          </span>
        ),
      },
      {
        key: "title",
        header: "Issue / unit",
        sortable: true,
        minWidth: 230,
        accessor: (item) => (
          <div className="min-w-48">
            <strong className="block text-sm">{item.title}</strong>
            <span className="mt-0.5 block text-xs text-[var(--vms-ink-muted)]">
              {item.place.name} · {humanize(item.category)}
            </span>
          </div>
        ),
      },
      {
        key: "evidence",
        header: "Evidence",
        minWidth: 95,
        accessor: (item) => <MaintenanceEvidence request={item} />,
      },
      {
        key: "reported_by",
        header: "Requested by",
        minWidth: 170,
        accessor: (item) => <Requester request={item} />,
        responsiveHide: "lg",
      },
      {
        key: "priority",
        header: "Priority",
        minWidth: 110,
        accessor: (item) => (
          <Badge variant={priorityTone[item.priority]}>
            {humanize(item.priority)}
          </Badge>
        ),
      },
      {
        key: "assigned_to_employee",
        header: "Assigned to",
        minWidth: 150,
        accessor: (item) => (
          <span className="whitespace-nowrap text-sm">
            {item.assigned_to_employee?.display_name || "Unassigned"}
          </span>
        ),
        responsiveHide: "md",
      },
      {
        key: "status",
        header: "Status",
        minWidth: 135,
        accessor: (item) => (
          <Badge variant={statusTone[item.status]}>
            {humanize(item.status)}
          </Badge>
        ),
      },
      {
        key: "updated_at",
        header: "Updated",
        sortable: true,
        minWidth: 155,
        accessor: (item) => (
          <span className="whitespace-nowrap text-xs text-[var(--vms-ink-muted)]">
            {formatTimestamp(item.updated_at, access.siteTimezone)}
          </span>
        ),
        responsiveHide: "lg",
      },
      {
        key: "actions",
        header: "Actions",
        mobileHide: true,
        minWidth: 100,
        accessor: (item) => (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setActiveRequest(item)}
          >
            Review
          </Button>
        ),
      },
    ],
    [access.siteTimezone],
  );

  const availableFilters = useMemo<FilterDefinition[]>(
    () => [
      {
        field: "status",
        label: "Status",
        type: "select",
        options: experience.maintenance.workflow.map((status) => ({
          value: status,
          label: humanize(status),
        })),
      },
      {
        field: "priority",
        label: "Priority",
        type: "select",
        options: ["low", "normal", "high", "urgent"].map((value) => ({
          value,
          label: humanize(value),
        })),
      },
      {
        field: "category",
        label: "Category",
        type: "select",
        options: experience.maintenance.categories.map((value) => ({
          value,
          label: humanize(value),
        })),
      },
      {
        field: "place",
        label: "Space",
        type: "select",
        isSearchable: true,
        options: spaces.map((space) => ({
          value: space.id,
          label: space.name,
        })),
      },
    ],
    [
      experience.maintenance.categories,
      experience.maintenance.workflow,
      spaces,
    ],
  );

  if (!selectedSite) {
    return (
      <main className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] p-6">
        Select a Site to manage maintenance.
      </main>
    );
  }

  return (
    <main className="space-y-5 pb-10 text-[var(--vms-ink)]">
      <PageHeader
        eyebrow={`${experience.label} operations`}
        title={
          domain === "residential"
            ? "Maintenance requests"
            : experience.terminology.maintenance
        }
        description={
          domain === "residential"
            ? "Track resident issues and assigned work."
            : "Track issues, assignments, approvals and completed work."
        }
        primaryAction={
          canCreate ? (
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="h-4 w-4" />
              New request
            </Button>
          ) : undefined
        }
      />
      <MetricStrip
        label="Maintenance summary"
        metrics={[
          {
            icon: Wrench,
            label: "Open",
            value: summary.data?.open ?? "—",
            detail: "New requests",
            hint: "Requests with Open workflow status.",
          },
          {
            icon: CircleDashed,
            label: "In progress",
            value: summary.data?.inProgress ?? "—",
            detail: "Work underway",
          },
          {
            icon: Hourglass,
            label: "Awaiting approval",
            value: summary.data?.awaitingApproval ?? "—",
            detail: "Manager decision needed",
            attention: Boolean(summary.data?.awaitingApproval),
          },
          {
            icon: TriangleAlert,
            label: "Urgent",
            value: summary.data?.urgent ?? "—",
            detail: "All workflow states",
            hint: "Urgent priority count includes resolved and closed requests.",
            attention: Boolean(summary.data?.urgent),
          },
        ].map((metric) => ({
          ...metric,
          state:
            summary.isError && !summary.data
              ? ("error" as const)
              : summary.isPending && !summary.data
                ? ("loading" as const)
                : ("ready" as const),
          detail:
            summary.isError && summary.data
              ? "Last loaded; refresh failed"
              : metric.detail,
        }))}
      />
      {summary.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 text-sm text-[var(--vms-warning)]"
        >
          Maintenance totals could not be refreshed.
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void summary.refetch()}
          >
            Retry totals
          </Button>
        </div>
      ) : null}
      <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-2 py-2">
        <DataTable
          data={query.data?.items ?? []}
          columns={columns}
          tableLabel={`${experience.label} maintenance requests`}
          searchPlaceholder="Search request, space, category or status"
          initialSearch={search}
          onSearchChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          serverSide
          total={query.data?.total ?? 0}
          currentPage={query.data?.page ?? page}
          onPageChange={setPage}
          pageSize={20}
          availableFilters={availableFilters}
          initialFilters={filters}
          onFiltersChange={(next) => {
            setFilters((current) =>
              sameFilters(current, next) ? current : next,
            );
            setPage((current) => (current === 1 ? current : 1));
          }}
          isLoading={query.isPending}
          isFetching={query.isFetching}
          errorMessage={
            query.isError && !query.data
              ? parseApiError(query.error).message
              : undefined
          }
          isStale={query.isError && Boolean(query.data)}
          onRetry={() => query.refetch()}
          emptyMessage={`No maintenance requests have been reported for this ${experience.label} Site yet. Requests appear here when work is reported against a Place.`}
          emptyAction={
            canCreate ? (
              <Button size="sm" onClick={() => setFormOpen(true)}>
                Report maintenance
              </Button>
            ) : undefined
          }
          mobileSummary={(item) => (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <strong className="block">{item.title}</strong>
                  <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                    {item.place.name} · {humanize(item.category)}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                  <Badge variant={statusTone[item.status]}>
                    {humanize(item.status)}
                  </Badge>
                  <Badge variant={priorityTone[item.priority]}>
                    {humanize(item.priority)}
                  </Badge>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                <div>
                  <dt className="text-[var(--vms-ink-muted)]">Ticket</dt>
                  <dd className="mt-0.5 font-mono font-medium">
                    {ticketReference(item)}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[var(--vms-ink-muted)]">Due</dt>
                  <dd className="mt-0.5 truncate font-medium">
                    {item.due_at
                      ? formatTimestamp(item.due_at, access.siteTimezone)
                      : "No due date"}
                  </dd>
                </div>
              </dl>
              <div className="flex items-center gap-2 text-xs text-[var(--vms-ink-muted)]">
                Requested by <Requester request={item} />
              </div>
              <p className="text-xs text-[var(--vms-ink-muted)]">
                Assigned to{" "}
                {item.assigned_to_employee?.display_name || "Unassigned"}
              </p>
              <div className="flex items-center gap-2 text-xs text-[var(--vms-ink-muted)]">
                Evidence <MaintenanceEvidence request={item} />
              </div>
              <p className="text-xs text-[var(--vms-ink-muted)]">
                Updated {formatTimestamp(item.updated_at, access.siteTimezone)}
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setActiveRequest(item)}
              >
                Review
              </Button>
            </div>
          )}
        />
      </section>

      <MaintenanceForm
        open={formOpen}
        domain={domain}
        siteId={selectedSite.id}
        spaces={spaces}
        pending={create.isPending}
        serverError={create.error}
        onClose={() => setFormOpen(false)}
        onSubmit={(body) =>
          create.mutate(body, { onSuccess: () => setFormOpen(false) })
        }
      />
      <MaintenanceDetailDialog
        request={activeRequest}
        contextKey={selectedSite.id}
        workflow={experience.maintenance.workflow}
        pending={update.isPending}
        serverError={update.error}
        canEdit={canEdit}
        timeZone={access.siteTimezone}
        onClose={() => setActiveRequest(null)}
        onUpdate={(body) =>
          activeRequest &&
          update.mutate(
            { id: activeRequest.id, body },
            { onSuccess: (updated) => setActiveRequest(updated) },
          )
        }
      />
    </main>
  );
}

function Requester({ request }: { request: MaintenanceRequest }) {
  const name =
    request.reported_by?.display_name ||
    request.created_by_site_admin?.display_name;
  if (!name) return <span>—</span>;
  return (
    <span className="flex items-center gap-2 whitespace-nowrap text-sm">
      <Avatar
        name={name}
        src={
          request.reported_by
            ? undefined
            : request.created_by_site_admin?.avatar_url
        }
        size="sm"
        decorative
      />
      <span>{name}</span>
    </span>
  );
}
