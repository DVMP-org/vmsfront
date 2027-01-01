"use client";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Clock3, Plus, Search, Wrench } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormDrawer, FormRecordSummary } from "@/components/ui/form/FormDrawer";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { FormSection } from "@/components/ui/form/FormSection";
import { qualifiedPlaceName, roleLabel } from "@/features/workspaces/catalog";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { formatDateTime } from "@/lib/datetime";
import { titleCase } from "@/lib/strings";
import { cn } from "@/lib/utils";
import {
  placeWorkspaceApi,
  type MaintenanceInput,
  type PersonalMaintenance,
} from "./api";
import { usePlaceWorkspace } from "./PlaceWorkspaceShell";
import { EmptyRow, State, StatusPill, Tabs, surfaceClass } from "./ui";

const maintenanceSteps = [
  "Reported",
  "Assigned",
  "In progress",
  "Resolved",
] as const;

function maintenanceStep(status: string) {
  if (status === "resolved" || status === "closed") return 3;
  if (status === "in_progress") return 2;
  if (status === "assigned" || status === "triaged") return 1;
  return 0;
}

function maintenanceBucket(status: string) {
  if (status === "resolved" || status === "closed") return "resolved";
  if (status === "in_progress") return "in_progress";
  return "open";
}

/** Short human reference for a request id, e.g. MR-4F2A. */
function ticketRef(id: string) {
  return `MR-${id
    .replace(/[^0-9a-zA-Z]/g, "")
    .slice(-4)
    .toUpperCase()}`;
}

