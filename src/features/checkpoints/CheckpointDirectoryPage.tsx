"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAppStore } from "@/store/app-store";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { checkpointsApi, type Gate } from "./api";
import { CheckpointAssignmentsModal } from "./CheckpointAssignmentsModal";
import { Failure, useAccess } from "./CheckpointShared";
import "./styles.css";

export function CheckpointDirectory() {
  return <DefaultCheckpointDirectory />;
}

function DefaultCheckpointDirectory() {
  const access = useAccess();
  const siteId = useAppStore((state) => state.selectedSite?.id);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [unfilteredTotal, setUnfilteredTotal] = useState<number | null>(null);
  const [assigning, setAssigning] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const gates = useQuery({
    queryKey: ["checkpoint-directory", access.context, page, search],
    queryFn: () => checkpointsApi.gates(page, search),
    enabled:
      !access.workspace.isPending &&
      !access.workspace.isError &&
      access.workspace.data?.management?.is_administrator === true,
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === access.context &&
      previousQuery.queryKey[3] === search
        ? previousData
        : undefined,
    retry: false,
  });
  useEffect(() => {
    if (!search && gates.data) setUnfilteredTotal(gates.data.total);
  }, [gates.data, search]);

  const canAssign =
    !!siteId &&
    (access.allowed("gates.update") || access.allowed("places.update"));
  const columns = useMemo<Column<Gate>[]>(
    () => [
      {
        key: "name",
        header: "Checkpoint",
        minWidth: 220,
        accessor: (gate) => (
          <div className="min-w-0">
            <p className="truncate font-semibold text-[var(--vms-ink)]">
              {gate.name}
            </p>
            {gate.slug ? (
              <p className="mt-0.5 truncate text-xs text-[var(--vms-ink-muted)]">
                {gate.slug}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        key: "access",
        header: "Directions",
        minWidth: 180,
        accessor: (gate) => (
          <div className="flex flex-wrap gap-1.5">
            {gate.allowed_entry ? (
              <StatusBadge tone="info">Entry</StatusBadge>
            ) : null}
            {gate.allowed_exit ? (
              <StatusBadge tone="info">Exit</StatusBadge>
            ) : null}
            {!gate.allowed_entry && !gate.allowed_exit ? (
              <StatusBadge tone="neutral">No directions enabled</StatusBadge>
            ) : null}
          </div>
        ),
      },
      {
        key: "direction_mode",
        header: "Direction mode",
        minWidth: 150,
        accessor: (gate) =>
          gate.automatic_direction === undefined
            ? "Not specified"
            : gate.automatic_direction
              ? "Automatic"
              : "Operator selected",
      },
      {
        key: "policy_version",
        header: "Policy",
        minWidth: 110,
        accessor: (gate) => `Version ${gate.policy_version ?? 1}`,
      },
      {
        key: "actions",
        header: "Actions",
        minWidth: canAssign ? 210 : 150,
        mobileHide: true,
        accessor: (gate) => (
          <div className="flex items-center gap-1">
            <Button asChild size="sm" variant="outline">
              <Link href={`/admin/passages?gate_id=${gate.id}`}>
                Movement log
              </Link>
            </Button>
            {canAssign ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setAssigning(gate)}
              >
                Assign
              </Button>
            ) : null}
          </div>
        ),
      },
    ],
    [canAssign],
  );

  if (access.workspace.isError)
    return (
      <Failure
        error={access.workspace.error}
        retry={() => access.workspace.refetch()}
      />
    );
  if (access.workspace.isPending)
    return <p role="status">Loading checkpoint authority…</p>;
  if (!access.workspace.data?.management?.is_administrator)
    return <p role="alert">An active site administrator is required.</p>;
  if (gates.isPending && !gates.data)
    return <p role="status">Loading checkpoints…</p>;
  if (gates.isError && !gates.data)
    return <Failure error={gates.error} retry={() => gates.refetch()} />;
  const items = gates.data?.items ?? [];
  const total = gates.data?.total ?? 0;
  const hasCheckpoints = search ? (unfilteredTotal ?? 0) > 0 : total > 0;
  return (
    <main className="checkpoint-page">
      <PageHeader
        eyebrow="Access operations"
        title="Checkpoints"
        description="Every gate in this Site. Assign Site employees to operate each checkpoint and inspect the movement log. Employees record passages from their staff workspace."
        secondaryActions={
          <Button variant="outline" asChild>
            <Link href="/admin/passages">Movement log</Link>
          </Button>
        }
      />
      <DataTable
        data={items}
        columns={columns}
        serverSide
        total={total}
        currentPage={gates.data?.page ?? page}
        pageSize={20}
        onPageChange={setPage}
        initialSearch={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchable
        searchPlaceholder="Search checkpoints"
        tableLabel="Site checkpoints"
        getRowId={(gate) => gate.id}
        disableClientSideSorting
        isLoading={gates.isPending}
        isStale={gates.isError && !!gates.data}
        staleMessage="Could not refresh checkpoints. Showing the last loaded page."
        onRetry={() => void gates.refetch()}
        emptyMessage={
          search
            ? "No checkpoints match this search."
            : "No checkpoints are configured for this Site."
        }
        emptyAction={
          !search && access.allowed("gates.create") ? (
            <Button asChild>
              <Link href="/admin/gates">Create first gate</Link>
            </Button>
          ) : undefined
        }
        mobileSummary={(gate) => (
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-[var(--vms-ink)]">
                  {gate.name}
                </p>
                {gate.slug ? (
                  <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                    {gate.slug}
                  </p>
                ) : null}
              </div>
              <span className="text-xs text-[var(--vms-ink-muted)]">
                Policy v{gate.policy_version ?? 1}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {gate.allowed_entry ? (
                <StatusBadge tone="info">Entry</StatusBadge>
              ) : null}
              {gate.allowed_exit ? (
                <StatusBadge tone="info">Exit</StatusBadge>
              ) : null}
              {!gate.allowed_entry && !gate.allowed_exit ? (
                <StatusBadge tone="neutral">No directions enabled</StatusBadge>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2 [&_a]:min-h-11 [&_button]:min-h-11">
              <Button asChild size="sm" variant="outline">
                <Link href={`/admin/passages?gate_id=${gate.id}`}>
                  Movement log
                </Link>
              </Button>
              {canAssign ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setAssigning(gate)}
                >
                  Assign employees
                </Button>
              ) : null}
            </div>
          </div>
        )}
      />
      {assigning && siteId && (
        <CheckpointAssignmentsModal
          gate={assigning}
          siteId={siteId}
          onClose={() => setAssigning(null)}
        />
      )}
    </main>
  );
}
