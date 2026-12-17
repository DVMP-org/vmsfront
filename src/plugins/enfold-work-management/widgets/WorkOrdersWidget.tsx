"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { PluginWidgetProps } from "@dvmp-org/plugin-sdk";
import { ArrowRight, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { formatStatus, operations, type WorkOrder } from "../types";

export function WorkOrdersWidget({
  context,
  title = "Work order attention",
}: PluginWidgetProps & { title?: string }) {
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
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
              : "Work orders are unavailable.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [context.api, context.scope.siteId]);
  const open = orders.filter(
    (order) => !["completed", "cancelled"].includes(order.status),
  );
  return (
    <Card data-plugin-widget="enfold-work-management">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <ClipboardList className="h-4 w-4" />
          {title}
        </CardTitle>
        <Badge>{open.length} open</Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        {error ? (
          <p role="alert" className="text-sm text-[var(--vms-danger)]">
            {error}
          </p>
        ) : null}
        {loading ? (
          <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
            Loading work orders…
          </p>
        ) : null}
        {!loading && open.length === 0 ? (
          <p className="text-sm text-[var(--vms-ink-muted)]">
            No open work orders for this Site.
          </p>
        ) : null}
        {open.slice(0, 4).map((order) => (
          <Link
            key={order.id}
            href={`/plugins/enfold-work-management/work-orders/${order.id}`}
            className="flex items-center justify-between gap-3 rounded-md border p-3 hover:bg-[var(--vms-surface-subtle)]"
          >
            <span className="min-w-0">
              <strong className="block truncate text-sm">{order.title}</strong>
              <span className="text-xs text-[var(--vms-ink-muted)]">
                {order.reference} · {order.place_name || "Site-wide"}
              </span>
            </span>
            <Badge>{formatStatus(order.priority)}</Badge>
          </Link>
        ))}
        <Button variant="secondary" asChild>
          <Link href="/plugins/enfold-work-management/work-orders">
            All work orders
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

export function MyWorkWidget({ context }: PluginWidgetProps) {
  return <WorkOrdersWidget context={context} title="My work" />;
}
