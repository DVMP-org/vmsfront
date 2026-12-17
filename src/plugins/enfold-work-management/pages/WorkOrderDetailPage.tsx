"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { PluginPageProps } from "@dvmp-org/plugin-sdk";
import { ArrowLeft, CalendarClock, CheckCircle2, Circle, ClipboardList, Plus, UserRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { formatDate, formatStatus, operations, priorityVariant, statusVariant, type WorkOrder, type WorkOrderTask } from "../types";
import { WorkOrderSummaryWidget } from "../widgets/WorkOrderSummaryWidget";

const taskStatuses = ["open", "in_progress", "on_hold", "completed", "cancelled"];

export function WorkOrderDetailPage({ context, params }: PluginPageProps) {
  const [order, setOrder] = useState<WorkOrder | null>(null);
  const [taskTitle, setTaskTitle] = useState("");
  const [parentTaskId, setParentTaskId] = useState("");
  const [estimatedHours, setEstimatedHours] = useState("1");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const detail = await context.api.request<WorkOrder>(operations.get, {
        pathParameters: { order_id: params.orderId },
      });
      setOrder(detail);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load this work order.");
    }
  }, [context.api, params.orderId]);

  useEffect(() => { void refresh(); }, [refresh]);

  const taskGroups = useMemo(() => {
    const tasks = order?.tasks ?? [];
    const roots = tasks.filter((task) => !task.parent_task_id);
    return roots.map((task) => ({ task, children: tasks.filter((child) => child.parent_task_id === task.id) }));
  }, [order?.tasks]);
  const completedCount = (order?.tasks ?? []).filter((task) => task.status === "completed").length;
  const progress = order?.tasks?.length ? Math.round((completedCount / order.tasks.length) * 100) : 0;

  async function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!taskTitle.trim() || saving) return;
    setSaving(true); setError(""); setMessage("");
    try {
      await context.api.request(operations.createTask, {
        pathParameters: { order_id: params.orderId },
        body: {
          title: taskTitle.trim(),
          estimated_hours: Number(estimatedHours) >= 0 ? Number(estimatedHours) : 1,
          ...(parentTaskId ? { parent_task_id: parentTaskId } : {}),
        },
      });
      setTaskTitle(""); setParentTaskId(""); setEstimatedHours("1");
      setMessage("Task added to this work order.");
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not add task.");
    } finally { setSaving(false); }
  }

  async function updateOrderStatus(nextStatus: string) {
    if (!order || saving || nextStatus === order.status) return;
    setSaving(true); setError("");
    try {
      await context.api.request(operations.updateStatus, {
        pathParameters: { order_id: order.id },
        body: { status: nextStatus },
      });
      setMessage(`Work order moved to ${formatStatus(nextStatus)}.`);
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update work order status.");
    } finally { setSaving(false); }
  }

  async function updateTaskStatus(task: WorkOrderTask, nextStatus: string) {
    if (saving || task.status === nextStatus) return;
    setSaving(true); setError(""); setMessage("");
    try {
      await context.api.request(operations.updateTaskStatus, {
        pathParameters: { order_id: params.orderId, task_id: task.id },
        body: { status: nextStatus },
      });
      setMessage(`Task moved to ${formatStatus(nextStatus)}.`);
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update task status.");
    } finally { setSaving(false); }
  }

  return (
    <div className="space-y-6 p-5 md:p-8" data-plugin-page="enfold-work-management.work-order-detail">
      <Link href="/plugins/enfold-work-management/work-orders" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--vms-action)] hover:underline"><ArrowLeft className="h-4 w-4" />Work orders</Link>
      {!order && !error ? <p role="status" className="py-8 text-center text-sm text-[var(--vms-ink-muted)]">Loading work-order detail…</p> : null}
      {error ? <p role="alert" className="rounded-lg border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] p-3 text-sm text-[var(--vms-danger)]">{error}</p> : null}
      {order ? <>
        <PageHeader
          eyebrow={`Enfold · ${order.reference} · ${context.scope.siteId ?? "Current Site"}`}
          title={order.title}
          description={order.description || "No description has been added to this work order."}
          metadata={<div className="flex flex-wrap items-center gap-2"><Badge variant={priorityVariant(order.priority)}>{formatStatus(order.priority)} priority</Badge><Badge variant={statusVariant(order.status)}>{formatStatus(order.status)}</Badge><span className="inline-flex items-center gap-1 text-sm text-[var(--vms-ink-muted)]"><CalendarClock className="h-4 w-4" />Due {formatDate(order.due_at)}</span></div>}
          primaryAction={<label className="sr-only">Update work-order status<select aria-label="Update work-order status" value={order.status} onChange={(event) => void updateOrderStatus(event.target.value)} disabled={saving} className="h-10 rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-sm"><option value={order.status}>{saving ? "Updating…" : `Status: ${formatStatus(order.status)}`}</option>{["open", "assigned", "in_progress", "on_hold", "completed", "changes_requested", "cancelled"].filter((value) => value !== order.status).map((value) => <option key={value} value={value}>{formatStatus(value)}</option>)}</select></label>}
        />
        {message ? <p role="status" className="text-sm text-[var(--vms-success)]">{message}</p> : null}
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.8fr)]">
          <div className="space-y-5">
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-4"><div><CardTitle className="flex items-center gap-2"><ClipboardList className="h-5 w-5" />Task plan</CardTitle><p className="mt-1 text-sm text-[var(--vms-ink-muted)]">Break the outcome into owned, trackable steps.</p></div><span className="text-sm font-semibold">{completedCount} / {order.tasks?.length ?? 0} complete</span></CardHeader>
              <CardContent className="space-y-4">
                {order.tasks?.length ? <>
                  <div className="flex items-center gap-3"><div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--vms-surface-subtle)]"><div className="h-full rounded-full bg-[var(--vms-success)] transition-all" style={{ width: `${progress}%` }} /></div><span className="w-10 text-right text-sm text-[var(--vms-ink-muted)]">{progress}%</span></div>
                  <div className="divide-y rounded-lg border border-[var(--vms-line)]">{taskGroups.map(({ task, children }) => <div key={task.id}>
                    <TaskRow task={task} disabled={saving} onStatusChange={(status) => void updateTaskStatus(task, status)} />
                    {children.map((child) => <div key={child.id} className="border-t border-[var(--vms-line)] bg-[var(--vms-surface-subtle)]/60 pl-8"><TaskRow task={child} disabled={saving} onStatusChange={(status) => void updateTaskStatus(child, status)} /></div>)}
                  </div>)}</div>
                </> : <p className="rounded-lg border border-dashed p-6 text-sm text-[var(--vms-ink-muted)]">No tasks yet. Add a first step to make the work actionable.</p>}
                <form onSubmit={addTask} className="grid gap-2 rounded-lg bg-[var(--vms-surface-subtle)] p-3 md:grid-cols-[minmax(180px,1fr)_180px_110px_auto]" data-testid="work-order-task-form">
                  <Input aria-label="Task title" value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} placeholder="Add a task or work step" maxLength={180} required />
                  <select aria-label="Parent task" value={parentTaskId} onChange={(event) => setParentTaskId(event.target.value)} className="h-11 rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-sm"><option value="">Top-level task</option>{(order.tasks ?? []).filter((task) => !task.parent_task_id).map((task) => <option key={task.id} value={task.id}>Subtask of {task.title}</option>)}</select>
                  <Input aria-label="Estimated hours" type="number" min="0" step="0.25" value={estimatedHours} onChange={(event) => setEstimatedHours(event.target.value)} />
                  <Button type="submit" disabled={saving}><Plus className="h-4 w-4" />Add task</Button>
                </form>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Activity and accountability</CardTitle><p className="text-sm text-[var(--vms-ink-muted)]">Recent changes recorded for this work order.</p></CardHeader>
              <CardContent>{order.events?.length ? <ol className="space-y-4">{order.events.map((event) => <li key={event.id} className="flex gap-3"><span className="mt-0.5 rounded-full bg-[var(--vms-primary-subtle)] p-2 text-[var(--vms-action)]"><CheckCircle2 className="h-4 w-4" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap justify-between gap-2"><strong className="text-sm">{eventLabel(event.event_type, event.details)}</strong><time className="text-xs text-[var(--vms-ink-muted)]">{formatDate(event.occurred_at)}</time></div><p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">Actor {shortId(event.actor_user_id)}</p></div></li>)}</ol> : <p className="text-sm text-[var(--vms-ink-muted)]">New work-order activity will appear here as the team updates the work.</p>}</CardContent>
            </Card>
          </div>
          <aside className="space-y-4">
            <div data-plugin-widget-slot="site.work_order.summary"><WorkOrderSummaryWidget context={context} /></div>
            <Card><CardHeader><CardTitle>Work order details</CardTitle></CardHeader><CardContent className="space-y-4 text-sm">
              <DetailField label="Place" value={order.place_name || (order.place_id ? `Place ${shortId(order.place_id)}` : "Site-wide work")} />
              <DetailField label="Priority" value={<Badge variant={priorityVariant(order.priority)}>{formatStatus(order.priority)}</Badge>} />
              <DetailField label="Status" value={<Badge variant={statusVariant(order.status)}>{formatStatus(order.status)}</Badge>} />
              <DetailField label="Target date" value={formatDate(order.due_at)} />
              <div className="border-t border-[var(--vms-line)] pt-3"><p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--vms-ink-muted)]"><UserRound className="h-4 w-4" />Active assignments</p>{order.assignments?.filter((assignment) => !assignment.revoked_at).length ? <ul className="space-y-2">{order.assignments.filter((assignment) => !assignment.revoked_at).map((assignment) => <li key={assignment.id} className="flex items-center justify-between gap-2"><span>{formatStatus(assignment.assignment_role)}</span><span className="font-mono text-xs text-[var(--vms-ink-muted)]">{shortId(assignment.user_id)}</span></li>)}</ul> : <p className="text-[var(--vms-ink-muted)]">No active assignments</p>}</div>
            </CardContent></Card>
          </aside>
        </div>
      </> : null}
    </div>
  );
}

