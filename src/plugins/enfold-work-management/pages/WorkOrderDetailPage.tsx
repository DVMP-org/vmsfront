"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { PluginPageProps } from "@dvmp-org/plugin-sdk";
import { ArrowLeft, CheckCircle2, ClipboardList, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { formatStatus, operations, type WorkOrder } from "../types";
import { WorkOrderSummaryWidget } from "../widgets/WorkOrderSummaryWidget";

export function WorkOrderDetailPage({ context, params }: PluginPageProps) {
  const [order, setOrder] = useState<WorkOrder | null>(null);
  const [taskTitle, setTaskTitle] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const orders = await context.api.request<WorkOrder[]>(operations.list);
      setOrder(
        (Array.isArray(orders) ? orders : []).find(
          (item) => item.id === params.orderId,
        ) ?? null,
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not load this work order.",
      );
    }
  }, [context.api, params.orderId]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!taskTitle.trim() || saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await context.api.request(operations.createTask, {
        pathParameters: { order_id: params.orderId },
        body: { title: taskTitle.trim(), estimated_hours: 1 },
      });
      setTaskTitle("");
      setMessage("Task added to this work order.");
      await refresh();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not add task.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="space-y-6 p-5 md:p-8"
      data-plugin-page="enfold-work-management.work-order-detail"
    >
      <Link
        href="/plugins/enfold-work-management/work-orders"
        className="inline-flex items-center gap-2 text-sm text-[var(--vms-primary)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to work orders
      </Link>
      <PageHeader
        eyebrow="Enfold · Work order"
        title={order?.title ?? "Loading work order…"}
        description={
          order
            ? `${order.reference} · ${context.scope.siteId ?? "Current Site"}`
            : "Loading Site work and accountability details."
        }
      />
      {error ? (
        <p role="alert" className="text-sm text-[var(--vms-danger)]">
          {error}
        </p>
      ) : null}
      {order ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5" /> Tasks and accountability
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {order.tasks?.length ? (
                <ul className="divide-y rounded-lg border">
                  {order.tasks.map((task) => (
                    <li
                      key={task.id}
                      className="flex items-center justify-between gap-3 p-3"
                    >
                      <span className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-[var(--vms-success)]" />
                        {task.title}
                      </span>
                      <span className="text-sm text-[var(--vms-ink-muted)]">
                        {task.assignee_name || "Unassigned"}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-lg border border-dashed p-5 text-sm text-[var(--vms-ink-muted)]">
                  No tasks yet. Add the first task to break this work down.
                </p>
              )}
              <form
                onSubmit={addTask}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <Input
                  aria-label="Task title"
                  value={taskTitle}
                  onChange={(event) => setTaskTitle(event.target.value)}
                  placeholder="Task description"
                  maxLength={180}
                  required
                />
                <Button type="submit" disabled={saving}>
                  <Plus className="mr-2 h-4 w-4" />
                  {saving ? "Adding…" : "Add task"}
                </Button>
              </form>
              {message ? (
                <p role="status" className="text-sm text-[var(--vms-success)]">
                  {message}
                </p>
              ) : null}
            </CardContent>
          </Card>
          <div className="space-y-4">
            <div data-plugin-widget-slot="site.work_order.summary">
              <WorkOrderSummaryWidget context={context} />
            </div>
            <Card>
              <CardHeader>
                <CardTitle>Work order details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div>
                  <p className="text-[var(--vms-ink-muted)]">Status</p>
                  <Badge>{formatStatus(order.status)}</Badge>
                </div>
                <div>
                  <p className="text-[var(--vms-ink-muted)]">Priority</p>
                  <Badge>{formatStatus(order.priority)}</Badge>
                </div>
                <div>
                  <p className="text-[var(--vms-ink-muted)]">Place</p>
                  <p>{order.place_name || "Site-wide work"}</p>
                </div>
                <div>
                  <p className="text-[var(--vms-ink-muted)]">Owner</p>
                  <p>{order.assignee_name || "Unassigned"}</p>
                </div>
                {order.description ? (
                  <div>
                    <p className="text-[var(--vms-ink-muted)]">Description</p>
                    <p>{order.description}</p>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}
