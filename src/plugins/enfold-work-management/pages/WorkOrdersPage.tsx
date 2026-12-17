"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { PluginPageProps } from "@dvmp-org/plugin-sdk";
import { ClipboardList, Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { formatStatus, operations, type WorkOrder } from "../types";

export function WorkOrdersPage({ context }: PluginPageProps) {
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [title, setTitle] = useState("");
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
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not load work orders.",
      );
    } finally {
      setLoading(false);
    }
  }, [context.api]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      await context.api.request(operations.create, {
        body: { title: title.trim(), priority: "normal" },
      });
      setTitle("");
      await refresh();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not create work order.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="space-y-6 p-5 md:p-8"
      data-plugin-page="enfold-work-management.work-orders"
    >
      <PageHeader
        eyebrow="Enfold · Site operations"
        title="Work orders"
        description="Plan maintenance work, assign ownership, and track progress across this Site."
      />
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5" /> Work order register
            </CardTitle>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              {orders.length} work orders for this Site
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={() => void refresh()}
            disabled={loading}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={create} className="flex flex-col gap-2 sm:flex-row">
            <Input
              aria-label="Work order title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Describe the maintenance work"
              maxLength={180}
              required
            />
            <Button type="submit" disabled={saving} className="shrink-0">
              <Plus className="mr-2 h-4 w-4" />
              {saving ? "Creating…" : "Create work order"}
            </Button>
          </form>
          {error ? (
            <p role="alert" className="text-sm text-[var(--vms-danger)]">
              {error}
            </p>
          ) : null}
          {loading ? (
            <p
              role="status"
              className="py-8 text-center text-sm text-[var(--vms-ink-muted)]"
            >
              Loading work orders…
            </p>
          ) : null}
          {!loading && orders.length === 0 ? (
            <p className="rounded-lg border border-dashed p-8 text-center text-sm text-[var(--vms-ink-muted)]">
              No work orders yet. Create one to start tracking Site work.
            </p>
          ) : null}
          <div className="divide-y rounded-lg border">
            {orders.map((order) => (
              <Link
                key={order.id}
                href={`/plugins/enfold-work-management/work-orders/${order.id}`}
                className="flex flex-col gap-2 p-4 transition-colors hover:bg-[var(--vms-surface-subtle)] sm:flex-row sm:items-center sm:justify-between"
                data-testid="work-order-row"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--vms-ink-muted)]">
                      {order.reference}
                    </span>
                    <strong>{order.title}</strong>
                  </div>
                  <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                    {order.place_name || context.scope.siteId || "Site-wide"}
                    {order.assignee_name
                      ? ` · ${order.assignee_name}`
                      : " · Unassigned"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge>{formatStatus(order.priority)}</Badge>
                  <Badge
                    variant={
                      order.status === "completed" ? "success" : "secondary"
                    }
                  >
                    {formatStatus(order.status)}
                  </Badge>
                </div>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
