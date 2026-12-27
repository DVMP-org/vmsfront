"use client";

import { useState } from "react";

import { useAdminAnalyticsSummary } from "@/hooks/use-admin-analytics";
import { AttentionQueueSection } from "./AttentionQueueSection";
import { OperationsPulsePanel } from "./OperationsPulsePanel";
import type { DashboardRange } from "./domain-resources";

/**
 * The dashboard's insight row for dashboards that own their own queries.
 *
 * The default operations dashboard receives every section's data as props so
 * it can be rendered in a test without a network and keeps its period in the
 * page filter row. Domain dashboards (residential, commercial, hospitality,
 * mixed-use) fetch their own data, so they get this wrapper: the attention
 * queue is first in reading order, and on wide screens sits beside the
 * domain-aware resource chart at ~30% beside ~70%, with the reporting period
 * owned here.
 */
export function OperationsInsightRow({
  useCase,
  propertyName,
}: {
  useCase: string;
  propertyName: string;
}) {
  const analytics = useAdminAnalyticsSummary();
  const [range, setRange] = useState<DashboardRange>(14);

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(320px,3fr)]">
      <AttentionQueueSection
        className="xl:order-2"
        useCase={useCase}
        propertyName={propertyName}
      />
      <OperationsPulsePanel
        className="xl:order-1"
        analytics={analytics.data}
        range={range}
        onRangeChange={setRange}
        useCase={useCase}
        isLoading={analytics.isPending}
        isError={analytics.isError}
        isFetching={analytics.isFetching}
        onRetry={() => analytics.refetch()}
      />
    </div>
  );
}
