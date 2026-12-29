"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, UserRoundPlus, Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { useConfirmAction } from "@/components/ui/useConfirmAction";
import { useSiteAccess } from "@/features/context/use-site-access";
import { parseApiError } from "@/lib/error-utils";
import { useAppStore } from "@/store/app-store";

import type { Contractor } from "../api";
import {
  contractorMeta,
  contractorNeedsAttention,
  contractorPermitState,
  contractorPermitSummary,
  contractorStatusLabel,
  contractorStatusTone,
  contractorWindow,
} from "../lib";
import {
  useContractors,
  useContractorSummary,
  useRevokeContractor,
} from "../queries";
import { CreateContractorDrawer } from "./CreateContractorDrawer";
import { EditContractorDrawer } from "./EditContractorDrawer";

/**
 * Site contractors: external people and firms invited for a bounded window.
 * They are Site records, so this screen never mixes with tenant or employee
 * directories.
 */
export function ContractorDirectory() {
  const storedSite = useAppStore((state) => state.selectedSite);
  const access = useSiteAccess();
  const selectedSite =
    access.workspace.data?.management?.selected_site ?? storedSite;
  const canManage =
    access.isAdministrator ||
    access.allowed(["contractors.create", "contractors.update"]);
  const canAssignDocuments =
    access.isAdministrator || access.allowed("documents.list");
  const canCreateDocuments =
    access.isAdministrator || access.allowed("documents.create");
  const canResendDocumentLink =
    access.isAdministrator || access.allowed("contractors.update");
  const [createOpen, setCreateOpen] = useState(false);
  const [managed, setManaged] = useState<Contractor | null>(null);
  const [statusFilter, setStatusFilter] = useState<
    "all" | Contractor["status"]
  >("all");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const { confirmAction, confirmationDialog } = useConfirmAction();
  const query = useContractors(selectedSite?.id, {
    page,
    page_size: 20,
    status: statusFilter === "all" ? undefined : statusFilter,
    search: search || undefined,
  });
  const summary = useContractorSummary(selectedSite?.id);
  const revoke = useRevokeContractor(selectedSite?.id);

  const rows = query.data?.items ?? [];
  const attentionOnPage = rows.filter(contractorNeedsAttention).length;
  const summaryState =
    summary.isError && !summary.data
      ? ("error" as const)
      : summary.isPending && !summary.data
        ? ("loading" as const)
        : ("ready" as const);
  const listState =
    query.isError && !query.data
      ? ("error" as const)
      : query.isPending && !query.data
        ? ("loading" as const)
        : ("ready" as const);

  useEffect(() => {
    if (!query.data) return;
    const lastPage = Math.max(1, Math.ceil(query.data.total / 20));
    if (page > lastPage) setPage(lastPage);
  }, [query.data, page]);

  const columns: Column<Contractor>[] = [
    {
      key: "contact_name",
      header: "Contractor",
      sortable: true,
      minWidth: 210,
      accessor: (row) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-[var(--vms-ink)]">
            {row.contact_name}
          </p>
          <p className="truncate text-xs text-[var(--vms-ink-muted)]">
            {contractorMeta(row) || row.email}
          </p>
        </div>
      ),
    },
    {
      key: "access_to",
      header: "Access window",
      sortable: true,
      minWidth: 280,
      accessor: (row) => (
        <div>
          <p className="text-sm">
            {contractorWindow(row, access.siteTimezone)}
          </p>
          {contractorNeedsAttention(row) ? (
            <span className="text-xs font-medium text-[var(--vms-warning)]">
              Ending soon
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      minWidth: 120,
      accessor: (row) => (
        <StatusBadge tone={contractorStatusTone(row.status)}>
          {contractorStatusLabel(row.status)}
        </StatusBadge>
      ),
    },
    {
      key: "permit",
      header: "Permit",
      minWidth: 150,
      accessor: (row) => {
        const state = contractorPermitState(row);
        return (
          <span
            className={
              state === "expired" || state === "missing"
                ? "text-xs font-medium text-[var(--vms-danger)]"
                : "text-xs text-[var(--vms-ink-muted)]"
            }
          >
            {contractorPermitSummary(row)}
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "",
      minWidth: 175,
      accessor: (row) =>
        canManage && row.status !== "revoked" ? (
          <div className="flex items-center justify-end gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setManaged(row)}
            >
              Manage
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                confirmAction({
                  title: `Revoke ${row.contact_name}'s access?`,
                  description:
                    "Their window closes immediately. Revoked contractors stay on record for audit.",
                  confirmLabel: "Revoke access",
                  onConfirm: () => revoke.mutateAsync(row.id),
                })
              }
            >
              Revoke
            </Button>
          </div>
        ) : (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setManaged(row)}
            >
              View
            </Button>
          </div>
        ),
    },
  ];

  return (
    <main className="space-y-5 pb-10 text-[var(--vms-ink)]">
      <PageHeader
        eyebrow={
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--vms-coral)]" />
            Site operations
          </span>
        }
        title="Contractors"
        description="External people and firms registered for this Site. Each contractor carries a bounded access window and, when the Site requires it, a permit."
        metadata={
          selectedSite ? (
            <Badge variant="neutral">{selectedSite.name}</Badge>
          ) : (
            <Badge variant="warning">No Site selected</Badge>
          )
        }
        primaryAction={
          canManage ? (
            <Button
              type="button"
              onClick={() => setCreateOpen(true)}
              disabled={!selectedSite}
            >
              <UserRoundPlus className="h-4 w-4" aria-hidden="true" />
              Register contractor
            </Button>
          ) : undefined
        }
      />

      {!selectedSite ? (
        <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-6">
          <EmptyState
            icon={Users}
            title="Select a Site"
            description="Contractors are registered against one Site. Choose the Site you are operating to see its contractors."
          />
        </section>
      ) : (
        <>
          <MetricStrip
            label="Contractor summary"
            metrics={[
              {
                label: "Registered",
                value: summary.data?.registered ?? "—",
                detail:
                  summary.isError && summary.data
                    ? "Last loaded; refresh failed"
                    : "All records at this Site",
                state: summaryState,
              },
              {
                label: "Active status",
                value: summary.data?.active ?? "—",
                detail:
                  summary.isError && summary.data
                    ? "Last loaded; refresh failed"
                    : "Current record state",
                state: summaryState,
              },
              {
                label: "Needs attention on page",
                value: attentionOnPage,
                detail:
                  query.isError && query.data
                    ? "Last loaded; refresh failed"
                    : "Window or permit issue",
                attention: attentionOnPage > 0,
                state: listState,
              },
            ]}
          />
          {summary.isError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-2 text-sm text-[var(--vms-warning)]"
            >
              Contractor totals could not be refreshed.
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void summary.refetch()}
              >
                Retry totals
              </Button>
            </div>
          ) : null}

          <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap gap-1.5">
              {(
                [
                  "all",
                  "invited",
                  "active",
                  "suspended",
                  "expired",
                  "revoked",
                ] as const
              ).map((value) => {
                const isActive = statusFilter === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setStatusFilter(value);
                      setPage(1);
                    }}
                    aria-pressed={isActive}
                    className={
                      isActive
                        ? "rounded-full bg-[var(--vms-action)] px-3 py-1.5 text-xs font-semibold text-[var(--vms-on-action)]"
                        : "rounded-full bg-[var(--vms-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]"
                    }
                  >
                    {value === "all" ? "All" : contractorStatusLabel(value)}
                  </button>
                );
              })}
            </div>
            <DataTable
              data={rows}
              columns={columns}
              searchPlaceholder="Search contractors, companies or purpose"
              initialSearch={search}
              onSearchChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              serverSide
              total={query.data?.total ?? 0}
              currentPage={query.data?.page ?? page}
              onPageChange={setPage}
              pageSize={20}
              isLoading={query.isPending}
              isFetching={query.isFetching}
              errorMessage={
                query.isError && !query.data
                  ? parseApiError(query.error).message
                  : null
              }
              isStale={query.isError && Boolean(query.data)}
              onRetry={() => void query.refetch()}
              emptyMessage={
                search
                  ? "No contractors match this search."
                  : statusFilter === "all"
                    ? canManage
                      ? "No contractors are registered for this Site yet. Use Register contractor above to add an external person or firm with a bounded access window."
                      : "No contractors are registered for this Site yet. Ask a Site administrator to register external workers."
                    : `No ${contractorStatusLabel(statusFilter).toLowerCase()} contractors match this view.`
              }
              tableLabel="Contractors"
              mobileSummary={(row) => (
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {row.contact_name}
                      </p>
                      <p className="truncate text-xs text-[var(--vms-ink-muted)]">
                        {contractorMeta(row) || row.email}
                      </p>
                    </div>
                    <StatusBadge tone={contractorStatusTone(row.status)}>
                      {contractorStatusLabel(row.status)}
                    </StatusBadge>
                  </div>
                  <p className="text-xs text-[var(--vms-ink-muted)]">
                    {contractorWindow(row)} · {contractorPermitSummary(row)}
                  </p>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setManaged(row)}
                    >
                      {canManage && row.status !== "revoked"
                        ? "Manage"
                        : "View"}
                    </Button>
                  </div>
                </div>
              )}
            />
          </section>

          {canManage ? (
            <p className="flex items-center gap-2 text-xs text-[var(--vms-ink-muted)]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Contractors are invited by email and never appear in tenant or
              employee directories.
            </p>
          ) : null}
        </>
      )}

      <CreateContractorDrawer
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        siteId={selectedSite?.id}
        siteTimezone={access.siteTimezone}
        canCreateDocuments={canCreateDocuments}
        canAssignDocuments={canAssignDocuments}
      />
      {managed ? (
        <EditContractorDrawer
          contractor={managed}
          siteId={selectedSite?.id}
          siteTimezone={access.siteTimezone}
          canAssignDocuments={canAssignDocuments}
          canCreateDocuments={canCreateDocuments}
          canResendDocumentLink={canResendDocumentLink}
          onClose={() => setManaged(null)}
        />
      ) : null}
      {confirmationDialog}
    </main>
  );
}
