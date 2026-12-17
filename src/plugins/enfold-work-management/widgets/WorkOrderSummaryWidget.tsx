"use client";

import { useEffect, useState } from "react";
import type { PluginWidgetProps } from "@dvmp-org/plugin-sdk";
import { ClipboardList } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { operations, type WorkOrder } from "../types";

export function WorkOrderSummaryWidget({ context }: PluginWidgetProps) {
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    context.api
      .request<WorkOrder[]>(operations.list)
      .then((result) => {
        if (active) setOrders(Array.isArray(result) ? result : []);
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Work order totals are unavailable.",
          );
      });
    return () => {
      active = false;
    };
  }, [context.api, context.scope.siteId]);
  const open = orders.filter(
    (order) => !["completed", "cancelled"].includes(order.status),
  ).length;
  return (
    <Card
      aria-label="Work order summary"
      data-plugin-widget="enfold-work-management-summary"
    >
      <CardContent className="flex items-center justify-between gap-4 p-5">
        <div>
          <p className="text-sm text-[var(--vms-ink-muted)]">Work orders</p>
          <strong className="mt-1 block text-3xl">{orders.length}</strong>
          <p className="text-xs text-[var(--vms-ink-muted)]">
            {open} open across this Site
          </p>
          {error ? (
            <p role="alert" className="mt-2 text-xs text-[var(--vms-danger)]">
              {error}
            </p>
          ) : null}
        </div>
        <span className="rounded-full bg-[var(--vms-primary-subtle)] p-3 text-[var(--vms-primary)]">
          <ClipboardList className="h-6 w-6" />
        </span>
      </CardContent>
    </Card>
  );
}
