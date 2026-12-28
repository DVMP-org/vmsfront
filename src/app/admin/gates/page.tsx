"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  DataTable,
  Column,
  FilterConfig,
  FilterDefinition,
} from "@/components/ui/DataTable";
import {
  GitBranch,
  GitGraph,
  Plus,
  Settings,
  Trash2,
  UserPlus,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Gate } from "@/types";
import { useAdminGates, useDeleteGate } from "@/hooks/use-admin-gates";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { GateFormModal } from "@/components/admin/gate-modals/GateFormModal";
import { GateConfigureDrawer } from "@/components/admin/gate-modals/GateConfigureDrawer";
import { CheckpointAssignmentsModal } from "@/features/checkpoints/CheckpointAssignmentsModal";
import { GateDependencyEditorModal } from "@/components/admin/gate-modals/GateDependencyEditorModal";
import { GateDependencyModal } from "@/components/admin/gate-modals/GateDependencyModal";
import { formatFiltersForAPI } from "@/lib/table-utils";
import { parseApiError } from "@/lib/error-utils";
import { relativeTime } from "@/lib/datetime";
import { useAppStore } from "@/store/app-store";
import { checkpointsApi } from "@/features/checkpoints/api";
import { useQuery } from "@tanstack/react-query";
import { useSiteAccess } from "@/features/context/use-site-access";

const PAGE_SIZE_OPTIONS = [10, 20, 30, 50, 100];
const PAGE_SIZE = 10;

