"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { DataTable, Column } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { CreditCard, Search, AlertCircle } from "lucide-react";
import { formatDate, titleCase } from "@/lib/utils";
import { formatMoneyWithCode } from "@/lib/currency";
import { parseApiError } from "@/lib/error-utils";
import { electricityService } from "@/plugins/electricity/services/electricity-service";
import { ElectricityPurchase } from "@/plugins/electricity/types";
import { SiteRequired } from "./SiteRequired";
import { useQuery } from "@tanstack/react-query";
import { useAppStore } from "@/store/app-store";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";

const PURCHASES_QUERY_CONFIG = {
  page: { defaultValue: 1 },
  search: { defaultValue: "" },
};

export default function AdminPurchasesPage() {
  const selectedSite = useAppStore((state) => state.selectedSite);
  const { initializeFromUrl, syncToUrl } = useUrlQuerySync({
    config: PURCHASES_QUERY_CONFIG,
    skipInitialSync: true,
  });
  const [page, setPage] = useState(() => initializeFromUrl("page"));
  const pageSize = 10;
  const [searchQuery, setSearchQuery] = useState(
    () => initializeFromUrl("search") || "",
  );
  useEffect(() => {
    syncToUrl({ page, search: searchQuery });
  }, [page, searchQuery, syncToUrl]);

  // Fetch purchases
  const {
    data: purchasesData,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["electricity", "purchases", selectedSite?.id ?? null, page],
    queryFn: async () => {
      const response = await electricityService.getPurchases({
        page,
        pageSize,
      });
      return response.data;
    },
    enabled: Boolean(selectedSite?.id),
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[2] === selectedSite?.id
        ? previousData
        : undefined,
  });

  const purchases = purchasesData?.items || [];

  if (!selectedSite) return <SiteRequired />;

  // Filter purchases by search query (client-side filtering for now)
  const filteredPurchases = purchases.filter(
    (purchase) =>
      purchase.meter?.meter_number
        .toLowerCase()
        .includes(searchQuery.toLowerCase()) ||
      purchase.transaction_id
        ?.toLowerCase()
        .includes(searchQuery.toLowerCase()) ||
      purchase?.email?.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const revenueByCurrency = purchases
    .filter((purchase) => purchase.transaction?.status === "success")
    .reduce<Record<string, number>>((totals, purchase) => {
      totals[purchase.currency] = (totals[purchase.currency] ?? 0) + purchase.amount;
      return totals;
    }, {});
  const revenueLabel = Object.entries(revenueByCurrency)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([currency, amount]) => formatMoneyWithCode(amount, currency))
    .join(" · ");

  // Pagination data
  const totalPages = purchasesData?.total_pages ?? 1;
  const total = purchasesData?.total ?? 0;
  const hasNext = purchasesData?.has_next ?? false;
  const hasPrevious = purchasesData?.has_previous ?? false;
  const showPagination = totalPages > 1;

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
  };

  const columns: Column<ElectricityPurchase>[] = [
    {
      key: "transaction_reference",
      header: "Reference",
      accessor: (purchase) => (
        <span className="font-mono text-sm">
          {purchase.transaction?.reference || "N/A"}
        </span>
      ),
    },
    {
      key: "meter",
      header: "Meter",
      accessor: (purchase) => purchase.meter?.meter_number || "N/A",
    },
    {
      key: "email",
      header: "Email",
      accessor: (purchase) => purchase.email,
    },
    {
      key: "place",
      header: "Unit",
      accessor: (purchase) => (
        <span className="text-muted-foreground">
          {purchase.meter?.place?.name || "N/A"}
        </span>
      ),
    },
    {
      key: "units",
      header: "Units",
      accessor: (purchase) => (
        <span className="font-medium">
          {purchase.units ? `${purchase.units} kWh` : "N/A"}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      accessor: (purchase) => (
        <span className="font-semibold">
          {formatMoneyWithCode(purchase.amount, purchase.currency)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      accessor: (purchase) => (
        <Badge
          variant={
            purchase.transaction?.status === "success"
              ? "success"
              : purchase.transaction?.status === "pending"
                ? "warning"
                : "danger"
          }
        >
          {titleCase(purchase.transaction?.status || "pending").replace(
            "_",
            " ",
          )}
        </Badge>
      ),
    },
    {
      key: "created_at",
      header: "Date",
      accessor: (purchase) =>
        purchase.created_at ? formatDate(purchase.created_at) : "N/A",
    },
  ];

  return (
    <div className="space-y-5 pb-8 text-[var(--vms-ink)]">
      <PageHeader
        eyebrow="Extensions / Electricity"
        title="Electricity purchases"
        description="Review token purchases made for meters in this Site."
        metadata={
          revenueLabel ? (
            <p className="text-sm text-[var(--vms-ink-muted)]">
              Successful revenue on this page:{" "}
              <strong className="font-semibold tabular-nums text-[var(--vms-ink)]">
                {revenueLabel}
              </strong>
            </p>
          ) : undefined
        }
      />

      {/* Purchases Table */}
      <Card>
        <CardHeader className="border-b border-[var(--vms-line)]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>Purchase register</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vms-ink-muted)]"
                aria-hidden="true"
              />
              <Input
                aria-label="Search purchases"
                placeholder="Search purchases..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1); // Reset to first page on search
                }}
                className="pl-10"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isError && purchasesData ? (
            <InlineAlert
              className="mb-4"
              tone="warning"
              title="Purchase results could not be refreshed"
              action={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void refetch()}
                  isLoading={isFetching}
                >
                  Retry
                </Button>
              }
            >
              Showing the last loaded results for this Site.
            </InlineAlert>
          ) : null}
          {isLoading ? (
            <TableSkeleton />
          ) : isError && !purchasesData ? (
            <EmptyState
              icon={AlertCircle}
              title="Purchases could not be loaded"
              description={parseApiError(error).message}
              action={{ label: "Retry", onClick: () => refetch() }}
            />
          ) : filteredPurchases.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="No purchases yet"
              description={
                searchQuery
                  ? "No purchases match your search"
                  : "Purchases will appear here once residents start buying electricity"
              }
            />
          ) : (
            <>
              <DataTable
                data={filteredPurchases}
                columns={columns}
                searchable={false}
                showPagination={false}
                emptyMessage="No purchases found"
              />
              {showPagination && (
                <PaginationBar
                  page={purchasesData?.page ?? page}
                  pageSize={pageSize}
                  total={total}
                  totalPages={totalPages}
                  hasNext={hasNext}
                  hasPrevious={hasPrevious}
                  resourceLabel="purchases"
                  onChange={handlePageChange}
                  isFetching={isFetching}
                  className="mt-6"
                />
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
