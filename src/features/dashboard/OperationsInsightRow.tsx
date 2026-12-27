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
 * mixed-use) fetch their own data, so they get this wrapper: one wide,
 * domain-aware resource chart at ~70% beside the attention queue at ~30%, with
 * the reporting period owned here.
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
      <OperationsPulsePanel
        analytics={analytics.data}
        range={range}
        onRangeChange={setRange}
        useCase={useCase}
        isLoading={analytics.isPending}
        isError={analytics.isError}
        isFetching={analytics.isFetching}
        onRetry={() => analytics.refetch()}
      />
      <AttentionQueueSection
        useCase={useCase}
        propertyName={propertyName}
      />
    </div>
  );
}
