"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/Button";
import type { DashboardRange } from "@/features/dashboard/domain-resources";
import {
  DashboardSkeleton,
  PanelState,
} from "@/features/dashboard/DashboardPrimitives";
import { OperationsDashboard } from "@/features/dashboard/OperationsDashboard";
import { useWorkspaceContext } from "@/features/context/use-workspace-context";
import { useAdminAnalyticsSummary, useAdminDashboard, useOperationsAttention } from "@/hooks/use-admin-analytics";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import { useAppStore } from "@/store/app-store";
import type { AdminDashboard } from "@/types";
import type { PluginWidgetHostContext } from "@dvmp-org/plugin-sdk";
import { workspacePermissions } from "@/features/context/api";
import { useAuthStore } from "@/store/auth-store";

const validRanges: DashboardRange[] = [7, 14, 30];

function initialRange(): DashboardRange {
  if (typeof window === "undefined") return 14;
  const value = Number(
    new URLSearchParams(window.location.search).get("period"),
  );
  return validRanges.includes(value as DashboardRange)
    ? (value as DashboardRange)
    : 14;
}

export default function DefaultAdminOverview() {
  const router = useRouter();
  const dashboard = useAdminDashboard();
  const analytics = useAdminAnalyticsSummary();
  const attention = useOperationsAttention();
  const context = useWorkspaceContext();
  const organization = useAppStore((state) => state.organization);
  const selectedSite = useAppStore((state) => state.selectedSite);
  const user = useAuthStore((state) => state.user);
  const data = dashboard.data as AdminDashboard | undefined;
  const [range, setRange] = useState<DashboardRange>(14);

  useEffect(() => {
    setRange(initialRange());
  }, []);

  useEffect(() => {
    if (!data) return;
    if (!data.root_places.length) return;
    if (!selectedSite) {
      router.replace("/?lobby=1");
    }
  }, [data, router, selectedSite]);

  function handleRangeChange(nextRange: DashboardRange) {
    setRange(nextRange);
    const params = new URLSearchParams(window.location.search);
    params.set("period", String(nextRange));
    router.replace(`/admin?${params.toString()}`);
  }

  if (dashboard.isPending || context.isPending) return <DashboardSkeleton />;

  if (dashboard.isError && !data) {
    return (
      <PanelState
        kind="error"
        title="Dashboard unavailable"
        description={parseApiError(dashboard.error).message}
        onRetry={() => dashboard.refetch()}
        isRetrying={dashboard.isFetching}
      />
    );
  }

  if (!data?.root_places.length || !selectedSite) {
    return (
      <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
        Preparing workspace context…
      </p>
    );
  }

  if (!context.data?.management?.is_administrator) {
    return (
      <div
        role="alert"
        className="rounded-[var(--vms-radius-surface)] border border-[color-mix(in_srgb,var(--vms-warning)_35%,white)] bg-[var(--vms-warning-subtle)] p-5 text-sm text-[var(--vms-ink)]"
      >
        <p className="font-semibold">Property management access required</p>
        <p className="mt-1 text-[var(--vms-ink-muted)]">
          The management dashboard belongs to a property. Select a property you
          administer or return to the organization workspace.
        </p>
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link href="/?lobby=1" prefetch={false}>
            Choose a workspace
          </Link>
        </Button>
      </div>
    );
  }

  const useCase =
    humanize(context.data.effective_use_case) || "Operations";
  const pluginWidgetContext: PluginWidgetHostContext = {
    organizationId: context.data.organization_id,
    siteId: selectedSite.id,
    placeId: context.data.place_id ?? undefined,
    userId: user?.id ?? "",
    permissions: workspacePermissions(context.data),
    activePlugins: context.data.active_plugins,
  };

  return (
    <OperationsDashboard
      data={data}
      analytics={analytics.data}
      analyticsPending={analytics.isPending}
      analyticsError={analytics.isError}
      analyticsFetching={analytics.isFetching}
      attention={attention.data}
      attentionPending={attention.isPending}
      attentionError={attention.isError}
      attentionFetching={attention.isFetching}
      onRetryAttention={() => attention.refetch()}
      range={range}
      onRangeChange={handleRangeChange}
      onRetryAnalytics={() => analytics.refetch()}
      isStale={dashboard.isError}
      isFetching={dashboard.isFetching}
      onRetryDashboard={() => dashboard.refetch()}
      propertyName={selectedSite.name}
      organizationName={organization?.name || "Organization"}
      useCase={useCase}
      pluginWidgetContext={pluginWidgetContext}
      updatedAt={dashboard.dataUpdatedAt}
      siteTimezone={context.data.site_timezone}
    />
  );
}
