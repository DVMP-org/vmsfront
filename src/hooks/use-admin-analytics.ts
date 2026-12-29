import { useQuery } from "@tanstack/react-query";
import { adminService } from "@/services/admin-service";

// Dashboard
export function useAdminDashboard() {
  return useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: async () => {
      const response = await adminService.getDashboard();
      return response.data;
    },
  });
}

export function useOperationsAttention(limit = 5) {
  return useQuery({
    queryKey: ["admin", "operations-attention", limit],
    queryFn: async () => {
      const response = await adminService.getOperationsAttention(limit);
      return response.data;
    },
    refetchInterval: 60 * 1000,
  });
}

export function useAdminAnalyticsSummary() {
  return useQuery({
    queryKey: ["admin", "analytics-summary"],
    queryFn: async () => {
      const response = await adminService.getAnalyticsSummary();
      return response.data;
    },
    refetchInterval: 5 * 60 * 1000,
  });
}

/**
 * Server-side analytics query: the API validates the metrics, slices the
 * window, buckets by day or calendar week and returns the previous window's
 * totals. The page never aggregates raw series itself.
 */
export function useAdminAnalyticsQuery({
  metrics,
  days,
  groupBy,
}: {
  metrics: string[];
  days: number;
  groupBy: "day" | "week";
}) {
  return useQuery({
    queryKey: ["admin", "analytics-query", metrics.join(","), days, groupBy],
    queryFn: async () => {
      const response = await adminService.getAnalyticsQuery({
        metrics,
        days,
        groupBy,
      });
      return response.data;
    },
  });
}

/** The records behind one metric bucket; disabled until a metric is chosen. */
export function useAdminAnalyticsDrilldown(
  params: {
    metric: string | null;
    date: string | null;
    page?: number;
    pageSize?: number;
  },
  options?: { enabled?: boolean },
) {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 10;
  return useQuery({
    queryKey: [
      "admin",
      "analytics-drilldown",
      params.metric,
      params.date,
      page,
      pageSize,
    ],
    queryFn: async () => {
      const response = await adminService.getAnalyticsDrilldown({
        metric: params.metric as string,
        date: params.date as string,
        page,
        pageSize,
      });
      return response.data;
    },
    enabled:
      (options?.enabled ?? true) && Boolean(params.metric && params.date),
  });
}

/**
 * Preview insights: the API derives the baseline comparison, anomalies and
 * projection from the same Site-scoped series. The page renders them; it never
 * invents a finding of its own.
 */
export function useAdminAnalyticsInsights({
  metrics,
  days,
  useCase,
}: {
  metrics: string[];
  days: number;
  useCase?: string;
}) {
  return useQuery({
    queryKey: [
      "admin",
      "analytics-insights",
      metrics.join(","),
      days,
      useCase ?? "mixed_use",
    ],
    queryFn: async () => {
      const response = await adminService.getAnalyticsInsights({
        metrics,
        days,
        useCase,
      });
      return response.data;
    },
    refetchInterval: 5 * 60 * 1000,
  });
}
