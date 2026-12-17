"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { PluginPageProps } from "@dvmp-org/plugin-sdk";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Filter,
  Plus,
  RefreshCw,
  Search,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import {
  formatDate,
  formatStatus,
  isOverdue,
  operations,
  priorityVariant,
  statusVariant,
  type WorkOrder,
} from "../types";

type ViewFilter = "all" | "open" | "overdue" | "completed";

export function WorkOrdersPage({ context }: PluginPageProps) {
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("normal");
  const [dueAt, setDueAt] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [view, setView] = useState<ViewFilter>("all");
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await context.api.request<WorkOrder[]>(operations.list);
      setOrders(Array.isArray(result) ? result : []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load work orders.");
    } finally {
      setLoading(false);
    }
  }, [context.api]);

  useEffect(() => { void refresh(); }, [refresh]);

  const counts = useMemo(() => ({
    open: orders.filter((order) => !["completed", "cancelled"].includes(order.status)).length,
    dueToday: orders.filter((order) => order.due_at && new Date(order.due_at).toDateString() === new Date().toDateString() && !["completed", "cancelled"].includes(order.status)).length,
    overdue: orders.filter((order) => isOverdue(order.due_at, order.status)).length,
    completed: orders.filter((order) => order.status === "completed").length,
  }), [orders]);

  const visibleOrders = useMemo(() => orders.filter((order) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [order.reference, order.title, order.description, order.place_name, order.assignee_name]
      .some((value) => value?.toLowerCase().includes(query));
    const matchesStatus = status === "all" || order.status === status;
    const matchesPriority = priorityFilter === "all" || order.priority === priorityFilter;
    const matchesView = view === "all"
      || (view === "open" && !["completed", "cancelled"].includes(order.status))
      || (view === "overdue" && isOverdue(order.due_at, order.status))
      || (view === "completed" && order.status === "completed");
    return matchesSearch && matchesStatus && matchesPriority && matchesView;
  }).sort((a, b) => {
    const overdue = Number(isOverdue(b.due_at, b.status)) - Number(isOverdue(a.due_at, a.status));
    if (overdue) return overdue;
    const priorities = ["urgent", "high", "normal", "low"];
    const priorityOrder = priorities.indexOf(a.priority) - priorities.indexOf(b.priority);
    if (priorityOrder) return priorityOrder;
    return (a.due_at ?? "9999").localeCompare(b.due_at ?? "9999");
  }), [orders, search, status, priorityFilter, view]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      await context.api.request(operations.create, {
        body: {
          title: title.trim(),
          priority,
          ...(description.trim() ? { description: description.trim() } : {}),
          ...(dueAt ? { due_at: new Date(dueAt).toISOString() } : {}),
        },
      });
      setTitle(""); setDescription(""); setPriority("normal"); setDueAt("");
      setShowCreate(false);
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create work order.");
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
        primaryAction={<Button onClick={() => setShowCreate((shown) => !shown)}><Plus className="h-4 w-4" />{showCreate ? "Close form" : "Create work order"}</Button>}
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Work order summary">
        <Metric icon={Wrench} label="Open work" value={counts.open} detail="Needs attention or action" />
        <Metric icon={CalendarClock} label="Due today" value={counts.dueToday} detail="Scheduled for today" />
        <Metric icon={AlertTriangle} label="Overdue" value={counts.overdue} detail="Past due and still open" tone="danger" />
        <Metric icon={CheckCircle2} label="Completed" value={counts.completed} detail="Closed work orders" tone="success" />
      </section>

      {showCreate ? (
        <Card>
          <CardHeader><CardTitle>Create a work order</CardTitle><p className="text-sm text-[var(--vms-ink-muted)]">Capture the issue and set an initial priority and target date.</p></CardHeader>
          <CardContent>
            <form onSubmit={create} className="grid gap-3 md:grid-cols-2" data-testid="work-order-create-form">
              <Input aria-label="Work order title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Short, specific title" maxLength={180} required />
              <select aria-label="Priority" value={priority} onChange={(event) => setPriority(event.target.value)} className="h-11 rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-sm">
                <option value="low">Low priority</option><option value="normal">Normal priority</option><option value="high">High priority</option><option value="urgent">Urgent priority</option>
              </select>
              <textarea aria-label="Work order description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the issue, expected outcome, and any safety notes" className="min-h-24 rounded-lg border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] p-3 text-sm md:col-span-2" />
              <label className="space-y-1 text-sm text-[var(--vms-ink-muted)]">Target date<input aria-label="Target date" type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} className="block h-11 w-full rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-[var(--vms-ink)]" /></label>
              <div className="flex items-end justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setShowCreate(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? "Creating…" : "Create work order"}</Button></div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><CardTitle className="flex items-center gap-2"><ClipboardList className="h-5 w-5" /> Work register</CardTitle><p className="mt-1 text-sm text-[var(--vms-ink-muted)]">Prioritized by overdue risk, urgency, and target date.</p></div>
            <Button variant="secondary" onClick={() => void refresh()} disabled={loading}><RefreshCw className="h-4 w-4" /> Refresh</Button>
          </div>
          <div className="flex flex-wrap gap-2 border-b border-[var(--vms-line)]" role="tablist" aria-label="Work order views">
            {filters.map((item) => <button key={item.key} type="button" role="tab" aria-selected={view === item.key} onClick={() => setView(item.key)} className={`border-b-2 px-3 py-2 text-sm font-semibold ${view === item.key ? "border-[var(--vms-action)] text-[var(--vms-action)]" : "border-transparent text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]"}`}>{item.label}<span className="ml-2 rounded-full bg-[var(--vms-surface-subtle)] px-2 py-0.5 text-xs">{item.count}</span></button>)}
          </div>
          <div className="grid gap-2 md:grid-cols-[minmax(240px,1fr)_190px_190px]">
            <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vms-ink-muted)]" /><Input aria-label="Search work orders" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by title, reference, Place, or owner" className="pl-9" /></div>
            <label className="relative"><Filter className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vms-ink-muted)]" /><select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 w-full rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] pl-9 pr-3 text-sm"><option value="all">All statuses</option>{["open", "assigned", "in_progress", "on_hold", "completed", "changes_requested", "cancelled"].map((value) => <option key={value} value={value}>{formatStatus(value)}</option>)}</select></label>
            <select aria-label="Filter by priority" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)} className="h-11 rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-sm"><option value="all">All priorities</option>{["urgent", "high", "normal", "low"].map((value) => <option key={value} value={value}>{formatStatus(value)}</option>)}</select>
          </div>
        </CardHeader>
        <CardContent>
          {error ? <p role="alert" className="mb-3 text-sm text-[var(--vms-danger)]">{error}</p> : null}
          {loading ? <p role="status" className="py-10 text-center text-sm text-[var(--vms-ink-muted)]">Loading Site work orders…</p> : null}
          {!loading && visibleOrders.length === 0 ? <div className="rounded-lg border border-dashed p-10 text-center"><p className="font-semibold">No matching work orders</p><p className="mt-1 text-sm text-[var(--vms-ink-muted)]">Clear a filter or create a work order to begin tracking Site work.</p></div> : null}
          {visibleOrders.length > 0 ? <div className="overflow-x-auto rounded-lg border border-[var(--vms-line)]"><table className="w-full min-w-[860px] border-collapse text-left text-sm"><thead className="bg-[var(--vms-surface-subtle)] text-xs uppercase tracking-wide text-[var(--vms-ink-muted)]"><tr><th className="px-4 py-3">Work order</th><th className="px-4 py-3">Place</th><th className="px-4 py-3">Priority</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Owner</th><th className="px-4 py-3">Target</th><th className="px-4 py-3">Tasks</th></tr></thead><tbody className="divide-y divide-[var(--vms-line)]">{visibleOrders.map((order) => {
            const total = order.task_count ?? order.tasks?.length ?? 0;
            const complete = order.completed_task_count ?? order.tasks?.filter((task) => task.status === "completed").length ?? 0;
            const overdue = isOverdue(order.due_at, order.status);
            return <tr key={order.id} className="group hover:bg-[var(--vms-surface-subtle)]" data-testid="work-order-row"><td className="px-4 py-3"><Link href={`/plugins/enfold-work-management/work-orders/${order.id}`} className="font-semibold text-[var(--vms-action)] hover:underline"><span className="block text-xs font-medium text-[var(--vms-ink-muted)]">{order.reference}</span>{order.title}</Link><p className="mt-1 max-w-sm truncate text-xs text-[var(--vms-ink-muted)]">{order.description || "No description provided"}</p></td><td className="px-4 py-3 text-[var(--vms-ink-muted)]">{order.place_name || (order.place_id ? `Place ${order.place_id.slice(0, 8)}` : "Site-wide")}</td><td className="px-4 py-3"><Badge variant={priorityVariant(order.priority)}>{formatStatus(order.priority)}</Badge></td><td className="px-4 py-3"><Badge variant={statusVariant(order.status)}>{formatStatus(order.status)}</Badge></td><td className="px-4 py-3">{order.assignee_name || (order.accountable_user_id ? `User ${order.accountable_user_id.slice(0, 8)}` : <span className="text-[var(--vms-ink-muted)]">Unassigned</span>)}</td><td className={`px-4 py-3 ${overdue ? "font-semibold text-[var(--vms-danger)]" : "text-[var(--vms-ink-muted)]"}`}>{overdue ? "Overdue · " : ""}{formatDate(order.due_at)}</td><td className="px-4 py-3">{total ? <span>{complete}/{total} done</span> : <span className="text-[var(--vms-ink-muted)]">No tasks</span>}</td></tr>;
          })}</tbody></table></div> : null}
          <p className="mt-3 text-xs text-[var(--vms-ink-muted)]">Showing {visibleOrders.length} of {orders.length} work orders</p>
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({ icon: Icon, label, value, detail, tone = "default" }: { icon: typeof Wrench; label: string; value: number; detail: string; tone?: "default" | "danger" | "success" }) {
  const colors = tone === "danger" ? "text-[var(--vms-danger)] bg-[var(--vms-danger-subtle)]" : tone === "success" ? "text-[var(--vms-success)] bg-[var(--vms-success-subtle)]" : "text-[var(--vms-action)] bg-[var(--vms-primary-subtle)]";
  return <Card><CardContent className="flex items-center gap-3 p-4"><span className={`rounded-lg p-2.5 ${colors}`}><Icon className="h-5 w-5" /></span><div><p className="text-xs font-medium text-[var(--vms-ink-muted)]">{label}</p><strong className="block text-2xl leading-7">{value}</strong><p className="text-xs text-[var(--vms-ink-muted)]">{detail}</p></div></CardContent></Card>;
}
