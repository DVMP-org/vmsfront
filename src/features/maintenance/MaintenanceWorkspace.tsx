"use client";

import type { QueryContext } from "@/lib/query-keys";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  CircleDashed,
  Hourglass,
  MessageSquareText,
  Plus,
  TriangleAlert,
  Wrench,
} from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { FacetPicker, type FacetItem } from "@/components/facets/FacetPicker";
import { Button } from "@/components/ui/Button";
import {
  DataTable,
  type Column,
  type FilterConfig,
  type FilterDefinition,
} from "@/components/ui/DataTable";
import { Drawer } from "@/components/ui/Drawer";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { domainExperience, type DomainUseCase } from "@/config/domains";
import { useSiteAccess } from "@/features/context/use-site-access";
import type { PlaceTreeNode } from "@/features/places/api";
import { useSiteEmployees } from "@/features/employees/queries";
import { useAppStore } from "@/store/app-store";
import { formatDateTime as formatTimestamp, toDateTimeInputValue as toDateTimeInput } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { humanize } from "@/lib/strings";
import { MaintenanceAttachments } from "./MaintenanceAttachments";
import { MaintenanceEvidence } from "./MaintenanceEvidence";
import {
  type MaintenanceCreateInput,
  type MaintenanceRequest,
  type MaintenanceUpdateInput,
} from "./api";
import {
  useCreateMaintenanceRequest,
  useMaintenanceDetail,
  useMaintenanceRequests,
  useMaintenanceSummary,
  useMaintenanceTree,
  useUpdateMaintenanceRequest,
} from "./queries";

const priorityTone = {
  low: "neutral",
  normal: "info",
  high: "warning",
  urgent: "danger",
} as const;
const statusTone = {
  open: "warning",
  triaged: "info",
  assigned: "default",
  pending_approval: "warning",
  in_progress: "info",
  resolved: "success",
  closed: "neutral",
} as const;

function sameFilters(left: FilterConfig[], right: FilterConfig[]) {
  if (left.length !== right.length) return false;
  const key = (filter: FilterConfig) =>
    `${filter.field}\u0000${filter.operator || "eq"}\u0000${String(filter.value ?? "")}`;
  const leftKeys = left.map(key).sort();
  const rightKeys = right.map(key).sort();
  return leftKeys.every((value, index) => value === rightKeys[index]);
}

