"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { PluginWidgetProps } from "@dvmp-org/plugin-sdk";
import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { operations, isOverdue, type WorkOrder } from "../types";

export function WorkOrderSummaryWidget({ context }: PluginWidgetProps) {
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    context.api.request<WorkOrder[]>(operations.list)
      .then((result) => { if (active) setOrders(Array.isArray(result) ? result : []); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Work order totals are unavailable."); });
    return () => { active = false; };
  }, [context.api, context.scope.siteId]);
  const metrics = useMemo(() => {
    const activeOrders = orders.filter((order) => !["completed", "cancelled"].includes(order.status));
    return [
      { label: "Open", value: activeOrders.length, icon: ClipboardList, tone: "text-[var(--vms-action)]" },
      { label: "Due today", value: activeOrders.filter((order) => order.due_at && new Date(order.due_at).toDateString() === new Date().toDateString()).length, icon: CalendarClock, tone: "text-[var(--vms-warning)]" },
      { label: "Overdue", value: activeOrders.filter((order) => isOverdue(order.due_at, order.status)).length, icon: AlertTriangle, tone: "text-[var(--vms-danger)]" },
      { label: "Completed", value: orders.filter((order) => order.status === "completed").length, icon: CheckCircle2, tone: "text-[var(--vms-success)]" },
    ];
  }, [orders]);
  return <Card aria-label="Work order summary" data-plugin-widget="enfold-work-management-summary">
    <CardHeader className="flex-row items-center justify-between border-b border-[var(--vms-line)] pb-3"><CardTitle className="text-base">Work order pulse</CardTitle><span className="text-xs text-[var(--vms-ink-muted)]">This Site</span></CardHeader>
    <CardContent className="space-y-4 pt-4">
      {error ? <p role="alert" className="text-xs text-[var(--vms-danger)]">{error}</p> : null}
      <div className="grid grid-cols-2 gap-3">{metrics.map(({ label, value, icon: Icon, tone }) => <div key={label} className="rounded-lg border border-[var(--vms-line)] p-3"><div className={`flex items-center gap-2 text-xs ${tone}`}><Icon className="h-4 w-4" />{label}</div><strong className="mt-1 block text-2xl">{value}</strong></div>)}</div>
      <Button variant="secondary" asChild><Link href="/plugins/enfold-work-management/work-orders">Open work orders<ArrowRight className="h-4 w-4" /></Link></Button>
    </CardContent>
  </Card>;
}
