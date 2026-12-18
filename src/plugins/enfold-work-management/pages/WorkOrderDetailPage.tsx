"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { PluginPageProps } from "@dvmp-org/plugin-sdk";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Circle,
  ClipboardList,
  Pencil,
  Plus,
  Trash2,
  UserRound,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { useConfirmAction } from "@/components/ui/useConfirmAction";
import { formatDateTime, toDateTimeInputValue } from "@/lib/datetime";
import {
  ASSIGNMENT_ROLES,
  errorMessage,
  eventLabel,
  formatDate,
  formatStatus,
  operations,
  PRIORITIES,
  priorityVariant,
  statusVariant,
  TASK_STATUSES,
  WORK_ORDER_STATUSES,
  type AssignableWorker,
  type WorkOrder,
  type WorkOrderPlace,
  type WorkOrderTask,
} from "../types";
import { WorkOrderSummaryWidget } from "../widgets/WorkOrderSummaryWidget";

type TaskDrawerState =
  | { mode: "create" }
  | { mode: "edit"; task: WorkOrderTask };

export function WorkOrderDetailPage({ context, params }: PluginPageProps) {
  const [order, setOrder] = useState<WorkOrder | null>(null);
  const [places, setPlaces] = useState<WorkOrderPlace[]>([]);
  const [workers, setWorkers] = useState<AssignableWorker[]>([]);
  const [workersError, setWorkersError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsForm, setDetailsForm] = useState({
    title: "",
    description: "",
    place_id: "",
    priority: "normal",
    due_at: "",
  });

  const [taskDrawer, setTaskDrawer] = useState<TaskDrawerState | null>(null);
  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    parent_task_id: "",
    due_at: "",
    estimated_hours: "1",
    status: "open",
  });

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({
    user_id: "",
    assignment_role: "assignee",
    task_id: "",
    allocated_hours: "",
  });
  const { confirmAction, confirmationDialog } = useConfirmAction();

  const refresh = useCallback(async () => {
    try {
      const detail = await context.api.request<WorkOrder>(operations.get, {
        pathParameters: { order_id: params.orderId },
      });
      setOrder(detail);
      setError("");
    } catch (reason) {
      setError(errorMessage(reason, "Could not load this work order."));
    } finally {
      setLoading(false);
    }
  }, [context.api, params.orderId]);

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

  const taskGroups = useMemo(() => {
    const tasks = order?.tasks ?? [];
    const roots = tasks.filter((task) => !task.parent_task_id);
    return roots.map((task) => ({
      task,
      children: tasks.filter((child) => child.parent_task_id === task.id),
    }));
  }, [order?.tasks]);
  const completedCount = (order?.tasks ?? []).filter((task) => task.status === "completed").length;
  const progress = order?.tasks?.length
    ? Math.round((completedCount / order.tasks.length) * 100)
    : 0;
  const activeAssignments = (order?.assignments ?? []).filter(
    (assignment) => !assignment.revoked_at,
  );
  const revokedAssignments = (order?.assignments ?? []).filter(
    (assignment) => Boolean(assignment.revoked_at),
  );
  const rootTasks = (order?.tasks ?? []).filter((task) => !task.parent_task_id);

  async function requestUpdate(body: Record<string, unknown>, message: string) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await context.api.request(operations.update, {
        pathParameters: { order_id: params.orderId },
        body,
      });
      setNotice(message);
      await refresh();
    } catch (reason) {
      const detail = errorMessage(reason, "Could not update work order.");
      setError(detail);
      throw new Error(detail);
    } finally {
      setSaving(false);
    }
  }

  async function updateOrderStatus(nextStatus: string) {
    if (!order || saving || nextStatus === order.status) return;
    const message = `Work order moved to ${formatStatus(nextStatus)}.`;
    if (["completed", "cancelled"].includes(nextStatus)) {
      confirmAction({
        title:
          nextStatus === "completed"
            ? "Mark this work order complete?"
            : "Cancel this work order?",
        description:
          nextStatus === "completed"
            ? "Completed work leaves the open register. The full activity history stays recorded."
            : "Cancelled work stays in the register and history. It can still be reopened later.",
        confirmLabel: nextStatus === "completed" ? "Mark complete" : "Cancel work order",
        onConfirm: () => requestUpdate({ status: nextStatus }, message),
      });
      return;
    }
    try {
      await requestUpdate({ status: nextStatus }, message);
    } catch {
      // The page-level alert already explains the failure.
    }
  }

  async function updateTaskStatus(task: WorkOrderTask, nextStatus: string) {
    if (saving || task.status === nextStatus) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await context.api.request(operations.updateTask, {
        pathParameters: { order_id: params.orderId, task_id: task.id },
        body: { status: nextStatus },
      });
      setNotice(`Task moved to ${formatStatus(nextStatus)}.`);
      await refresh();
    } catch (reason) {
      setError(errorMessage(reason, "Could not update task status."));
    } finally {
      setSaving(false);
    }
  }

  function openDetails() {
    if (!order) return;
    setDetailsForm({
      title: order.title,
      description: order.description ?? "",
      place_id: order.place_id ?? "",
      priority: order.priority,
      due_at: toDateTimeInputValue(order.due_at),
    });
    setFormError("");
    setDetailsOpen(true);
  }

  async function saveDetails() {
    if (!detailsForm.title.trim() || saving) return;
    setFormError("");
    const body: Record<string, unknown> = {
      title: detailsForm.title.trim(),
      description: detailsForm.description.trim(),
      priority: detailsForm.priority,
    };
    if (detailsForm.place_id) body.place_id = detailsForm.place_id;
    if (detailsForm.due_at) body.due_at = new Date(detailsForm.due_at).toISOString();
    try {
      await requestUpdate(body, "Work order updated.");
      setDetailsOpen(false);
    } catch (reason) {
      setFormError(errorMessage(reason, "Could not update work order."));
    }
  }

  function openTaskDrawer(next: TaskDrawerState) {
    setFormError("");
    if (next.mode === "create") {
      setTaskForm({
        title: "",
        description: "",
        parent_task_id: "",
        due_at: "",
        estimated_hours: "1",
        status: "open",
      });
    } else {
      setTaskForm({
        title: next.task.title,
        description: next.task.description ?? "",
        parent_task_id: next.task.parent_task_id ?? "",
        due_at: toDateTimeInputValue(next.task.due_at),
        estimated_hours:
          next.task.estimated_hours != null ? String(next.task.estimated_hours) : "",
        status: next.task.status,
      });
    }
    setTaskDrawer(next);
  }

  async function saveTask() {
    if (!taskForm.title.trim() || saving || !taskDrawer) return;
    setSaving(true);
    setFormError("");
    setNotice("");
    const hours =
      taskForm.estimated_hours.trim() !== ""
        ? Number(taskForm.estimated_hours)
        : undefined;
    try {
      if (taskDrawer.mode === "create") {
        await context.api.request(operations.createTask, {
          pathParameters: { order_id: params.orderId },
          body: {
            title: taskForm.title.trim(),
            ...(taskForm.description.trim()
              ? { description: taskForm.description.trim() }
              : {}),
            ...(taskForm.parent_task_id
              ? { parent_task_id: taskForm.parent_task_id }
              : {}),
            ...(taskForm.due_at
              ? { due_at: new Date(taskForm.due_at).toISOString() }
              : {}),
            ...(hours !== undefined && Number.isFinite(hours)
              ? { estimated_hours: hours }
              : {}),
          },
        });
        setNotice("Task added to this work order.");
      } else {
        await context.api.request(operations.updateTask, {
          pathParameters: {
            order_id: params.orderId,
            task_id: taskDrawer.task.id,
          },
          body: {
            title: taskForm.title.trim(),
            description: taskForm.description.trim(),
            status: taskForm.status,
            ...(taskForm.parent_task_id
              ? { parent_task_id: taskForm.parent_task_id }
              : {}),
            ...(taskForm.due_at
              ? { due_at: new Date(taskForm.due_at).toISOString() }
              : {}),
            ...(hours !== undefined && Number.isFinite(hours)
              ? { estimated_hours: hours }
              : {}),
          },
        });
        setNotice("Task updated.");
      }
      setTaskDrawer(null);
      await refresh();
    } catch (reason) {
      setFormError(errorMessage(reason, "Could not save task."));
    } finally {
      setSaving(false);
    }
  }

  function deleteTask(task: WorkOrderTask) {
    confirmAction({
      title: "Delete this task?",
      description: `"${task.title}" will be removed from the task plan. The work order and its other history stay in place.`,
      confirmLabel: "Delete task",
      onConfirm: async () => {
        await context.api.request(operations.deleteTask, {
          pathParameters: { order_id: params.orderId, task_id: task.id },
        });
        setNotice("Task deleted.");
        await refresh();
      },
    });
  }

  async function openAssign() {
    setAssignForm({
      user_id: "",
      assignment_role: "assignee",
      task_id: "",
      allocated_hours: "",
    });
    setFormError("");
    setWorkersError("");
    setAssignOpen(true);
    try {
      const result = await context.api.request<AssignableWorker[]>(
        operations.assignableWorkers,
      );
      setWorkers(Array.isArray(result) ? result : []);
    } catch (reason) {
      setWorkers([]);
      setWorkersError(errorMessage(reason, "Could not load Site workers."));
    }
  }

  async function saveAssignment() {
    if (!assignForm.user_id || saving) return;
    setSaving(true);
    setFormError("");
    setNotice("");
    const hours =
      assignForm.allocated_hours.trim() !== ""
        ? Number(assignForm.allocated_hours)
        : undefined;
    try {
      await context.api.request(operations.assign, {
        pathParameters: { order_id: params.orderId },
        body: {
          user_id: assignForm.user_id,
          assignment_role: assignForm.assignment_role,
          ...(assignForm.task_id ? { task_id: assignForm.task_id } : {}),
          ...(hours !== undefined && Number.isFinite(hours)
            ? { allocated_hours: hours }
            : {}),
        },
      });
      setAssignOpen(false);
      setNotice("Worker assigned.");
      await refresh();
    } catch (reason) {
      setFormError(errorMessage(reason, "Could not assign worker."));
    } finally {
      setSaving(false);
    }
  }

  function revokeAssignment(assignmentId: string, name: string) {
    confirmAction({
      title: "Revoke this assignment?",
      description: `${name} will lose access through this assignment. The record stays in the history.`,
      confirmLabel: "Revoke assignment",
      onConfirm: async () => {
        await context.api.request(operations.revokeAssignment, {
          pathParameters: {
            order_id: params.orderId,
            assignment_id: assignmentId,
          },
          body: { reason: "Removed from work order" },
        });
        setNotice("Assignment revoked.");
        await refresh();
      },
    });
  }

  return (
    <div className="space-y-6 p-5 md:p-8" data-plugin-page="enfold-work-management.work-order-detail">
      <Link
        href="/plugins/enfold-work-management/work-orders"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--vms-action)] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Work orders
      </Link>
      {loading && !order && !error ? (
        <p role="status" className="py-8 text-center text-sm text-[var(--vms-ink-muted)]">
          Loading work-order detail…
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-lg border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] p-3 text-sm text-[var(--vms-danger)]">
          {error}
        </p>
      ) : null}
      {order ? (
        <>
          <PageHeader
            eyebrow={`Enfold · ${order.reference} · ${context.scope.siteId ?? "Current Site"}`}
            title={order.title}
            description={order.description || "No description has been added to this work order."}
            metadata={
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={priorityVariant(order.priority)}>
                  {formatStatus(order.priority)} priority
                </Badge>
                <Badge variant={statusVariant(order.status)}>
                  {formatStatus(order.status)}
                </Badge>
                <span className="inline-flex items-center gap-1 text-sm text-[var(--vms-ink-muted)]">
                  <CalendarClock className="h-4 w-4" aria-hidden />
                  Due {formatDate(order.due_at)}
                </span>
              </div>
            }
            primaryAction={
              <div className="flex flex-wrap items-end gap-2">
                <Button variant="secondary" onClick={openDetails}>
                  <Pencil className="h-4 w-4" aria-hidden />
                  Edit work order
                </Button>
                <label className="sr-only">
                  Update work-order status
                  <select
                    aria-label="Update work-order status"
                    value={order.status}
                    onChange={(event) => void updateOrderStatus(event.target.value)}
                    disabled={saving}
                    className="h-10 rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] px-3 text-sm"
                  >
                    <option value={order.status}>
                      {saving ? "Updating…" : `Status: ${formatStatus(order.status)}`}
                    </option>
                    {WORK_ORDER_STATUSES.filter((value) => value !== order.status).map((value) => (
                      <option key={value} value={value}>{formatStatus(value)}</option>
                    ))}
                  </select>
                </label>
              </div>
            }
          />
          {notice ? (
            <p role="status" className="text-sm text-[var(--vms-success)]">{notice}</p>
          ) : null}
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.8fr)]">
            <div className="space-y-5">
              <Card>
                <CardHeader className="flex-row flex-wrap items-center justify-between gap-4">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <ClipboardList className="h-5 w-5" aria-hidden /> Task plan
                    </CardTitle>
                    <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                      Break the outcome into owned, trackable steps.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold">
                      {completedCount} / {order.tasks?.length ?? 0} complete
                    </span>
                    <Button size="sm" onClick={() => openTaskDrawer({ mode: "create" })}>
                      <Plus className="h-4 w-4" aria-hidden /> Add task
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {order.tasks?.length ? (
                    <>
                      <div className="flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--vms-surface-subtle)]">
                          <div
                            className="h-full rounded-full bg-[var(--vms-success)] transition-all"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <span className="w-10 text-right text-sm text-[var(--vms-ink-muted)]">
                          {progress}%
                        </span>
                      </div>
                      <div className="divide-y rounded-lg border border-[var(--vms-line)]">
                        {taskGroups.map(({ task, children }) => (
                          <div key={task.id}>
                            <TaskRow
                              task={task}
                              disabled={saving}
                              onStatusChange={(status) => void updateTaskStatus(task, status)}
                              onEdit={() => openTaskDrawer({ mode: "edit", task })}
                              onDelete={() => deleteTask(task)}
                            />
                            {children.map((child) => (
                              <div
                                key={child.id}
                                className="border-t border-[var(--vms-line)] bg-[var(--vms-surface-subtle)]/60 pl-8"
                              >
                                <TaskRow
                                  task={child}
                                  disabled={saving}
                                  onStatusChange={(status) => void updateTaskStatus(child, status)}
                                  onEdit={() => openTaskDrawer({ mode: "edit", task: child })}
                                  onDelete={() => deleteTask(child)}
                                />
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="rounded-lg border border-dashed p-6 text-sm text-[var(--vms-ink-muted)]">
                      No tasks yet. Add a first step to make the work actionable.
                    </p>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Activity and accountability</CardTitle>
                  <p className="text-sm text-[var(--vms-ink-muted)]">
                    Recent changes recorded for this work order.
                  </p>
                </CardHeader>
                <CardContent>
                  {order.events?.length ? (
                    <ol className="space-y-4">
                      {order.events.map((event) => (
                        <li key={event.id} className="flex gap-3">
                          <span className="mt-0.5 rounded-full bg-[var(--vms-primary-subtle)] p-2 text-[var(--vms-action)]">
                            <CheckCircle2 className="h-4 w-4" aria-hidden />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap justify-between gap-2">
                              <strong className="text-sm">
                                {eventLabel(event.event_type, event.details)}
                              </strong>
                              <time className="text-xs text-[var(--vms-ink-muted)]">
                                {formatDateTime(event.occurred_at)}
                              </time>
                            </div>
                            <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                              {event.actor_name || `Actor ${shortId(event.actor_user_id)}`}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-sm text-[var(--vms-ink-muted)]">
                      New work-order activity will appear here as the team updates the work.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
            <aside className="space-y-4">
              <div data-plugin-widget-slot="site.work_order.summary">
                <WorkOrderSummaryWidget context={context} />
              </div>
              <Card>
                <CardHeader className="flex-row items-center justify-between gap-2">
                  <CardTitle>Work order details</CardTitle>
                  <Button variant="ghost" size="sm" onClick={openDetails}>
                    <Pencil className="h-4 w-4" aria-hidden /> Edit
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <DetailField
                    label="Place"
                    value={
                      order.place_name ||
                      (order.place_id ? `Place ${shortId(order.place_id)}` : "Site-wide work")
                    }
                  />
                  <DetailField
                    label="Priority"
                    value={
                      <Badge variant={priorityVariant(order.priority)}>
                        {formatStatus(order.priority)}
                      </Badge>
                    }
                  />
                  <DetailField
                    label="Status"
                    value={
                      <Badge variant={statusVariant(order.status)}>
                        {formatStatus(order.status)}
                      </Badge>
                    }
                  />
                  <DetailField label="Target date" value={formatDate(order.due_at)} />
                  <DetailField
                    label="Accountable"
                    value={
                      order.assignee_name ||
                      (order.accountable_user_id
                        ? `User ${shortId(order.accountable_user_id)}`
                        : "Not assigned yet")
                    }
                  />
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <UserRound className="h-4 w-4" aria-hidden /> Assignments
                    </CardTitle>
                    <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                      Active owners and their scope for this work.
                    </p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => void openAssign()}>
                    <Plus className="h-4 w-4" aria-hidden /> Assign
                  </Button>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {activeAssignments.length ? (
                    <ul className="space-y-2">
                      {activeAssignments.map((assignment) => {
                        const name =
                          assignment.user_name || `User ${shortId(assignment.user_id)}`;
                        const task = order.tasks?.find((item) => item.id === assignment.task_id);
                        return (
                          <li
                            key={assignment.id}
                            className="rounded-lg border border-[var(--vms-line)] p-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <strong className="block truncate">{name}</strong>
                                <span className="mt-0.5 block text-xs text-[var(--vms-ink-muted)]">
                                  {formatStatus(assignment.assignment_role)}
                                  {task ? ` · ${task.title}` : " · Whole work order"}
                                  {assignment.allocated_hours != null
                                    ? ` · ${assignment.allocated_hours}h`
                                    : ""}
                                </span>
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => revokeAssignment(assignment.id, name)}
                              >
                                Revoke
                              </Button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="text-[var(--vms-ink-muted)]">No active assignments</p>
                  )}
                  {revokedAssignments.length ? (
                    <details className="text-xs text-[var(--vms-ink-muted)]">
                      <summary className="cursor-pointer font-semibold">
                        {revokedAssignments.length} revoked assignment
                        {revokedAssignments.length === 1 ? "" : "s"}
                      </summary>
                      <ul className="mt-2 space-y-1">
                        {revokedAssignments.map((assignment) => (
                          <li key={assignment.id}>
                            {assignment.user_name || `User ${shortId(assignment.user_id)}`} ·{" "}
                            {formatStatus(assignment.assignment_role)}
                            {assignment.revocation_reason
                              ? ` · ${assignment.revocation_reason}`
                              : ""}
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </CardContent>
              </Card>
            </aside>
          </div>
        </>
      ) : null}

      <FormDrawer
        isOpen={detailsOpen}
        onClose={() => !saving && setDetailsOpen(false)}
        title="Edit work order"
        description="Update the job description, priority, Place and target date."
        onSubmit={(event) => {
          event.preventDefault();
          void saveDetails();
        }}
        submitLabel="Save changes"
        isSubmitting={saving}
        canSubmit={detailsForm.title.trim().length > 0}
        error={formError}
      >
        <Field id="detail-title" label="Title" required>
          {(control) => (
            <input
              {...control}
              className={fieldControlClassName}
              value={detailsForm.title}
              onChange={(event) =>
                setDetailsForm((current) => ({ ...current, title: event.target.value }))
              }
              maxLength={180}
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="detail-priority" label="Priority">
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={detailsForm.priority}
                onChange={(event) =>
                  setDetailsForm((current) => ({ ...current, priority: event.target.value }))
                }
              >
                {PRIORITIES.map((value) => (
                  <option key={value} value={value}>{formatStatus(value)}</option>
                ))}
              </select>
            )}
          </Field>
          <Field id="detail-due" label="Target date">
            {(control) => (
              <input
                {...control}
                type="datetime-local"
                className={fieldControlClassName}
                value={detailsForm.due_at}
                onChange={(event) =>
                  setDetailsForm((current) => ({ ...current, due_at: event.target.value }))
                }
              />
            )}
          </Field>
        </div>
        <Field id="detail-place" label="Place">
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={detailsForm.place_id}
              onChange={(event) =>
                setDetailsForm((current) => ({ ...current, place_id: event.target.value }))
              }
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
        <Field id="detail-description" label="Description">
          {(control) => (
            <textarea
              {...control}
              className={`${fieldControlClassName} min-h-28`}
              value={detailsForm.description}
              onChange={(event) =>
                setDetailsForm((current) => ({ ...current, description: event.target.value }))
              }
            />
          )}
        </Field>
      </FormDrawer>

      <FormDrawer
        isOpen={Boolean(taskDrawer)}
        onClose={() => !saving && setTaskDrawer(null)}
        title={taskDrawer?.mode === "edit" ? "Edit task" : "Add task"}
        description="Keep the step specific, owned and easy to verify on site."
        onSubmit={(event) => {
          event.preventDefault();
          void saveTask();
        }}
        submitLabel={taskDrawer?.mode === "edit" ? "Save task" : "Add task"}
        isSubmitting={saving}
        canSubmit={taskForm.title.trim().length > 0}
        error={formError}
      >
        <Field id="task-title" label="Task title" required>
          {(control) => (
            <input
              {...control}
              className={fieldControlClassName}
              value={taskForm.title}
              onChange={(event) =>
                setTaskForm((current) => ({ ...current, title: event.target.value }))
              }
              placeholder="e.g. Inspect lift controller"
              maxLength={180}
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="task-parent" label="Parent task">
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={taskForm.parent_task_id}
                onChange={(event) =>
                  setTaskForm((current) => ({
                    ...current,
                    parent_task_id: event.target.value,
                  }))
                }
              >
                <option value="">Top-level task</option>
                {rootTasks
                  .filter(
                    (task) =>
                      task.id !==
                      (taskDrawer?.mode === "edit" ? taskDrawer.task.id : undefined),
                  )
                  .map((task) => (
                    <option key={task.id} value={task.id}>Subtask of {task.title}</option>
                  ))}
              </select>
            )}
          </Field>
          <Field id="task-hours" label="Estimated hours">
            {(control) => (
              <input
                {...control}
                type="number"
                min="0"
                step="0.25"
                className={fieldControlClassName}
                value={taskForm.estimated_hours}
                onChange={(event) =>
                  setTaskForm((current) => ({
                    ...current,
                    estimated_hours: event.target.value,
                  }))
                }
              />
            )}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="task-due" label="Due date">
            {(control) => (
              <input
                {...control}
                type="datetime-local"
                className={fieldControlClassName}
                value={taskForm.due_at}
                onChange={(event) =>
                  setTaskForm((current) => ({ ...current, due_at: event.target.value }))
                }
              />
            )}
          </Field>
          {taskDrawer?.mode === "edit" ? (
            <Field id="task-status" label="Status">
              {(control) => (
                <select
                  {...control}
                  className={fieldControlClassName}
                  value={taskForm.status}
                  onChange={(event) =>
                    setTaskForm((current) => ({ ...current, status: event.target.value }))
                  }
                >
                  {TASK_STATUSES.map((value) => (
                    <option key={value} value={value}>{formatStatus(value)}</option>
                  ))}
                </select>
              )}
            </Field>
          ) : null}
        </div>
        <Field id="task-description" label="Description">
          {(control) => (
            <textarea
              {...control}
              className={`${fieldControlClassName} min-h-24`}
              value={taskForm.description}
              onChange={(event) =>
                setTaskForm((current) => ({ ...current, description: event.target.value }))
              }
            />
          )}
        </Field>
      </FormDrawer>

      <FormDrawer
        isOpen={assignOpen}
        onClose={() => !saving && setAssignOpen(false)}
        title="Assign worker"
        description="Give a Site worker accountability for the whole order or one task."
        onSubmit={(event) => {
          event.preventDefault();
          void saveAssignment();
        }}
        submitLabel="Assign worker"
        isSubmitting={saving}
        canSubmit={assignForm.user_id.length > 0}
        error={formError || (!workers.length && workersError ? workersError : "")}
        footerNote="Adding a new lead manager replaces the current lead and records the hand-over."
      >
        <Field id="assign-worker" label="Worker" required>
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={assignForm.user_id}
              onChange={(event) =>
                setAssignForm((current) => ({ ...current, user_id: event.target.value }))
              }
            >
              <option value="">Select a Site worker</option>
              {workers.map((worker) => (
                <option key={worker.id} value={worker.id}>
                  {worker.display_name} · {formatStatus(worker.role)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="assign-role" label="Role" required>
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={assignForm.assignment_role}
                onChange={(event) =>
                  setAssignForm((current) => ({
                    ...current,
                    assignment_role: event.target.value,
                  }))
                }
              >
                {ASSIGNMENT_ROLES.map((value) => (
                  <option key={value} value={value}>{formatStatus(value)}</option>
                ))}
              </select>
            )}
          </Field>
          <Field id="assign-hours" label="Allocated hours">
            {(control) => (
              <input
                {...control}
                type="number"
                min="0"
                step="0.25"
                className={fieldControlClassName}
                value={assignForm.allocated_hours}
                onChange={(event) =>
                  setAssignForm((current) => ({
                    ...current,
                    allocated_hours: event.target.value,
                  }))
                }
              />
            )}
          </Field>
        </div>
        <Field id="assign-task" label="Scope">
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={assignForm.task_id}
              onChange={(event) =>
                setAssignForm((current) => ({ ...current, task_id: event.target.value }))
              }
            >
              <option value="">Whole work order</option>
              {(order?.tasks ?? []).map((task) => (
                <option key={task.id} value={task.id}>{task.title}</option>
              ))}
            </select>
          )}
        </Field>
      </FormDrawer>
      {confirmationDialog}
    </div>
  );
}

function TaskRow({
  task,
  disabled,
  onStatusChange,
  onEdit,
  onDelete,
}: {
  task: WorkOrderTask;
  disabled: boolean;
  onStatusChange: (status: string) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const completed = task.status === "completed";
  return (
    <div className="flex items-start gap-3 p-3">
      <span
        className={`mt-1 ${completed ? "text-[var(--vms-success)]" : "text-[var(--vms-ink-muted)]"}`}
      >
        {completed ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <Circle className="h-4 w-4" aria-hidden />}
      </span>
      <div className="min-w-0 flex-1">
        <strong className={`block text-sm ${completed ? "text-[var(--vms-ink-muted)] line-through" : ""}`}>
          {task.title}
        </strong>
        {task.description ? (
          <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">{task.description}</p>
        ) : null}
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--vms-ink-muted)]">
          <span>{task.assignee_name || "Unassigned"}</span>
          {task.due_at ? <span>Due {formatDateTime(task.due_at)}</span> : null}
          {task.estimated_hours != null ? (
            <span>{task.estimated_hours}h estimate</span>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <select
          aria-label={`Status for ${task.title}`}
          value={task.status}
          disabled={disabled}
          onChange={(event) => onStatusChange(event.target.value)}
          className="max-w-36 rounded-md border border-[var(--vms-line)] bg-[var(--vms-surface)] px-2 py-1.5 text-xs"
        >
          <option value={task.status}>{formatStatus(task.status)}</option>
          {TASK_STATUSES.filter((status) => status !== task.status).map((status) => (
            <option key={status} value={status}>{formatStatus(status)}</option>
          ))}
        </select>
        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${task.title}`} onClick={onEdit}>
          <Pencil className="h-3.5 w-3.5" aria-hidden />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={`Delete ${task.title}`} onClick={onDelete}>
          <Trash2 className="h-3.5 w-3.5" aria-hidden />
        </Button>
      </div>
    </div>
  );
}

function DetailField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium text-[var(--vms-ink-muted)]">{label}</p>
      <div className="mt-1">{value}</div>
    </div>
  );
}

function shortId(value: string) {
  return value.length > 12 ? value.slice(0, 8) : value;
}