function TaskRow({ task, disabled, onStatusChange }: { task: WorkOrderTask; disabled: boolean; onStatusChange: (status: string) => void }) {
  const completed = task.status === "completed";
  return <div className="flex items-start gap-3 p-3"><span className={`mt-1 ${completed ? "text-[var(--vms-success)]" : "text-[var(--vms-ink-muted)]"}`}>{completed ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}</span><div className="min-w-0 flex-1"><strong className={`block text-sm ${completed ? "text-[var(--vms-ink-muted)] line-through" : ""}`}>{task.title}</strong>{task.description ? <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">{task.description}</p> : null}<div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--vms-ink-muted)]"><span>{task.assignee_name || "Unassigned"}</span>{task.due_at ? <span>Due {formatDate(task.due_at)}</span> : null}{task.estimated_hours != null ? <span>{task.estimated_hours}h estimate</span> : null}</div></div><select aria-label={`Status for ${task.title}`} value={task.status} disabled={disabled} onChange={(event) => onStatusChange(event.target.value)} className="max-w-36 rounded-md border border-[var(--vms-line)] bg-[var(--vms-surface)] px-2 py-1.5 text-xs"><option value={task.status}>{formatStatus(task.status)}</option>{taskStatuses.filter((status) => status !== task.status).map((status) => <option key={status} value={status}>{formatStatus(status)}</option>)}</select></div>;
}

function DetailField({ label, value }: { label: string; value: ReactNode }) { return <div><p className="text-xs font-medium text-[var(--vms-ink-muted)]">{label}</p><div className="mt-1">{value}</div></div>; }
function shortId(value: string) { return value.length > 12 ? value.slice(0, 8) : value; }
function eventLabel(type: string, details?: Record<string, unknown> | null) {
  if (type.endsWith("status_changed")) return `Status changed${details?.to ? ` to ${formatStatus(String(details.to))}` : ""}`;
  return formatStatus(type.replaceAll(".", " "));
}
