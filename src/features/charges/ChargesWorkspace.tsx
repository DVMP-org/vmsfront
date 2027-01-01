"use client";

import { queryKeys, type QueryContext } from "@/lib/query-keys";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  FileText,
  Landmark,
  Plus,
  ReceiptText,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { parseApiError } from "@/lib/error-utils";
import { formatMoneyWithCode } from "@/lib/currency";
import { useSiteAccess } from "@/features/context/use-site-access";
import { useAppStore } from "@/store/app-store";
import { chargesApi, type Definition, type Schedule } from "./api";
import {
  InlineFailure,
  PageState,
  PageSkeleton,
  StatusBadge,
  TableSkeleton,
} from "./ChargeWorkspacePrimitives";
import { NewDefinition } from "./NewDefinitionDrawer";
import { DefinitionDetail } from "./DefinitionDetailSection";
import { AssignmentDetail } from "./AssignmentDetailSection";
import { recurrenceLabel, type ChargeAction } from "./chargeWorkspaceUtils";

export default function ChargesWorkspace({
  id,
  action,
}: {
  id?: string;
  action?: ChargeAction;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const selectedSite = useAppStore((state) => state.selectedSite);
  const access = useSiteAccess();
  const [createOpen, setCreateOpen] = useState(action === "new");
  const contextKey = access.contextKey;
  const profile = access.workspace;
  const allow = (permission: string) =>
    !profile.isError && access.allowed(`charges.${permission}`);

  if (profile.isPending) {
    return <PageSkeleton label="Loading charge permissions" />;
  }
  if (profile.isError) {
    return (
      <PageState
        title="Charge permissions are unavailable"
        detail={parseApiError(profile.error).message}
        onRetry={() => profile.refetch()}
      />
    );
  }

  const required = action === "new" ? "create" : action ? "show" : "list";
  if (!allow(required)) {
    return (
      <PageState
        title="Charge access is restricted"
        detail="You do not have permission to use this charge page. Ask an organization administrator to review your role."
      />
    );
  }

  return (
    <main className="space-y-5 pb-10 text-[var(--vms-ink)]">
      <ChargeHeader
        action={action === "new" ? undefined : action}
        showScheduleRegister={
          action !== "definition" && action !== "assignment" && allow("list")
        }
      />
      {action === "new" ? (
        <Directory
          contextKey={contextKey}
          siteId={selectedSite?.id}
          allow={allow}
          onCreate={() => setCreateOpen(true)}
        />
      ) : action === "definition" ? (
        <DefinitionDetail id={id!} contextKey={contextKey} allow={allow} />
      ) : action === "assignment" ? (
        <AssignmentDetail id={id!} contextKey={contextKey} allow={allow} />
      ) : (
        <Directory
          contextKey={contextKey}
          siteId={selectedSite?.id}
          allow={allow}
          onCreate={() => setCreateOpen(true)}
        />
      )}
      <NewDefinition
        open={createOpen}
        siteId={selectedSite?.id}
        onClose={() => {
          setCreateOpen(false);
          if (action === "new") router.push("/admin/charges");
        }}
        onCreated={(definition) => {
          void queryClient.invalidateQueries({
            queryKey: queryKeys.charges.all,
          });
          setCreateOpen(false);
          router.push(`/admin/charges/definitions/${definition.id}`);
        }}
      />
    </main>
  );
}

function ChargeHeader({
  action,
  showScheduleRegister = false,
}: {
  action?: ChargeAction;
  showScheduleRegister?: boolean;
}) {
  const title =
    action === "assignment"
      ? "Charge assignment"
      : action === "definition"
        ? "Charge definition"
        : "Charge definitions";
  return (
    <PageHeader
      eyebrow={
        <span className="flex flex-wrap items-center gap-2">
          <ReceiptText
            className="h-3.5 w-3.5 text-[var(--vms-action)]"
            aria-hidden="true"
          />
          <span>Finance</span>
          <span aria-hidden="true">/</span>
          <span>Charge definitions</span>
          {action ? (
            <>
              <span aria-hidden="true">/</span>
              <span className="capitalize">{action}</span>
            </>
          ) : null}
        </span>
      }
      title={title}
      description={
        action === "assignment"
          ? "Review the assigned Place, responsible Party and payment schedules."
          : action === "definition"
            ? "Amount, term and activity for this charge"
            : "Define billable amounts and schedules for the selected Site. Assign each definition to Places or groups."
      }
      secondaryActions={
        showScheduleRegister && !action ? (
          <Button asChild variant="outline">
            <Link href="/admin/charges/schedules">
              <Landmark className="h-4 w-4" aria-hidden="true" />
              Billed schedules
            </Link>
          </Button>
        ) : undefined
      }
    />
  );
}

function Directory({
  contextKey,
  siteId,
  allow,
  onCreate,
}: {
  contextKey: QueryContext;
  siteId?: string;
  allow: (permission: string) => boolean;
  onCreate: () => void;
}) {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: queryKeys.charges.definitions(contextKey, page, siteId),
    queryFn: () => chargesApi.definitions(page, siteId),
    enabled: !!siteId,
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === contextKey &&
      previousQuery.queryKey[4] === siteId
        ? previousData
        : undefined,
  });
  const activeOnPage =
    query.data?.items.filter((definition) => definition.is_active).length || 0;
  const columns: Column<Definition>[] = [
    {
      key: "name",
      header: "Charge",
      sortable: false,
      minWidth: 250,
      accessor: (definition) => (
        <span className="min-w-0">
          <Link
            href={`/admin/charges/definitions/${definition.id}`}
            className="block truncate font-semibold text-[var(--vms-ink)] underline-offset-4 hover:underline"
          >
            {definition.name}
          </Link>
          <span className="mt-1 block max-w-md truncate text-xs text-[var(--vms-ink-muted)]">
            {definition.description || "No description"}
          </span>
        </span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      minWidth: 150,
      accessor: (definition) => (
        <span className="whitespace-nowrap font-semibold tabular-nums">
          {formatMoneyWithCode(definition.amount, definition.currency)}
        </span>
      ),
    },
    {
      key: "recurrence",
      header: "Schedule",
      minWidth: 145,
      accessor: (definition) => recurrenceLabel(definition.recurrence),
    },
    {
      key: "is_active",
      header: "Status",
      minWidth: 115,
      accessor: (definition) => <StatusBadge active={definition.is_active} />,
    },
    {
      key: "open",
      header: "Action",
      className: "text-right",
      minWidth: 100,
      accessor: (definition) => (
        <Button asChild variant="ghost" size="sm">
          <Link href={`/admin/charges/definitions/${definition.id}`}>Open</Link>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <MetricStrip
        label="Charge definitions summary"
        metrics={[
          {
            label: "Site definitions",
            value: query.data?.total ?? "—",
            detail: "Across all result pages in this Site",
            icon: FileText,
          },
          {
            label: "Active definitions",
            value: query.data ? activeOnPage : "—",
            detail: "On the current result page",
            icon: CheckCircle2,
          },
          {
            label: "Inactive definitions",
            value: query.data ? query.data.items.length - activeOnPage : "—",
            detail: "On the current result page",
            icon: Landmark,
          },
        ].map((metric) => ({
          ...metric,
          state:
            query.isError && !query.data
              ? ("error" as const)
              : query.isPending && !query.data
                ? ("loading" as const)
                : ("ready" as const),
          detail:
            query.isError && query.data
              ? "Last loaded; refresh failed"
              : metric.detail,
        }))}
      />
      {query.isError ? (
        <p role="status" className="text-sm text-[var(--vms-warning)]">
          {query.data
            ? "Showing the last available definition counts."
            : "Definition counts are unavailable."}
        </p>
      ) : null}

      <section aria-labelledby="charge-definitions-heading" className="min-w-0">
        <div className="flex flex-col gap-3 border-b border-[var(--vms-line)] py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="charge-definitions-heading"
              className="text-lg font-semibold"
            >
              Definitions in this Site
            </h2>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              Reusable amounts and schedules. Assignments connect a definition
              to a Place and payer.
            </p>
          </div>
          {allow("create") ? (
            <Button data-guide-target="billing:create" onClick={onCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create charge
            </Button>
          ) : null}
        </div>

        {query.isPending ? (
          <TableSkeleton />
        ) : query.isError && !query.data ? (
          <InlineFailure
            title="Charges could not be loaded"
            error={query.error}
            onRetry={() => query.refetch()}
          />
        ) : (
          <>
            {query.isError ? (
              <div
                role="status"
                className="flex flex-col gap-2 border-b border-[var(--vms-warning)] bg-[var(--vms-warning-subtle)] px-4 py-3 text-sm text-[var(--vms-warning)] sm:flex-row sm:items-center sm:justify-between"
              >
                <span>Showing the last successful charge snapshot.</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => query.refetch()}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Retry
                </Button>
              </div>
            ) : null}
            <DataTable
              data={query.data?.items || []}
              columns={columns}
              searchable={false}
              serverSide
              pageSize={20}
              total={query.data?.total || 0}
              currentPage={query.data?.page ?? page}
              onPageChange={setPage}
              isLoading={false}
              emptyMessage="No charges yet."
              tableLabel="Charge definitions"
              scrollHint="Scroll horizontally to compare charge details."
              mobileSummary={(definition) => (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/admin/charges/definitions/${definition.id}`}
                        className="block truncate text-sm font-semibold underline-offset-4 hover:underline"
                      >
                        {definition.name}
                      </Link>
                      <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                        {definition.description || "No description"}
                      </p>
                    </div>
                    <StatusBadge active={definition.is_active} />
                  </div>
                  <dl className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <dt className="text-[var(--vms-ink-muted)]">Amount</dt>
                      <dd className="mt-1 font-semibold tabular-nums">
                        {formatMoneyWithCode(
                          definition.amount,
                          definition.currency,
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--vms-ink-muted)]">Schedule</dt>
                      <dd className="mt-1 font-semibold">
                        {recurrenceLabel(definition.recurrence)}
                      </dd>
                    </div>
                  </dl>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/admin/charges/definitions/${definition.id}`}>
                      Open charge
                    </Link>
                  </Button>
                </div>
              )}
            />
          </>
        )}
      </section>
    </div>
  );
}