export default function AdminGatesPage() {
  const selectedSite = useAppStore((state) => state.selectedSite);
  const access = useSiteAccess();
  const canCreateGate =
    access.allowed("gates.create") || access.allowed("places.update");
  const canUpdateGates =
    access.allowed("gates.update") || access.allowed("places.update");
  const canDeleteGates =
    access.allowed("gates.delete") || access.allowed("places.update");
  const config = useMemo(
    () => ({
      page: { defaultValue: 1 },
      pageSize: { defaultValue: PAGE_SIZE },
      search: { defaultValue: "" },
      sort: { defaultValue: undefined },
      dependency_id: { defaultValue: undefined },
    }),
    [],
  );

  const { initializeFromUrl, syncToUrl } = useUrlQuerySync({
    config,
    skipInitialSync: true,
  });
  const isInitialMount = useRef(true);

  const [page, setPage] = useState(() => initializeFromUrl("page"));
  const [pageSize, setPageSize] = useState(() => initializeFromUrl("pageSize"));
  const [search, setSearch] = useState(() => initializeFromUrl("search") || "");
  const [sort, setSort] = useState<string | null>(() =>
    initializeFromUrl("sort"),
  );
  const [dependency_id, setDependencyId] = useState(() =>
    initializeFromUrl("dependency_id"),
  );

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedGate, setSelectedGate] = useState<Gate | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isConfigureOpen, setIsConfigureOpen] = useState(false);
  const [isDependencyEditorOpen, setIsDependencyEditorOpen] = useState(false);
  const [isDependencyModalOpen, setIsDependencyModalOpen] = useState(false);
  const [assigningGate, setAssigningGate] = useState<Gate | null>(null);
  const [gatePendingDelete, setGatePendingDelete] = useState<Gate | null>(null);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    syncToUrl({
      page,
      pageSize,
      search,
      sort,
      dependency_id,
    });
  }, [page, pageSize, search, sort, dependency_id, syncToUrl]);

  const activeFilters = useMemo(() => {
    const filters: FilterConfig[] = [];

    if (dependency_id) {
      filters.push({
        field: "dependency_id",
        value: dependency_id,
        operator: "eq",
      });
    }
    if (selectedSite?.id) {
      filters.push({
        field: "site_id",
        value: selectedSite.id,
        operator: "eq",
      });
    }

    return filters;
  }, [dependency_id, selectedSite?.id]);

  const { data: filterOptionsData } = useAdminGates({
    page: 1,
    pageSize: 100,
  });

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useAdminGates({
    page,
    pageSize,
    search: search.trim() || undefined,
    sort: sort || undefined,
    filters: formatFiltersForAPI(activeFilters),
  });
  const operators = useQuery({
    queryKey: ["checkpoint-operators", selectedSite?.id],
    queryFn: () => checkpointsApi.operators(selectedSite?.id),
    retry: false,
  });
  const operatorsByGate = useMemo(() => {
    const assignments = operators.data?.assignments ?? [];
    const grouped = new Map<string, typeof assignments>();
    for (const assignment of assignments) {
      const current = grouped.get(assignment.gate_id) ?? [];
      current.push(assignment);
      grouped.set(assignment.gate_id, current);
    }
    return grouped;
  }, [operators.data?.assignments]);

  const deleteGateMutation = useDeleteGate();

  const gates = useMemo(() => data?.items ?? [], [data?.items]);
  const total = data?.total ?? 0;

  const availableFilters = useMemo(() => {
    const filters: FilterDefinition[] = [];
    const gatesForFilters = filterOptionsData?.items || [];

    if (gatesForFilters.length > 0) {
      filters.push({
        field: "dependency_id",
        label: "Dependency",
        type: "select",
        isSearchable: true,
        options: gatesForFilters.map((gate) => ({
          value: gate.id,
          label: gate.name,
        })),
      });
    }
    return filters;
  }, [filterOptionsData]);
  const handleEdit = (gate: Gate) => {
    setSelectedGate(gate);
    setIsConfigureOpen(false);
    setIsEditModalOpen(true);
  };

  const handleConfigure = (gate: Gate) => {
    setSelectedGate(gate);
    setIsConfigureOpen(true);
  };

  const handleDependency = (gate: Gate) => {
    setSelectedGate(gate);
    setIsConfigureOpen(false);
    setIsDependencyEditorOpen(true);
  };

  const handleDelete = async (gate: Gate) => {
    try {
      await deleteGateMutation.mutateAsync(gate.id);
      setGatePendingDelete(null);
    } catch {
      // Error toast is handled in the hook.
    }
  };

  const renderGateActions = (row: Gate) => {
    const actions = [
      canUpdateGates && (
        <Button
          key="configure"
          variant="ghost"
          size="icon-sm"
          onClick={() => handleConfigure(row)}
          aria-label={`Configure ${row.name}`}
        >
          <Settings className="h-4 w-4" />
        </Button>
      ),
      canUpdateGates && (
        <Button
          key="operators"
          variant="ghost"
          size="icon-sm"
          onClick={() => setAssigningGate(row)}
          aria-label={`Assign checkpoint operators to ${row.name}`}
        >
          <UserPlus className="h-4 w-4" />
        </Button>
      ),
      canUpdateGates && (
        <Button
          key="dependencies"
          variant="ghost"
          size="icon-sm"
          onClick={() => handleDependency(row)}
          aria-label={`Configure dependencies for ${row.name}`}
        >
          <GitBranch className="h-4 w-4" />
        </Button>
      ),
      canDeleteGates && (
        <Button
          key="delete"
          variant="ghost"
          size="icon-sm"
          onClick={() => setGatePendingDelete(row)}
          className="text-[var(--vms-danger)] hover:bg-[var(--vms-danger-subtle)] hover:text-[var(--vms-danger)]"
          aria-label={`Delete ${row.name}`}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      ),
    ].filter(Boolean);
    return actions.length ? (
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    ) : (
      <span className="text-xs text-[var(--vms-ink-muted)]">View only</span>
    );
  };

  const columns: Column<Gate>[] = [
    {
      key: "name",
      header: "Name",
      minWidth: 210,
      sortable: true,
      accessor: (row) => (
        <div className="min-w-0">
          <span className="block truncate text-sm font-semibold text-[var(--vms-ink)]">
            {row.name}
          </span>
          <span className="mt-0.5 block truncate text-xs text-[var(--vms-ink-muted)]">
            {row.slug}
          </span>
        </div>
      ),
    },
    {
      key: "directions",
      header: "Directions",
      minWidth: 170,
      accessor: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {row.allowed_entry ? <Badge variant="info">Entry</Badge> : null}
          {row.allowed_exit ? <Badge variant="info">Exit</Badge> : null}
          {!row.allowed_entry && !row.allowed_exit ? (
            <Badge variant="secondary">None enabled</Badge>
          ) : null}
        </div>
      ),
    },
    {
      key: "is_default",
      header: "Default",
      minWidth: 90,
      sortable: true,
      accessor: (row) => (
        <Badge variant={row.is_default ? "success" : "secondary"}>
          {row.is_default ? "Yes" : "No"}
        </Badge>
      ),
    },
    {
      key: "operator",
      header: "Checkpoint operator",
      minWidth: 210,
      sortable: false,
      accessor: (row) => {
        const assigned = operatorsByGate.get(row.id) ?? [];
        if (!assigned.length) {
          return (
            <span className="text-xs italic text-[var(--vms-warning)]">
              Unassigned
            </span>
          );
        }
        return (
          <div>
            <span className="block text-sm font-semibold text-[var(--vms-ink)]">
              {assigned
                .map(
                  (item) =>
                    item.site_employee.user.name ||
                    [
                      item.site_employee.user.first_name,
                      item.site_employee.user.last_name,
                    ]
                      .filter(Boolean)
                      .join(" ") ||
                    item.site_employee.user.email,
                )
                .join(", ")}
            </span>
            <span className="text-xs text-[var(--vms-ink-muted)]">
              {assigned.length} employee{assigned.length === 1 ? "" : "s"}
            </span>
          </div>
        );
      },
    },
    {
      key: "dependency",
      header: "Dependency",
      minWidth: 160,
      sortable: false,
      accessor: (row) =>
        row.dependency?.name ||
        row.dependency_id || (
          <span className="italic text-[var(--vms-ink-muted)]">—</span>
        ),
    },
    {
      key: "created_at",
      header: "Created",
      minWidth: 120,
      sortable: true,
      accessor: (row) => (
        <span className="text-sm text-[var(--vms-ink-muted)]">
          {relativeTime(row.created_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      minWidth: 176,
      mobileHide: true,
      accessor: renderGateActions,
    },
  ];

  return (
    <main className="space-y-5 pb-10 text-[var(--vms-ink)]">
      <PageHeader
        eyebrow="Access operations"
        title="Gates"
        description="Configure logical checkpoints, dependencies and the administrators who operate them."
        secondaryActions={
          <Button
            variant="outline"
            onClick={() => setIsDependencyModalOpen(true)}
          >
            <GitGraph className="h-4 w-4" aria-hidden="true" />
            Dependency map
          </Button>
        }
        primaryAction={
          canCreateGate ? (
            <Button onClick={() => setIsCreateModalOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create gate
            </Button>
          ) : undefined
        }
      />

      <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
        <div className="border-b border-[var(--vms-line)] px-4 py-3">
          <h2 className="text-base font-semibold">Gate register</h2>
          <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
            {total} gate{total !== 1 ? "s" : ""} configured
          </p>
        </div>
        <DataTable
          data={gates}
          columns={columns}
          stickyFirstColumn
          urlStateKey={false}
          tableLabel="Gates"
          searchable={true}
          searchPlaceholder="Search gates..."
          pageSize={pageSize}
          pageSizeOptions={PAGE_SIZE_OPTIONS}
          onPageSizeChange={(newPageSize) => {
            setPage(1);
            setPageSize(newPageSize);
          }}
          showPagination={true}
          serverSide={true}
          total={total}
          currentPage={data?.page ?? page}
          onPageChange={setPage}
          errorMessage={isError && !data ? parseApiError(error).message : null}
          isStale={isError && Boolean(data)}
          onRetry={() => void refetch()}
          emptyMessage={
            canCreateGate
              ? "No gates have been configured for this Site yet. Create the first gate to define an access checkpoint."
              : "No gates have been configured for this Site yet. Ask a Site administrator to create an access checkpoint."
          }
          initialSearch={search}
          availableFilters={availableFilters}
          initialFilters={activeFilters}
          onFiltersChange={(filters) => {
            setPage(1);
            const dependencyFilter = filters.find(
              (filter) =>
                filter.field === "dependency_id" && filter.operator === "eq",
            );
            setDependencyId(dependencyFilter?.value);
          }}
          onSearchChange={(value) => {
            setPage(1);
            setSearch(value);
          }}
          onSortChange={(newSort) => {
            setPage(1);
            setSort(newSort);
          }}
          mobileSummary={(row) => {
            const assigned = operatorsByGate.get(row.id) ?? [];
            const operatorNames = assigned
              .map(
                (item) =>
                  item.site_employee.user.name ||
                  [
                    item.site_employee.user.first_name,
                    item.site_employee.user.last_name,
                  ]
                    .filter(Boolean)
                    .join(" ") ||
                  item.site_employee.user.email,
              )
              .join(", ");
            return (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-[var(--vms-ink)]">
                      {row.name}
                    </p>
                    <p className="text-xs text-[var(--vms-ink-muted)]">
                      {row.slug}
                    </p>
                  </div>
                  <Badge variant={row.is_default ? "success" : "secondary"}>
                    {row.is_default ? "Default" : "Not default"}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {row.allowed_entry ? (
                    <Badge variant="info">Entry</Badge>
                  ) : null}
                  {row.allowed_exit ? (
                    <Badge variant="info">Exit</Badge>
                  ) : null}
                  {!row.allowed_entry && !row.allowed_exit ? (
                    <Badge variant="secondary">None enabled</Badge>
                  ) : null}
                </div>
                <dl className="grid gap-2 border-t border-[var(--vms-line)] pt-3 text-xs">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[var(--vms-ink-muted)]">
                      Checkpoint operator
                    </dt>
                    <dd
                      className={
                        assigned.length
                          ? "text-right font-medium text-[var(--vms-ink)]"
                          : "text-right italic text-[var(--vms-warning)]"
                      }
                    >
                      {assigned.length ? operatorNames : "Unassigned"}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[var(--vms-ink-muted)]">Dependency</dt>
                    <dd className="text-right text-[var(--vms-ink)]">
                      {row.dependency?.name || row.dependency_id || "—"}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[var(--vms-ink-muted)]">Created</dt>
                    <dd className="text-right text-[var(--vms-ink)]">
                      {relativeTime(row.created_at)}
                    </dd>
                  </div>
                </dl>
                {renderGateActions(row)}
              </div>
            );
          }}
          isLoading={isLoading}
          isFetching={isFetching}
        />
      </section>

      <GateFormModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />

      <GateFormModal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedGate(null);
        }}
        gate={selectedGate || undefined}
      />

      <GateConfigureDrawer
        open={isConfigureOpen}
        gate={selectedGate}
        onClose={() => {
          setIsConfigureOpen(false);
          setSelectedGate(null);
        }}
        onEdit={handleEdit}
        onEditDependency={handleDependency}
      />

      {assigningGate ? (
        <CheckpointAssignmentsModal
          gate={assigningGate}
          siteId={assigningGate.site_id}
          onClose={() => setAssigningGate(null)}
        />
      ) : null}

      <GateDependencyEditorModal
        open={isDependencyEditorOpen}
        gates={filterOptionsData?.items ?? gates}
        gate={selectedGate}
        onClose={() => {
          setIsDependencyEditorOpen(false);
          setSelectedGate(null);
        }}
      />

      <GateDependencyModal
        isOpen={isDependencyModalOpen}
        onClose={() => setIsDependencyModalOpen(false)}
      />

      <Modal
        isOpen={!!gatePendingDelete}
        onClose={() => {
          if (!deleteGateMutation.isPending) setGatePendingDelete(null);
        }}
        title="Delete gate?"
        description="This removes the logical checkpoint. Existing passage history remains auditable."
      >
        <div className="space-y-5 p-5">
          <p className="text-sm text-[var(--vms-ink-muted)]">
            Delete{" "}
            <strong className="text-[var(--vms-ink)]">
              {gatePendingDelete?.name}
            </strong>
            ? Check the dependency map before continuing.
          </p>
          <div className="flex flex-col-reverse gap-2 border-t border-[var(--vms-line)] pt-4 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              disabled={deleteGateMutation.isPending}
              onClick={() => setGatePendingDelete(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              isLoading={deleteGateMutation.isPending}
              onClick={() =>
                gatePendingDelete && handleDelete(gatePendingDelete)
              }
            >
              Delete gate
            </Button>
          </div>
        </div>
      </Modal>
    </main>
  );
}