export function PlaceMaintenanceSection() {
  const context = usePlaceWorkspace();
  const { place } = context;
  const client = useQueryClient();
  const queryConfig = useMemo(
    () => ({
      maintenance_page: { defaultValue: 1 },
      maintenance_tab: {
        defaultValue: "open",
        deserialize: (value: string | null) =>
          value && ["open", "in_progress", "resolved", "all"].includes(value)
            ? value
            : "open",
      },
      maintenance_search: { defaultValue: "" },
      maintenance_category: { defaultValue: "all" },
    }),
    [],
  );
  const { initializeFromUrl, syncToUrl, searchParams } = useUrlQuerySync({
    config: queryConfig,
    skipInitialSync: true,
  });
  const [page, setPage] = useState(() => initializeFromUrl("maintenance_page"));
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"open" | "in_progress" | "resolved" | "all">(
    () => initializeFromUrl("maintenance_tab") || "open",
  );
  const [search, setSearch] = useState(
    () => initializeFromUrl("maintenance_search") || "",
  );
  const [category, setCategory] = useState(
    () => initializeFromUrl("maintenance_category") || "all",
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  useEffect(() => {
    syncToUrl({
      maintenance_page: page,
      maintenance_tab: tab,
      maintenance_search: search,
      maintenance_category: category,
    });
  }, [category, page, search, syncToUrl, tab]);
  // The details sidebar is only visible from xl up, so the drawer must not
  // mount on those screens or the same request appears twice.
  const hasSidebar = useMediaQuery("(min-width: 1280px)");
  const categories = context.maintenance_categories;
  const [input, setInput] = useState<MaintenanceInput>({
    title: "",
    description: "",
    category: categories[0],
    priority: "normal",
  });
  const query = useQuery({
    queryKey: ["place-maintenance", place.id, page],
    queryFn: () => placeWorkspaceApi.maintenance(place.id, page),
    retry: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: () => placeWorkspaceApi.requestMaintenance(place.id, input),
    onSuccess: () => {
      void client.invalidateQueries({
        queryKey: ["place-maintenance", place.id],
      });
      setOpen(false);
      setErrors({});
      setInput({ ...input, title: "", description: "" });
    },
  });
  const requestError = save.isError ? parseApiError(save.error) : null;
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, {
        title: "request-title",
        description: "request-description",
        category: "request-category",
        priority: "request-priority",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const fieldErrors = { ...mappedRequestErrors.errors, ...errors };
  const requestErrorAlert =
    requestError &&
    (mappedRequestErrors.hasUnmappedErrors ||
      !Object.keys(mappedRequestErrors.errors).length)
      ? requestError.message
      : null;

  function clearFieldError(fieldId: string) {
    setErrors((current) => {
      if (!current[fieldId]) return current;
      const next = { ...current };
      delete next[fieldId];
      return next;
    });
    if (save.isError) save.reset();
  }

  function submitMaintenance(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isError) save.reset();
    const nextErrors: Record<string, string> = {};
    if (input.title.trim().length < 3) {
      nextErrors["request-title"] =
        "Enter a title with at least 3 characters.";
    }
    if (input.description.trim().length < 10) {
      nextErrors["request-description"] =
        "Describe the issue in at least 10 characters.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    save.mutate();
  }
  const rows = useMemo(() => query.data?.items ?? [], [query.data]);
  useEffect(() => {
    const requestedId = searchParams.get("maintenance_id");
    if (!requestedId) return;
    const request = rows.find((item) => item.id === requestedId);
    if (!request) return;
    setTab("all");
    setCategory("all");
    setSearch(request.title);
    setPage(1);
    setSelectedId(request.id);
    if (!hasSidebar) setDetailsOpen(true);
    const url = new URL(window.location.href);
    url.searchParams.delete("maintenance_id");
    window.history.replaceState({}, "", url);
  }, [hasSidebar, rows, searchParams]);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter(
      (item) =>
        (tab === "all" || maintenanceBucket(item.status) === tab) &&
        (category === "all" || item.category === category) &&
        (!term ||
          item.title.toLowerCase().includes(term) ||
          item.description.toLowerCase().includes(term)),
    );
  }, [rows, tab, category, search]);
  const bucketCount = (bucket: "open" | "in_progress" | "resolved") =>
    rows.filter((item) => maintenanceBucket(item.status) === bucket).length;
  const selected = filtered.find((item) => item.id === selectedId) ?? null;
  const openRequest = (id: string) => {
    setSelectedId(id);
    if (!hasSidebar) setDetailsOpen(true);
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          label="Maintenance status"
          value={tab}
          onChange={(value) => {
            setTab(value);
            setSelectedId(null);
            setDetailsOpen(false);
          }}
          tabs={[
            { value: "open", label: "Open", count: bucketCount("open") },
            {
              value: "in_progress",
              label: "In progress",
              count: bucketCount("in_progress"),
            },
            {
              value: "resolved",
              label: "Resolved",
              count: bucketCount("resolved"),
            },
            { value: "all", label: "All", count: rows.length },
          ]}
        />
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden />
          Report an issue
        </Button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3">
          <Search
            aria-hidden
            className="h-4 w-4 shrink-0 text-[var(--vms-ink-muted)]"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search requests…"
            aria-label="Search maintenance requests"
            className="min-h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--vms-ink-muted)]"
          />
        </div>
        <div className="flex items-center gap-2 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 sm:w-52">
          <Wrench
            aria-hidden
            className="h-4 w-4 shrink-0 text-[var(--vms-ink-muted)]"
          />
          <select
            value={category}
            aria-label="Filter by category"
            onChange={(event) => setCategory(event.target.value)}
            className="min-h-10 min-w-0 flex-1 bg-transparent text-sm outline-none"
          >
            <option value="all">All categories</option>
            {categories.map((option) => (
              <option key={option} value={option}>
                {roleLabel(option)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <State query={query} rows={4}>
        {!filtered.length ? (
          <div className={cn(surfaceClass, "py-2")}>
            <EmptyRow
              icon={Wrench}
              title={
                rows.length ? "Nothing in this view" : "No maintenance requests"
              }
              description={
                rows.length
                  ? "Try another status, category or search term."
                  : "Report a fault and Site management will pick it up from here."
              }
            />
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] xl:items-start">
            <div
              role="region"
              aria-label={`Maintenance requests for ${place.name}`}
              tabIndex={0}
              className={cn(
                surfaceClass,
                "min-w-0 overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)]",
              )}
            >
              <table className="w-full border-collapse text-sm sm:min-w-[34rem]">
                <caption className="sr-only">
                  Maintenance requests for {place.name}
                </caption>
                <thead>
                  <tr className="border-b border-[var(--vms-line)] text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
                    <th scope="col" className="px-3 py-2.5">
                      Ticket
                    </th>
                    <th scope="col" className="px-3 py-2.5">
                      Issue
                    </th>
                    <th
                      scope="col"
                      className="hidden px-3 py-2.5 sm:table-cell"
                    >
                      Category
                    </th>
                    <th
                      scope="col"
                      className="hidden px-3 py-2.5 md:table-cell"
                    >
                      Reported
                    </th>
                    <th scope="col" className="px-3 py-2.5">
                      Status
                    </th>
                    <th scope="col" className="w-8 px-1 py-2.5">
                      <span className="sr-only">Open</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((item) => {
                    const active = selected?.id === item.id;
                    return (
                      <tr
                        key={item.id}
                        className={cn(
                          "cursor-pointer border-b border-[var(--vms-line)] transition last:border-b-0",
                          active
                            ? "bg-[var(--vms-surface-subtle)]"
                            : "hover:bg-[var(--vms-surface-subtle)]",
                        )}
                        onClick={() => openRequest(item.id)}
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 text-xs font-semibold text-[var(--vms-ink-muted)]">
                          {ticketRef(item.id)}
                        </td>
                        <td className="min-w-0 px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => openRequest(item.id)}
                            className="block max-w-[16rem] truncate text-left font-semibold text-[var(--vms-ink)] underline-offset-4 hover:underline"
                          >
                            {item.title}
                          </button>
                        </td>
                        <td className="hidden px-3 py-2.5 text-xs text-[var(--vms-ink-muted)] sm:table-cell">
                          {titleCase(item.category)}
                        </td>
                        <td className="hidden whitespace-nowrap px-3 py-2.5 text-xs text-[var(--vms-ink-muted)] md:table-cell">
                          {formatDateTime(
                            item.created_at,
                            context.site_timezone,
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusPill status={item.status} />
                        </td>
                        <td className="px-1 py-2.5 text-right text-[var(--vms-ink-muted)]">
                          <ChevronRight
                            aria-hidden
                            className="ml-auto h-4 w-4"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="px-3 pb-2">
                <Pagination
                  page={page}
                  more={page * 20 < (query.data?.total ?? 0)}
                  onPage={setPage}
                  total={query.data?.total}
                />
              </div>
            </div>

            {selected ? (
              <aside className="hidden min-w-0 xl:sticky xl:top-4 xl:block">
                <MaintenanceDetails
                  request={selected}
                  onClose={() => setSelectedId(null)}
                />
              </aside>
            ) : null}
          </div>
        )}
      </State>
      {hasSidebar ? null : (
        <Drawer
          isOpen={detailsOpen}
          onClose={() => setDetailsOpen(false)}
          side="right"
          className="sm:max-w-md"
          title="Maintenance request"
          description="Progress, priority and updates for this request."
          contentClassName="p-0"
        >
          <MaintenanceDetails
            request={selected}
            onClose={() => setDetailsOpen(false)}
          />
        </Drawer>
      )}
      <FormDrawer
        isOpen={open}
        onClose={() => {
          if (!save.isPending) setOpen(false);
        }}
        title="New maintenance request"
        description={`Report an issue at ${place.name}. Site management triages every request.`}
        onSubmit={submitMaintenance}
        submitLabel="Submit request"
        isSubmitting={save.isPending}
        error={requestErrorAlert}
        footerNote="You will be notified when the request changes status."
      >
        <FormErrorSummary errors={fieldErrors} />
        <FormRecordSummary
          title={qualifiedPlaceName(context.place)}
          meta={`Category defaults to ${roleLabel(categories[0] ?? "plumbing")}`}
        />
        <FormSection
          title="What is wrong?"
          description="Describe the fault so the right trade can be assigned."
        >
          <Field
            id="request-title"
            label="Title"
            required
            description="A short summary, e.g. “Kitchen tap leaking”."
            error={fieldErrors["request-title"]}
          >
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                required
                minLength={3}
                maxLength={180}
                value={input.title}
                onChange={(event) => {
                  setInput({ ...input, title: event.target.value });
                  clearFieldError("request-title");
                }}
              />
            )}
          </Field>
          <Field
            id="request-description"
            label="Describe the issue"
            required
            description={`${input.description.length} of 10000 characters`}
            error={fieldErrors["request-description"]}
          >
            {(control) => (
              <textarea
                {...control}
                className={fieldControlClassName}
                required
                minLength={10}
                maxLength={10000}
                rows={5}
                value={input.description}
                onChange={(event) => {
                  setInput({ ...input, description: event.target.value });
                  clearFieldError("request-description");
                }}
              />
            )}
          </Field>
        </FormSection>
        <FormSection
          title="Classification"
          description="Used for routing, response targets and reporting."
        >
          <Field
            id="request-category"
            label="Category"
            required
            error={fieldErrors["request-category"]}
          >
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={input.category}
                onChange={(event) => {
                  setInput({ ...input, category: event.target.value });
                  clearFieldError("request-category");
                }}
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {roleLabel(category)}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field
            id="request-priority"
            label="Priority"
            required
            description="Urgent requests page the on-call caretaker."
            error={fieldErrors["request-priority"]}
          >
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={input.priority}
                onChange={(event) => {
                  setInput({
                    ...input,
                    priority: event.target
                      .value as MaintenanceInput["priority"],
                  });
                  clearFieldError("request-priority");
                }}
              >
                {["low", "normal", "high", "urgent"].map((priority) => (
                  <option key={priority} value={priority}>
                    {roleLabel(priority)}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </FormSection>
      </FormDrawer>
    </div>
  );
}
function Pagination({
  page,
  more,
  onPage,
  total,
}: {
  page: number;
  more: boolean;
  onPage: (page: number) => void;
  total?: number;
}) {
  if (page === 1 && !more) return null;
  return (
    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--vms-line)] pt-3">
      <Button
        size="sm"
        variant="outline"
        disabled={page === 1}
        onClick={() => onPage(page - 1)}
      >
        Previous
      </Button>
      <span className="text-xs text-[var(--vms-ink-muted)]">
        Page {page}
        {typeof total === "number" ? ` · ${total} total` : ""}
      </span>
      <Button
        size="sm"
        variant="outline"
        disabled={!more}
        onClick={() => onPage(page + 1)}
      >
        Next
      </Button>
    </div>
  );
}
function MaintenanceDetails({
  request,
  onClose,
}: {
  request: PersonalMaintenance | null;
  onClose?: () => void;
}) {
  const { site_timezone } = usePlaceWorkspace();
  if (!request) return null;
  return (
    <div className={cn(surfaceClass, "px-4 py-4 sm:px-5 sm:py-5")}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--vms-ink-muted)]">
          {ticketRef(request.id)}
        </p>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close request details"
            className="grid h-8 w-8 place-items-center rounded-md text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)]"
          >
            ×
          </button>
        ) : null}
      </div>
      <h2 className="mt-1 text-lg font-semibold leading-6 tracking-[-0.01em] text-[var(--vms-ink)]">
        {request.title}
      </h2>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--vms-ink-muted)]">
        <span className="inline-flex items-center gap-1">
          <Wrench aria-hidden className="h-3.5 w-3.5" />
          {titleCase(request.category)}
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock3 aria-hidden className="h-3.5 w-3.5" />
          Reported {formatDateTime(request.created_at, site_timezone)}
        </span>
      </p>

      <ol className="mt-4 flex items-center gap-1" aria-label="Progress">
        {maintenanceSteps.map((step, index) => {
          const reached = index <= maintenanceStep(request.status);
          return (
            <li key={step} className="flex flex-1 items-center gap-1">
              <span
                className={cn(
                  "grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[10px] font-bold",
                  reached
                    ? "border-[var(--vms-success)] bg-[var(--vms-success)] text-white"
                    : "border-[var(--vms-line-strong)] text-[var(--vms-ink-muted)]",
                )}
              >
                {reached ? "✓" : index + 1}
              </span>
              <span className="min-w-0 truncate text-[10px] font-medium text-[var(--vms-ink-muted)]">
                {step}
              </span>
              {index < maintenanceSteps.length - 1 ? (
                <span
                  aria-hidden
                  className={cn(
                    "h-px flex-1",
                    reached
                      ? "bg-[var(--vms-success)]"
                      : "bg-[var(--vms-line)]",
                  )}
                />
              ) : null}
            </li>
          );
        })}
      </ol>

      <div className="mt-4 rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-3 py-2.5">
        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--vms-ink-muted)]">
          Priority
        </p>
        <p className="mt-0.5 text-sm font-semibold capitalize text-[var(--vms-ink)]">
          {titleCase(request.priority)}
        </p>
      </div>

      <div className="mt-4 border-t border-[var(--vms-line)] pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
          What you reported
        </h3>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[var(--vms-ink)]">
          {request.description}
        </p>
      </div>

      <div className="mt-4 border-t border-[var(--vms-line)] pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
          Updates
        </h3>
        <ol className="mt-2.5 space-y-3">
          <li className="flex gap-2.5">
            <span
              aria-hidden
              className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--vms-action)]"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[var(--vms-ink)]">
                {formatDateTime(request.created_at, site_timezone)}
              </p>
              <p className="mt-0.5 text-xs leading-5 text-[var(--vms-ink-muted)]">
                Request received and logged for this Place.
              </p>
            </div>
          </li>
          <li className="flex gap-2.5">
            <span
              aria-hidden
              className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--vms-line-strong)]"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[var(--vms-ink)]">
                Current status · {titleCase(request.status)}
              </p>
              <p className="mt-0.5 text-xs leading-5 text-[var(--vms-ink-muted)]">
                Site management updates this request as work progresses.
              </p>
            </div>
          </li>
        </ol>
      </div>
    </div>
  );
}
