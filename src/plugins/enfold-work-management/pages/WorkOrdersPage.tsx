"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { PluginPageProps } from "@dvmp-org/plugin-sdk";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Filter,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { formatDateTime } from "@/lib/datetime";
import {
  errorMessage,
  formatStatus,
  isOverdue,
  operations,
  PRIORITIES,
  priorityVariant,
  statusVariant,
  WORK_ORDER_STATUSES,
  type WorkOrder,
  type WorkOrderPlace,
} from "../types";

type ViewFilter = "all" | "open" | "overdue" | "completed";

export function WorkOrdersPage({ context }: PluginPageProps) {
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [places, setPlaces] = useState<WorkOrderPlace[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [placeId, setPlaceId] = useState("");
  const [priority, setPriority] = useState("normal");
  const [dueAt, setDueAt] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [placeFilter, setPlaceFilter] = useState("all");
  const [view, setView] = useState<ViewFilter>("all");
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await context.api.request<WorkOrder[]>(operations.list);
      setOrders(Array.isArray(result) ? result : []);
    } catch (reason) {
      setError(errorMessage(reason, "Could not load work orders."));
    } finally {
      setLoading(false);
    }
  }, [context.api]);

  const loadPlaces = useCallback(async () => {
    try {
      const result = await context.api.request<WorkOrderPlace[]>(operations.places);
      setPlaces(Array.isArray(result) ? result : []);
    } catch {
      setPlaces([]);
    }
  }, [context.api]);

  useEffect(() => {
    void refresh();
    void loadPlaces();
  }, [loadPlaces, refresh]);

  const counts = useMemo(
    () => ({
      open: orders.filter((order) => !["completed", "cancelled"].includes(order.status)).length,
      dueToday: orders.filter(
        (order) =>
          order.due_at &&
          new Date(order.due_at).toDateString() === new Date().toDateString() &&
          !["completed", "cancelled"].includes(order.status),
      ).length,
      overdue: orders.filter((order) => isOverdue(order.due_at, order.status)).length,
      completed: orders.filter((order) => order.status === "completed").length,
    }),
    [orders],
  );

  const visibleOrders = useMemo(
    () =>
      orders
        .filter((order) => {
          const query = search.trim().toLowerCase();
          const matchesSearch =
            !query ||
            [order.reference, order.title, order.description, order.place_name, order.assignee_name].some(
              (value) => value?.toLowerCase().includes(query),
            );
          const matchesStatus = status === "all" || order.status === status;
          const matchesPriority =
            priorityFilter === "all" || order.priority === priorityFilter;
          const matchesPlace =
            placeFilter === "all" ||
            (placeFilter === "site-wide"
              ? !order.place_id
              : order.place_id === placeFilter);
          const matchesView =
            view === "all" ||
            (view === "open" && !["completed", "cancelled"].includes(order.status)) ||
            (view === "overdue" && isOverdue(order.due_at, order.status)) ||
            (view === "completed" && order.status === "completed");
          return matchesSearch && matchesStatus && matchesPriority && matchesPlace && matchesView;
        })
        .sort((a, b) => {
          const overdue =
            Number(isOverdue(b.due_at, b.status)) -
            Number(isOverdue(a.due_at, a.status));
          if (overdue) return overdue;
          const priorities = ["urgent", "high", "normal", "low"];
          const priorityOrder =
            priorities.indexOf(a.priority) - priorities.indexOf(b.priority);
          if (priorityOrder) return priorityOrder;
          return (a.due_at ?? "9999").localeCompare(b.due_at ?? "9999");
        }),
    [orders, search, status, priorityFilter, placeFilter, view],
  );

  function openCreate() {
    setTitle("");
    setDescription("");
    setPlaceId("");
    setPriority("normal");
    setDueAt("");
    setFormError("");
    setNotice("");
    setShowCreate(true);
  }

  function closeCreate() {
    if (saving) return;
    setShowCreate(false);
    setFormError("");
  }

  async function create() {
    if (!title.trim() || saving) return;
    setSaving(true);
    setFormError("");
    setNotice("");
    try {
      await context.api.request(operations.create, {
        body: {
          title: title.trim(),
          priority,
          ...(description.trim() ? { description: description.trim() } : {}),
          ...(placeId ? { place_id: placeId } : {}),
          ...(dueAt ? { due_at: new Date(dueAt).toISOString() } : {}),
        },
      });
      setShowCreate(false);
      setNotice(`Work order "${title.trim()}" created.`);
      await refresh();
    } catch (reason) {
      setFormError(errorMessage(reason, "Could not create work order."));
    } finally {
      setSaving(false);
    }
  }

  const filters: Array<{ key: ViewFilter; label: string; count: number }> = [
    { key: "all", label: "All work", count: orders.length },
    { key: "open", label: "Open", count: counts.open },
    { key: "overdue", label: "Overdue", count: counts.overdue },
    { key: "completed", label: "Completed", count: counts.completed },
  ];

  return (
    <div className="space-y-6 p-5 md:p-8" data-plugin-page="enfold-work-management.work-orders">
      <PageHeader
        eyebrow={`Enfold · Site operations · ${context.scope.siteId ?? "Current Site"}`}
        title="Work orders"
        description="Plan maintenance, assign accountability, and keep Site work moving."
        primaryAction={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden />
            New work order
          </Button>
        }
      />

      {notice ? (
        <p role="status" className="rounded-lg border border-[var(--vms-success)] bg-[var(--vms-success-subtle)] px-3 py-2 text-sm text-[var(--vms-success)]">
          {notice}
        </p>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Work order summary">
        <Metric icon={Wrench} label="Open work" value={counts.open} detail="Needs attention or action" />
        <Metric icon={CalendarClock} label="Due today" value={counts.dueToday} detail="Scheduled for today" />
        <Metric icon={AlertTriangle} label="Overdue" value={counts.overdue} detail="Past due and still open" tone="danger" />
        <Metric icon={CheckCircle2} label="Completed" value={counts.completed} detail="Closed work orders" tone="success" />
      </section>

      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5" aria-hidden /> Work register
              </CardTitle>
              <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                Prioritized by overdue risk, urgency, and target date.
              </p>
            </div>
            <Button variant="secondary" onClick={() => void refresh()} disabled={loading}>
              <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
            </Button>
          </div>
          <div className="flex flex-wrap gap-2 border-b border-[var(--vms-line)]" role="tablist" aria-label="Work order views">
            {filters.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={view === item.key}
                onClick={() => setView(item.key)}
                className={`border-b-2 px-3 py-2 text-sm font-semibold ${view === item.key
                    ? "border-[var(--vms-action)] text-[var(--vms-action)]"
                    : "border-transparent text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]"
                  }`}
              >
                {item.label}
                <span className="ml-2 rounded-full bg-[var(--vms-surface-subtle)] px-2 py-0.5 text-xs">
                  {item.count}
                </span>
              </button>
            ))}
          </div>
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-[minmax(240px,1fr)_190px_190px_190px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vms-ink-muted)]" aria-hidden />
              <Input
                aria-label="Search work orders"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by title, reference, Place, or owner"
                className="pl-9"
              />
            </div>
            <label className="relative">
              <Filter className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vms-ink-muted)]" aria-hidden />
              <select
                aria-label="Filter by status"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="h-11 w-full rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] pl-9 pr-3 text-sm"
              >
                <option value="all">All statuses</option>
                {WORK_ORDER_STATUSES.map((value) => (
                  <option key={value} value={value}>{formatStatus(value)}</option>
                ))}
              </select>
            </label>
            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(event) => setPriorityFilter(event.target.value)}
              className="h-11 rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-sm"
            >
              <option value="all">All priorities</option>
              {PRIORITIES.map((value) => (
                <option key={value} value={value}>{formatStatus(value)}</option>
              ))}
            </select>
            <label className="relative">
              <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vms-ink-muted)]" aria-hidden />
              <select
                aria-label="Filter by place"
                value={placeFilter}
                onChange={(event) => setPlaceFilter(event.target.value)}
                className="h-11 w-full rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] pl-9 pr-3 text-sm"
              >
                <option value="all">All places</option>
                <option value="site-wide">Site-wide</option>
                {places.map((place) => (
                  <option key={place.id} value={place.id}>{place.name}</option>
                ))}
              </select>
            </label>
          </div>
        </CardHeader>
        <CardContent>
          {error ? (
            <p role="alert" className="mb-3 text-sm text-[var(--vms-danger)]">{error}</p>
          ) : null}
          {loading ? (
            <p role="status" className="py-10 text-center text-sm text-[var(--vms-ink-muted)]">
              Loading Site work orders…
            </p>
          ) : null}
          {!loading && visibleOrders.length === 0 ? (
            <div className="rounded-lg border border-dashed p-10 text-center">
              <p className="font-semibold">No matching work orders</p>
              <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                Clear a filter or create a work order to begin tracking Site work.
              </p>
            </div>
          ) : null}
          {visibleOrders.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border border-[var(--vms-line)]">
              <table className="w-full min-w-[860px] border-collapse text-left text-sm">
                <thead className="bg-[var(--vms-surface-subtle)] text-xs uppercase tracking-wide text-[var(--vms-ink-muted)]">
                  <tr>
                    <th className="px-4 py-3">Work order</th>
                    <th className="px-4 py-3">Place</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Owner</th>
                    <th className="px-4 py-3">Target</th>
                    <th className="px-4 py-3">Tasks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--vms-line)]">
                  {visibleOrders.map((order) => {
                    const total = order.task_count ?? order.tasks?.length ?? 0;
                    const complete =
                      order.completed_task_count ??
                      order.tasks?.filter((task) => task.status === "completed").length ??
                      0;
                    const overdue = isOverdue(order.due_at, order.status);
                    return (
                      <tr key={order.id} className="group hover:bg-[var(--vms-surface-subtle)]" data-testid="work-order-row">
                        <td className="px-4 py-3">
                          <Link
                            href={`/plugins/enfold-work-management/work-orders/${order.id}`}
                            className="font-semibold text-[var(--vms-action)] hover:underline"
                          >
                            <span className="block text-xs font-medium text-[var(--vms-ink-muted)]">
                              {order.reference}
                            </span>
                            {order.title}
                          </Link>
                          <p className="mt-1 max-w-sm truncate text-xs text-[var(--vms-ink-muted)]">
                            {order.description || "No description provided"}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[var(--vms-ink-muted)]">
                          {order.place_name ||
                            (order.place_id ? `Place ${order.place_id.slice(0, 8)}` : "Site-wide")}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={priorityVariant(order.priority)}>
                            {formatStatus(order.priority)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={statusVariant(order.status)}>
                            {formatStatus(order.status)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          {order.assignee_name ||
                            (order.accountable_user_id ? (
                              `User ${order.accountable_user_id.slice(0, 8)}`
                            ) : (
                              <span className="text-[var(--vms-ink-muted)]">Unassigned</span>
                            ))}
                        </td>
                        <td className={`px-4 py-3 ${overdue ? "font-semibold text-[var(--vms-danger)]" : "text-[var(--vms-ink-muted)]"}`}>
                          {overdue ? "Overdue · " : ""}
                          {order.due_at ? formatDateTime(order.due_at) : "No due date"}
                        </td>
                        <td className="px-4 py-3">
                          {total ? (
                            <span>{complete}/{total} done</span>
                          ) : (
                            <span className="text-[var(--vms-ink-muted)]">No tasks</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
          <p className="mt-3 text-xs text-[var(--vms-ink-muted)]">
            Showing {visibleOrders.length} of {orders.length} work orders
          </p>
        </CardContent>
      </Card>

      <FormDrawer
        isOpen={showCreate}
        onClose={closeCreate}
        title="Create a work order"
        description="Capture the issue as you would on a job card. Only the title is required."
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
        submitLabel="Create work order"
        isSubmitting={saving}
        canSubmit={title.trim().length > 0}
        error={formError}
        footerNote="A work order reference is generated automatically for the Site register."
      >
        <Field id="work-order-title" label="Title" required>
          {(control) => (
            <input
              {...control}
              className={fieldControlClassName}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Repair lobby lift"
              maxLength={180}
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="work-order-priority" label="Priority">
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
              >
                {PRIORITIES.map((value) => (
                  <option key={value} value={value}>{formatStatus(value)}</option>
                ))}
              </select>
            )}
          </Field>
          <Field id="work-order-due" label="Target date">
            {(control) => (
              <input
                {...control}
                type="datetime-local"
                className={fieldControlClassName}
                value={dueAt}
                onChange={(event) => setDueAt(event.target.value)}
              />
            )}
          </Field>
        </div>
        <Field id="work-order-place" label="Place" description="Leave as Site-wide when the work belongs to the Site as a whole.">
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={placeId}
              onChange={(event) => setPlaceId(event.target.value)}
            >
              <option value="">Site-wide work</option>
              {places.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name} · {formatStatus(place.kind)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field id="work-order-description" label="Description">
          {(control) => (
            <textarea
              {...control}
              className={`${fieldControlClassName} min-h-28`}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What happened, what outcome is expected, and any safety notes."
            />
          )}
        </Field>
      </FormDrawer>
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  detail,
  tone = "default",
}: {
  icon: typeof Wrench;
  label: string;
  value: number;
  detail: string;
  tone?: "default" | "danger" | "success";
}) {
  const colors =
    tone === "danger"
      ? "text-[var(--vms-danger)] bg-[var(--vms-danger-subtle)]"
      : tone === "success"
        ? "text-[var(--vms-success)] bg-[var(--vms-success-subtle)]"
        : "text-[var(--vms-action)] bg-[var(--vms-primary-subtle)]";
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <span className={`rounded-lg p-2.5 ${colors}`}>
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <p className="text-xs font-medium text-[var(--vms-ink-muted)]">{label}</p>
          <strong className="block text-2xl leading-7">{value}</strong>
          <p className="text-xs text-[var(--vms-ink-muted)]">{detail}</p>
        </div>
      </CardContent>
    </Card>
  );
}
