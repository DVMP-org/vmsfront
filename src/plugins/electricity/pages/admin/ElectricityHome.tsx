"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  Zap,
  Plus,
  CreditCard,
  ArrowUpRight,
  Users,
  DollarSign,
  AlertCircle,
} from "lucide-react";
import { formatDate, titleCase } from "@/lib/utils";
import { formatMoneyWithCode } from "@/lib/currency";
import { parseApiError } from "@/lib/error-utils";
import { electricityService } from "../../services/electricity-service";
import { ElectricityStats } from "../../types";
import { SiteRequired } from "./SiteRequired";
import { useAppStore } from "@/store/app-store";

const defaultStats: ElectricityStats = {
  total_meters: 0,
  active_meters: 0,
  total_purchases: 0,
  revenue_by_currency: {},
  places: [],
  recent_purchases: [],
};

export default function AdminElectricityDashboard() {
  const selectedSite = useAppStore((state) => state.selectedSite);
  const {
    data: statsResponse,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["electricity", "stats", selectedSite?.id ?? null],
    queryFn: async () => {
      const response = await electricityService.getStats();
      return response.data;
    },
    enabled: Boolean(selectedSite?.id),
  });

  const stats = statsResponse || defaultStats;

  if (!selectedSite) return <SiteRequired />;

  if (isLoading) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Extensions / Electricity"
          title="Electricity management"
          description="Loading meters and purchase activity…"
        />
        <MetricStrip
          label="Electricity summary"
          metrics={[
            { label: "Total meters", value: 0, detail: "Loading", state: "loading" },
            { label: "Total purchases", value: 0, detail: "Loading", state: "loading" },
            { label: "Total revenue", value: "—", detail: "Loading", state: "loading" },
            { label: "Units with meters", value: 0, detail: "Loading", state: "loading" },
          ]}
        />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const metrics = [
    {
      label: "Total meters",
      value: stats.total_meters,
      detail: `${stats.active_meters} active`,
      icon: Zap,
    },
    {
      label: "Total purchases",
      value: stats.total_purchases,
      detail: "All time",
      icon: CreditCard,
    },
    {
      label: "Total revenue",
      value: Object.entries(stats.revenue_by_currency)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([currency, amount]) => formatMoneyWithCode(amount, currency))
        .join(" · ") || "—",
      detail: "All time",
      icon: DollarSign,
    },
    {
      label: "Units with meters",
      value: Array.from(
        new Set(
          (stats.places || [])
            .filter((place) => Array.isArray(place.meters) && place.meters.length > 0)
            .map((place) => place.id)
            .filter(Boolean),
        ),
      ).length,
      detail: "Across this Site",
      icon: Users,
    },
  ];

  return (
    <div className="space-y-5 pb-8 text-[var(--vms-ink)]">
      <PageHeader
        eyebrow="Extensions / Electricity"
        title="Electricity management"
        description="Monitor meters, purchases, and property relationships for this Site."
        primaryAction={
          <Button
            onClick={() => {
              window.location.href = "/plugins/electricity/admin/meters";
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add meter
          </Button>
        }
      />

      {isError ? (
        <EmptyState
          icon={AlertCircle}
          title="Electricity summary unavailable"
          description={parseApiError(error).message}
          action={{ label: "Retry", onClick: () => refetch() }}
        />
      ) : (
        <MetricStrip label="Electricity summary" metrics={metrics} />
      )}

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5" />
              Meters
            </CardTitle>
            <CardDescription>Manage electricity meters</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                window.location.href = "/plugins/electricity/admin/meters";
              }}
            >
              View All Meters
              <ArrowUpRight className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Purchases
            </CardTitle>
            <CardDescription>View all electricity purchases</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                window.location.href = "/plugins/electricity/admin/purchases";
              }}
            >
              View All Purchases
              <ArrowUpRight className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Recent Purchases */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Purchases</CardTitle>
          <CardDescription>Latest electricity purchases</CardDescription>
        </CardHeader>
        <CardContent>
          {stats.recent_purchases.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="No purchases yet"
              description="Purchases will appear here once occupants begin buying electricity."
            />
          ) : (
            <div className="space-y-4">
              {stats.recent_purchases.map((purchase) => (
                <div
                  key={purchase.id}
                  className="flex items-center justify-between gap-4 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] p-4 transition-colors hover:bg-[var(--vms-surface-subtle)]"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-medium">{purchase.place_name}</p>
                      <Badge
                        variant={
                          purchase.status === "success"
                            ? "success"
                            : purchase.status === "pending"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {titleCase(purchase.status?.replace("_", " "))}
                      </Badge>
                    </div>
                    <p className="text-sm text-[var(--vms-ink-muted)]">
                      Meter: {purchase.meter_number} • {purchase.units} units
                    </p>
                    <p className="text-xs text-[var(--vms-ink-muted)] mt-1">
                      {formatDate(purchase.date)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">
                      {formatMoneyWithCode(purchase.amount, purchase.currency)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
