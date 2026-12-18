"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { PluginWidgetProps } from "@dvmp-org/plugin-sdk";
import { ArrowRight, CalendarClock, ClipboardList, UserRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import {
  errorMessage,
  formatDate,
  formatStatus,
  isOverdue,
  operations,
  priorityVariant,
  statusVariant,
  type WorkOrder,
} from "../types";

export function WorkOrdersWidget({ context, title = "Work order attention" }: PluginWidgetProps & { title?: string }) {
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    context.api.request<WorkOrder[]>(operations.list)
      .then((result) => { if (active) setOrders(Array.isArray(result) ? result : []); })
      .catch((reason: unknown) => { if (active) setError(errorMessage(reason, "Work orders are unavailable.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [context.api, context.scope.siteId]);
  const open = useMemo(() => orders.filter((order) => !["completed", "cancelled"].includes(order.status)).sort((a, b) => {
    const overdue = Number(isOverdue(b.due_at, b.status)) - Number(isOverdue(a.due_at, a.status));
    if (overdue) return overdue;
    const priority = ["urgent", "high", "normal", "low"];
    return priority.indexOf(a.priority) - priority.indexOf(b.priority) || (a.due_at ?? "9999").localeCompare(b.due_at ?? "9999");
  }), [orders]);
  return <Card className="flex h-full flex-col" data-plugin-widget="enfold-work-management">
    <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-[var(--vms-line)] bg-[var(--vms-surface-subtle)]/60">
      <div><CardTitle className="flex items-center gap-2 text-base"><ClipboardList className="h-4 w-4" />{title}</CardTitle><p className="mt-1 text-xs text-[var(--vms-ink-muted)]">Highest priority and due-date risk at this Site</p></div>
      <Badge>{open.length} open</Badge>
    </CardHeader>
    <CardContent className="flex flex-1 flex-col gap-3 pt-4">
      {error ? <p role="alert" className="text-sm text-[var(--vms-danger)]">{error}</p> : null}
      {loading ? <p role="status" className="text-sm text-[var(--vms-ink-muted)]">Loading work orders…</p> : null}
      {!loading && open.length === 0 ? <p className="rounded-md border border-dashed p-4 text-sm text-[var(--vms-ink-muted)]">No open work orders for this Site.</p> : null}
      {open.slice(0, 4).map((order) => <Link key={order.id} href={`/plugins/enfold-work-management/work-orders/${order.id}`} className={`flex items-center justify-between gap-3 rounded-md border p-3 transition-colors hover:bg-[var(--vms-surface-subtle)] ${isOverdue(order.due_at, order.status) ? "border-l-4 border-l-[var(--vms-danger)]" : ""}`}>
        <span className="min-w-0"><strong className="block truncate text-sm">{order.title}</strong><span className="mt-1 block text-xs text-[var(--vms-ink-muted)]">{order.reference} · {order.place_name || (order.place_id ? `Place ${order.place_id.slice(0, 8)}` : "Site-wide")}</span><span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--vms-ink-muted)]"><span className="inline-flex items-center gap-1"><UserRound className="h-3 w-3" />{order.assignee_name || (order.accountable_user_id ? `User ${order.accountable_user_id.slice(0, 8)}` : "Unassigned")}</span>{order.due_at ? <span className="inline-flex items-center gap-1"><CalendarClock className="h-3 w-3" />{isOverdue(order.due_at, order.status) ? "Overdue" : formatDate(order.due_at)}</span> : null}</span></span>
        <span className="flex shrink-0 flex-col items-end gap-1"><Badge variant={priorityVariant(order.priority)}>{formatStatus(order.priority)}</Badge><Badge variant={statusVariant(order.status)}>{formatStatus(order.status)}</Badge></span>
      </Link>)}
      <Button variant="secondary" asChild><Link href="/plugins/enfold-work-management/work-orders">View all work orders<ArrowRight className="h-4 w-4" /></Link></Button>
    </CardContent>
  </Card>;
}

export function MyWorkWidget({ context }: PluginWidgetProps) {
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    context.api.request<WorkOrder[]>(operations.myWork)
      .then((result) => { if (active) setOrders(Array.isArray(result) ? result : []); })
      .catch((reason: unknown) => { if (active) setError(errorMessage(reason, "Your assigned work is unavailable.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [context.api, context.scope.siteId]);
  return <Card className="flex h-full flex-col" data-plugin-widget="enfold-work-management-my-work">
    <CardHeader className="flex flex-row items-center justify-between gap-3"><div><CardTitle className="text-base">My work</CardTitle><p className="mt-1 text-xs text-[var(--vms-ink-muted)]">Active work assigned to your account</p></div><Badge>{orders.length} active</Badge></CardHeader>
    <CardContent className="flex flex-1 flex-col gap-2">{error ? <p role="alert" className="text-sm text-[var(--vms-danger)]">{error}</p> : null}{loading ? <p role="status" className="text-sm text-[var(--vms-ink-muted)]">Loading your work…</p> : null}{!loading && !error && !orders.length ? <p className="rounded-md border border-dashed p-4 text-sm text-[var(--vms-ink-muted)]">No active work is assigned to you.</p> : null}{orders.slice(0, 3).map((order) => <Link key={order.id} href={`/plugins/enfold-work-management/work-orders/${order.id}`} className="flex items-center justify-between gap-2 rounded-md border p-3 hover:bg-[var(--vms-surface-subtle)]"><span className="min-w-0"><strong className="block truncate text-sm">{order.title}</strong><span className="text-xs text-[var(--vms-ink-muted)]">{order.reference} · {order.place_name || "Site work"}</span></span><Badge variant={statusVariant(order.status)}>{formatStatus(order.status)}</Badge></Link>)}<Button variant="secondary" asChild><Link href="/plugins/enfold-work-management/work-orders">Open work register<ArrowRight className="h-4 w-4" /></Link></Button></CardContent>
  </Card>;
}