export function MaintenanceWorkspace({ domain }: { domain: DomainUseCase }) {
  const experience = domainExperience(domain)!;
  const access = useSiteAccess();
  const canCreate = access.isAdministrator || access.allowed("maintenance.create");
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
    setLinkedIssueId(new URLSearchParams(window.location.search).get("issue") ?? "");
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
  const create = useCreateMaintenanceRequest(experience.terminology.maintenance);
  const update = useUpdateMaintenanceRequest();

  const columns = useMemo<Column<MaintenanceRequest>[]>(() => [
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
  ], [access.siteTimezone]);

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
        options: spaces.map((space) => ({ value: space.id, label: space.name })),
      },
    ],
    [experience.maintenance.categories, experience.maintenance.workflow, spaces],
  );

  if (!selectedSite) {
    return (
      <main className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] p-6">
        Select a property workspace to manage maintenance.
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
          canCreate ? <Button onClick={() => setFormOpen(true)}>
            <Plus className="h-4 w-4" />
            New request
          </Button> : undefined
        }
      />
      <MetricStrip
        label="Maintenance summary"
        metrics={[
          { icon: Wrench, label: "Open", value: summary.data?.open ?? "—", detail: "New requests", hint: "Requests with Open workflow status." },
          { icon: CircleDashed, label: "In progress", value: summary.data?.inProgress ?? "—", detail: "Work underway" },
          { icon: Hourglass, label: "Awaiting approval", value: summary.data?.awaitingApproval ?? "—", detail: "Manager decision needed", attention: Boolean(summary.data?.awaitingApproval) },
          { icon: TriangleAlert, label: "Urgent", value: summary.data?.urgent ?? "—", detail: "All workflow states", hint: "Urgent priority count includes resolved and closed requests.", attention: Boolean(summary.data?.urgent) },
        ].map((metric) => ({
          ...metric,
          state: summary.isError && !summary.data
            ? "error" as const
            : summary.isPending && !summary.data
              ? "loading" as const
              : "ready" as const,
          detail: summary.isError && summary.data ? "Last loaded; refresh failed" : metric.detail,
        }))}
      />
      {summary.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-[var(--vms-warning)]">
          Maintenance totals could not be refreshed.
          <Button type="button" variant="outline" size="sm" onClick={() => void summary.refetch()}>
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
        onSubmit={(body) => create.mutate(body, { onSuccess: () => setFormOpen(false) })}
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
          activeRequest && update.mutate(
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

function MaintenanceForm({
  open,
  domain,
  siteId,
  spaces,
  pending,
  serverError,
  onClose,
  onSubmit,
}: {
  open: boolean;
  domain: DomainUseCase;
  siteId: string;
  spaces: PlaceTreeNode[];
  pending: boolean;
  serverError: unknown;
  onClose: () => void;
  onSubmit: (body: MaintenanceCreateInput) => void;
}) {
  const experience = domainExperience(domain)!;
  const [values, setValues] = useState({
    place_id: "",
    category: experience.maintenance.categories[0],
    title: "",
    description: "",
    priority: "normal" as MaintenanceRequest["priority"],
    request_type: "request" as MaintenanceRequest["request_type"],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!serverError) return;
    const parsed = parseApiError(serverError);
    const mapped = mapApiFieldErrors(parsed.fieldErrors, {
      place_id: "maintenance-space",
      category: "maintenance-category",
      title: "maintenance-title",
      description: "maintenance-description",
      priority: "maintenance-priority",
    });
    setErrors({
      ...mapped.errors,
      ...(mapped.hasUnmappedErrors || !Object.keys(mapped.errors).length
        ? { form: parsed.message }
        : {}),
    });
  }, [serverError]);

  function update<Key extends keyof typeof values>(
    key: Key,
    value: (typeof values)[Key],
    fieldId: string,
  ) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[fieldId] && !current.form) return current;
      const next = { ...current };
      delete next[fieldId];
      delete next.form;
      return next;
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!values.place_id) next["maintenance-space"] = "Choose a space.";
    if (values.title.trim().length < 3) {
      next["maintenance-title"] = "Enter a title of at least 3 characters.";
    }
    if (values.description.trim().length < 10) {
      next["maintenance-description"] =
        "Describe the issue in at least 10 characters.";
    }
    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }
    onSubmit({
      site_id: siteId,
      place_id: values.place_id,
      domain,
      request_type: values.request_type,
      category: values.category,
      title: values.title.trim(),
      description: values.description.trim(),
      priority: values.priority,
      requires_access_authorization:
        !!experience.maintenance.requires_access_authorization,
      affects_room_availability:
        !!experience.maintenance.affects_room_availability,
      expense_allocation_required:
        !!experience.maintenance.requires_expense_allocation,
    });
  }

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title={`New ${experience.terminology.maintenance.toLowerCase()}`}
      description="This creates a maintenance record."
    >
      <form onSubmit={submit} className="space-y-4 p-5">
        <FormErrorSummary
          errors={Object.fromEntries(
            Object.entries(errors).filter(([field]) => field !== "form"),
          )}
        />
        {errors.form ? (
          <InlineAlert tone="danger" title="Could not create request">
            {errors.form}
          </InlineAlert>
        ) : null}
        <Field
          id="maintenance-space"
          label="Space / zone"
          required
          error={errors["maintenance-space"]}
        >
          {(control) => (
            <select
              {...control}
              value={values.place_id}
              onChange={(event) =>
                update("place_id", event.target.value, "maintenance-space")
              }
              className={fieldControlClassName}
            >
              <option value="">Select space</option>
              {spaces.map((space) => (
                <option key={space.id} value={space.id}>
                  {space.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="maintenance-category"
            label="Category"
            error={errors["maintenance-category"]}
          >
            {(control) => (
              <select
                {...control}
                value={values.category}
                onChange={(event) =>
                  update(
                    "category",
                    event.target.value,
                    "maintenance-category",
                  )
                }
                className={fieldControlClassName}
              >
                {experience.maintenance.categories.map((category) => (
                  <option key={category} value={category}>
                    {humanize(category)}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field
            id="maintenance-priority"
            label="Priority"
            error={errors["maintenance-priority"]}
          >
            {(control) => (
              <select
                {...control}
                value={values.priority}
                onChange={(event) =>
                  update(
                    "priority",
                    event.target.value as MaintenanceRequest["priority"],
                    "maintenance-priority",
                  )
                }
                className={fieldControlClassName}
              >
                {["low", "normal", "high", "urgent"].map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <Field
          id="maintenance-title"
          label="Title"
          required
          error={errors["maintenance-title"]}
        >
          {(control) => (
            <input
              {...control}
              value={values.title}
              maxLength={180}
              onChange={(event) =>
                update("title", event.target.value, "maintenance-title")
              }
              className={fieldControlClassName}
            />
          )}
        </Field>
        <Field
          id="maintenance-description"
          label="Description"
          required
          error={errors["maintenance-description"]}
        >
          {(control) => (
            <textarea
              {...control}
              value={values.description}
              maxLength={10000}
              onChange={(event) =>
                update(
                  "description",
                  event.target.value,
                  "maintenance-description",
                )
              }
              className={fieldControlClassName}
            />
          )}
        </Field>
        <div className="flex justify-end">
          <Button type="submit" isLoading={pending}>
            <Wrench className="h-4 w-4" />
            Create request
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function MaintenanceDetailDialog({
  request,
  contextKey,
  workflow,
  pending,
  serverError,
  canEdit,
  timeZone,
  onClose,
  onUpdate,
}: {
  request: MaintenanceRequest | null;
  contextKey: QueryContext;
  workflow: string[];
  pending: boolean;
  serverError: unknown;
  canEdit: boolean;
  timeZone?: string | null;
  onClose: () => void;
  onUpdate: (body: MaintenanceUpdateInput) => void;
}) {
  const detail = useMaintenanceDetail(request?.site_id ?? "", request?.id);
  const employees = useSiteEmployees(request?.site_id);
  const current = detail.data ?? request;
  const [status, setStatus] = useState<MaintenanceRequest["status"]>("open");
  const [priority, setPriority] =
    useState<MaintenanceRequest["priority"]>("normal");
  const [approvalStatus, setApprovalStatus] =
    useState<MaintenanceRequest["approval_status"]>("not_required");
  const [assignee, setAssignee] = useState<FacetItem | null>(null);
  const [contractor, setContractor] = useState<FacetItem | null>(null);
  const [scheduledFor, setScheduledFor] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [costEstimate, setCostEstimate] = useState("");
  const [actualCost, setActualCost] = useState("");
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [comment, setComment] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!current) return;
    setStatus(current.status);
    setPriority(current.priority);
    setApprovalStatus(current.approval_status);
    setAssignee(
      current.assigned_to_employee
        ? {
            value: current.assigned_to_employee.id,
            label: current.assigned_to_employee.display_name,
            disabled: false,
            meta: { kind: "person", user_linked: true },
          }
        : null,
    );
    setContractor(
      current.contractor
        ? {
            value: current.contractor.id,
            label: current.contractor.display_name,
            disabled: false,
            meta: { kind: "person", user_linked: false },
          }
        : null,
    );
    setScheduledFor(toDateTimeInput(current.scheduled_for));
    setDueAt(toDateTimeInput(current.due_at));
    setCostEstimate(current.cost_estimate ?? "");
    setActualCost(current.actual_cost ?? "");
    setResolutionNotes(current.resolution_notes ?? "");
    setComment("");
    setErrors({});
  }, [current?.id, current?.updated_at]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!serverError) return;
    const parsed = parseApiError(serverError);
    const mapped = mapApiFieldErrors(parsed.fieldErrors, {
      status: "maintenance-status",
      assigned_to_employee_id: "maintenance-assignee",
      contractor_party_id: "maintenance-contractor",
      category: "maintenance-category",
      scheduled_for: "maintenance-scheduled",
      due_at: "maintenance-due",
      cost_estimate: "maintenance-estimate",
      actual_cost: "maintenance-actual",
      resolution_notes: "maintenance-resolution",
      comment: "maintenance-comment",
    });
    setErrors({
      ...mapped.errors,
      ...(mapped.hasUnmappedErrors || !Object.keys(mapped.errors).length
        ? { form: parsed.message }
        : {}),
    });
  }, [serverError]);

  function clearError(field: string) {
    setErrors((current) => {
      if (!current[field] && !current.form) return current;
      const next = { ...current };
      delete next[field];
      delete next.form;
      return next;
    });
  }

  if (!request) return null;
  if (!current) return null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!current) return;
    if (status === "assigned" && !assignee) {
      setErrors({
        "maintenance-assignee":
          "Choose the Site employee responsible for this work.",
      });
      return;
    }
    if (
      ["resolved", "closed"].includes(status) &&
      resolutionNotes.trim().length < 3
    ) {
      setErrors({
        "maintenance-resolution":
          "Record the resolution before resolving or closing the request.",
      });
      return;
    }

    const body: MaintenanceUpdateInput = {};
    if (status !== current.status) body.status = status;
    if (priority !== current.priority) body.priority = priority;
    if (approvalStatus !== current.approval_status) {
      body.approval_status = approvalStatus;
    }
    if (
      (assignee?.value || null) !==
      (current.assigned_to_employee?.id || null)
    ) {
      body.assigned_to_employee_id = assignee?.value || null;
    }
    if ((contractor?.value || null) !== (current.contractor?.id || null)) {
      body.contractor_party_id = contractor?.value || null;
    }
    if (scheduledFor !== toDateTimeInput(current.scheduled_for)) {
      body.scheduled_for = scheduledFor
        ? new Date(scheduledFor).toISOString()
        : null;
    }
    if (dueAt !== toDateTimeInput(current.due_at)) {
      body.due_at = dueAt ? new Date(dueAt).toISOString() : null;
    }
    if (costEstimate !== (current.cost_estimate ?? "")) {
      body.cost_estimate = costEstimate || null;
    }
    if (actualCost !== (current.actual_cost ?? "")) {
      body.actual_cost = actualCost || null;
    }
    if (resolutionNotes.trim() !== (current.resolution_notes ?? "")) {
      body.resolution_notes = resolutionNotes.trim() || null;
    }
    if (comment.trim()) body.comment = comment.trim();
    if (!Object.keys(body).length) {
      setErrors({ form: "Change a field or add a comment before saving." });
      return;
    }
    setErrors({});
    onUpdate(body);
  }

  const activities = current?.activities ?? [];
  const availableStatuses = workflow.filter(
    (candidate) =>
      candidate === current?.status ||
      (current ? transitionAllows(current.status, candidate) : true),
  );

  return (
    <Drawer
      isOpen
      onClose={onClose}
      title={`${ticketReference(request)} · ${request.title}`}
      description={`${request.place.name} · ${humanize(request.category)}`}
      className="max-w-2xl"
    >
      <form className="flex min-h-full flex-col gap-5" onSubmit={submit}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant={statusTone[current.status]}>
            {humanize(current.status)}
          </Badge>
          <span className="text-xs text-[var(--vms-ink-muted)]">
            Updated {formatTimestamp(current.updated_at, timeZone)}
          </span>
        </div>

        {detail.isPending ? (
          <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
            Loading assignment and activity…
          </p>
        ) : null}
        {detail.isError ? (
          <div
            role="alert"
            className="rounded-[var(--vms-radius-control)] border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] p-3 text-sm text-[var(--vms-danger)]"
          >
            Activity could not be loaded.{" "}
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => detail.refetch()}
            >
              Retry
            </button>
          </div>
        ) : null}

        <StatusProgress request={current} timeZone={timeZone} />

        <dl className="grid gap-x-5 gap-y-3 border-y border-[var(--vms-line)] py-4 text-sm sm:grid-cols-2">
          <DetailFact
            label="Requested by"
            value={
              current.reported_by?.display_name ||
              current.created_by_site_admin?.display_name ||
              "Not recorded"
            }
          />
          <DetailFact
            label="Assigned to"
            value={current.assigned_to_employee?.display_name || "Unassigned"}
          />
          <DetailFact
            label="Priority"
            value={humanize(current.priority)}
          />
          <DetailFact
            label="Category"
            value={humanize(current.category)}
          />
          <DetailFact
            label="Reported"
            value={formatTimestamp(current.created_at, timeZone)}
          />
          <DetailFact
            label="Respond by"
            value={
              current.due_at
                ? formatTimestamp(current.due_at, timeZone)
                : "No deadline"
            }
          />
        </dl>

        <section>
          <h3 className="text-sm font-semibold">Description</h3>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--vms-ink-muted)]">
            {current.description}
          </p>
        </section>

        <MaintenanceAttachments
          requestId={current.id}
          canEdit={canEdit}
          timeZone={timeZone}
        />

        <section className="space-y-4 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-4">
          <div>
            <h3 className="text-sm font-semibold">Assignment and workflow</h3>
            <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
              Update the accountable Party and move work through its permitted
              lifecycle.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="maintenance-assignee"
              label="Assigned employee"
              error={errors["maintenance-assignee"]}
              hint="The Site employee accountable for progressing the work."
            >
              {(control) => (
                <select
                  {...control}
                  value={assignee?.value || ""}
                  onChange={(event) => {
                    const employee = employees.data?.employees.find(
                      (item) => item.id === event.target.value,
                    );
                    setAssignee(
                      employee
                        ? {
                            value: employee.id,
                            label:
                              employee.user.name ||
                              [
                                employee.user.first_name,
                                employee.user.last_name,
                              ]
                                .filter(Boolean)
                                .join(" ") ||
                              employee.user.email,
                            disabled: false,
                            meta: { kind: "person", user_linked: true },
                          }
                        : null,
                    );
                    clearError("maintenance-assignee");
                  }}
                >
                  <option value="">Unassigned</option>
                  {(employees.data?.employees ?? []).map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.user.name ||
                        [employee.user.first_name, employee.user.last_name]
                          .filter(Boolean)
                          .join(" ") ||
                        employee.user.email}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <FacetPicker
              facet="parties"
              label="Contractor or vendor"
              id="maintenance-contractor"
              error={errors["maintenance-contractor"]}
              value={contractor}
              onChange={(value) => {
                setContractor(value);
                clearError("maintenance-contractor");
              }}
              contextKey={contextKey}
              description="The external Party performing work, when applicable."
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="maintenance-status"
              label="Workflow status"
              error={errors["maintenance-status"]}
            >
              {(control) => (
                <select
                  {...control}
                  value={status}
                  onChange={(event) =>
                    {
                      setStatus(
                        event.target.value as MaintenanceRequest["status"],
                      );
                      clearError("maintenance-status");
                    }
                  }
                  className={fieldControlClassName}
                >
                  {availableStatuses.map((value) => (
                    <option key={value} value={value}>
                      {humanize(value)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field
              id="maintenance-priority"
              label="Priority"
              error={errors["maintenance-priority"]}
            >
              {(control) => (
                <select
                  {...control}
                  value={priority}
                  onChange={(event) =>
                    {
                      setPriority(
                        event.target.value as MaintenanceRequest["priority"],
                      );
                      clearError("maintenance-priority");
                    }
                  }
                  className={fieldControlClassName}
                >
                  {["low", "normal", "high", "urgent"].map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field
              id="maintenance-scheduled"
              label="Scheduled visit"
              error={errors["maintenance-scheduled"]}
            >
              {(control) => (
                <input
                  {...control}
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(event) => {
                    setScheduledFor(event.target.value);
                    clearError("maintenance-scheduled");
                  }}
                  className={fieldControlClassName}
                />
              )}
            </Field>
            <Field
              id="maintenance-due"
              label="Respond by"
              error={errors["maintenance-due"]}
            >
              {(control) => (
                <input
                  {...control}
                  type="datetime-local"
                  value={dueAt}
                  onChange={(event) => {
                    setDueAt(event.target.value);
                    clearError("maintenance-due");
                  }}
                  className={fieldControlClassName}
                />
              )}
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              id="maintenance-estimate"
              label="Cost estimate"
              error={errors["maintenance-estimate"]}
            >
              {(control) => (
                <input
                  {...control}
                  type="number"
                  min="0"
                  step="0.01"
                  value={costEstimate}
                  onChange={(event) => {
                    setCostEstimate(event.target.value);
                    clearError("maintenance-estimate");
                  }}
                  className={fieldControlClassName}
                />
              )}
            </Field>
            <Field
              id="maintenance-actual"
              label="Actual cost"
              error={errors["maintenance-actual"]}
            >
              {(control) => (
                <input
                  {...control}
                  type="number"
                  min="0"
                  step="0.01"
                  value={actualCost}
                  onChange={(event) => {
                    setActualCost(event.target.value);
                    clearError("maintenance-actual");
                  }}
                  className={fieldControlClassName}
                />
              )}
            </Field>
            <Field
              id="maintenance-approval"
              label="Cost approval"
              error={errors["maintenance-approval"]}
            >
              {(control) => (
                <select
                  {...control}
                  value={approvalStatus}
                  onChange={(event) =>
                    {
                      setApprovalStatus(
                        event.target
                          .value as MaintenanceRequest["approval_status"],
                      );
                      clearError("maintenance-approval");
                    }
                  }
                  className={fieldControlClassName}
                >
                  {["not_required", "pending", "approved", "rejected"].map(
                    (value) => (
                      <option key={value} value={value}>
                        {humanize(value)}
                      </option>
                    ),
                  )}
                </select>
              )}
            </Field>
          </div>
        </section>

        <Field
          id="maintenance-resolution"
          label="Resolution notes"
          error={errors["maintenance-resolution"]}
        >
          {(control) => (
            <textarea
              {...control}
              value={resolutionNotes}
              onChange={(event) => {
                setResolutionNotes(event.target.value);
                clearError("maintenance-resolution");
              }}
              className={`${fieldControlClassName} min-h-24 py-2`}
              placeholder="Record the completed work, parts used and resident confirmation."
            />
          )}
        </Field>

        <section>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <MessageSquareText className="h-4 w-4" aria-hidden="true" />
            Comments and activity
            <span className="font-normal text-[var(--vms-ink-muted)]">
              ({activities.length})
            </span>
          </h3>
          {activities.length ? (
            <ol className="mt-3 space-y-4">
              {activities.map((activity) => (
                <li key={activity.id} className="flex gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--vms-surface-subtle)] text-[10px] font-semibold uppercase">
                    {initials(
                      activity.actor_site_employee?.display_name ||
                        activity.actor_site_admin?.display_name ||
                        activity.actor?.display_name ||
                        "System",
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="text-xs">
                        {activity.actor_site_employee?.display_name ||
                          activity.actor_site_employee?.email ||
                          activity.actor_site_admin?.display_name ||
                          activity.actor_site_admin?.email ||
                          activity.actor?.display_name ||
                          "System"}
                      </strong>
                      <span className="text-[11px] text-[var(--vms-ink-muted)]">
                        {formatTimestamp(activity.occurred_at, timeZone)}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-5">
                      {activity.message ||
                        humanize(activity.event_type)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          ) : detail.isSuccess ? (
            <p className="mt-2 text-sm text-[var(--vms-ink-muted)]">
              No activity has been recorded yet.
            </p>
          ) : null}
        </section>

        <Field id="maintenance-comment" label="Add a comment">
          {(control) => (
            <textarea
              {...control}
              value={comment}
              onChange={(event) => {
                setComment(event.target.value);
                clearError("maintenance-comment");
              }}
              className={`${fieldControlClassName} min-h-20 py-2`}
              placeholder="Share an update with the operations team."
            />
          )}
        </Field>

        {errors.form ? (
          <InlineAlert tone="danger" title="Could not update request">
            {errors.form}
          </InlineAlert>
        ) : null}
        <div className="mt-auto flex flex-col-reverse gap-2 border-t border-[var(--vms-line)] pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button type="submit" isLoading={pending}>
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Save changes
          </Button>
        </div>
      </form>
    </Drawer>
  );
}

function StatusProgress({
  request,
  timeZone,
}: {
  request: MaintenanceRequest;
  timeZone?: string | null;
}) {
  const steps = [
    {
      label: "Reported",
      detail: formatTimestamp(request.created_at, timeZone),
      state: "complete" as const,
    },
    {
      label: "Assigned",
      detail: request.assigned_to_employee?.display_name || "Not assigned",
      state:
        statusRank(request.status) >= 1
          ? ("complete" as const)
          : ("upcoming" as const),
    },
    {
      label: "In progress",
      detail: request.scheduled_for
        ? formatTimestamp(request.scheduled_for, timeZone)
        : "No visit scheduled",
      state:
        statusRank(request.status) >= 2
          ? ("complete" as const)
          : statusRank(request.status) === 1
            ? ("current" as const)
            : ("upcoming" as const),
    },
    {
      label: "Resolved",
      detail: request.resolved_at
        ? formatTimestamp(request.resolved_at, timeZone)
        : "Awaiting completion",
      state:
        statusRank(request.status) >= 3
          ? ("complete" as const)
          : statusRank(request.status) === 2
            ? ("current" as const)
            : ("upcoming" as const),
    },
  ];
  const currentIndex = statusRank(request.status);
  return (
    <section className="rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] px-3 py-4">
      <ol className="flex w-full">
        {steps.map((step, index) => {
          const current =
            index === currentIndex ||
            (currentIndex >= 3 && index === steps.length - 1);
          return (
            <li
              key={step.label}
              className="relative min-w-0 flex-1 text-center"
            >
              {index < steps.length - 1 ? (
                <span
                  className={[
                    "absolute left-1/2 top-3 h-0.5 w-full",
                    index < currentIndex
                      ? "bg-[var(--vms-success)]"
                      : "bg-[var(--vms-line-strong)]",
                  ].join(" ")}
                  aria-hidden="true"
                />
              ) : null}
              <span
                className={[
                  "relative z-10 mx-auto grid h-6 w-6 place-items-center rounded-full border-2 bg-[var(--vms-surface-subtle)]",
                  current
                    ? "border-[var(--vms-ink)]"
                    : step.state === "complete"
                      ? "border-[var(--vms-success)] bg-[var(--vms-success)] text-white"
                      : "border-[var(--vms-line-strong)]",
                ].join(" ")}
              >
                {current ? (
                  <span className="h-2 w-2 rounded-full bg-[var(--vms-ink)]" />
                ) : step.state === "complete" ? (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : null}
              </span>
              <strong className="mt-2 block truncate text-[11px] sm:text-xs">
                {step.label}
              </strong>
              <span className="mt-0.5 block truncate text-[9px] text-[var(--vms-ink-muted)] sm:text-[10px]">
                {step.detail}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function DetailFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] px-3 py-2.5">
      <dt className="text-[var(--vms-ink-muted)]">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

function ticketReference(request: MaintenanceRequest) {
  const compact = request.id.replaceAll("-", "");
  const suffix = /^[0-9a-f]{16,}$/i.test(compact)
    ? compact.slice(0, 8)
    : request.id.split("-").filter(Boolean).at(-1) || compact;
  return `MT-${suffix.toUpperCase()}`;
}

function statusRank(status: MaintenanceRequest["status"]) {
  if (status === "open" || status === "triaged") return 0;
  if (status === "assigned" || status === "pending_approval") return 1;
  if (status === "in_progress") return 2;
  return 3;
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "S"
  );
}

const allowedTransitions: Record<
  MaintenanceRequest["status"],
  MaintenanceRequest["status"][]
> = {
  open: [
    "triaged",
    "assigned",
    "pending_approval",
    "in_progress",
    "resolved",
    "closed",
  ],
  triaged: [
    "assigned",
    "pending_approval",
    "in_progress",
    "resolved",
    "closed",
  ],
  assigned: ["pending_approval", "in_progress", "resolved", "closed"],
  pending_approval: ["assigned", "in_progress", "resolved", "closed"],
  in_progress: ["assigned", "resolved", "closed"],
  resolved: ["closed"],
  closed: [],
};

function transitionAllows(
  current: MaintenanceRequest["status"],
  candidate: string,
) {
  return allowedTransitions[current].includes(
    candidate as MaintenanceRequest["status"],
  );
}

function findProperty(
  nodes: PlaceTreeNode[],
  id?: string,
): PlaceTreeNode | null {
  if (!id) return null;
  for (const node of nodes) {
    if (node.id === id) return node;
    const child = findProperty(node.children, id);
    if (child) return child;
  }
  return null;
}

function flatten(node: PlaceTreeNode | null): PlaceTreeNode[] {
  if (!node) return [];
  return [node, ...node.children.flatMap(flatten)];
}

function filterValue(filters: FilterConfig[], field: string) {
  return filters.find((filter) => filter.field === field)?.value as
    string | undefined;
}
