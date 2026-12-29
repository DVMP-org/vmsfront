"use client";

import React from "react";
import { DoorOpen, Shield } from "lucide-react";

import { useAdminGateDependencyMap } from "@/hooks/use-admin-gates";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { PanelState } from "@/features/dashboard/DashboardPrimitives";
import { parseApiError } from "@/lib/error-utils";
import { cn } from "@/lib/utils";
import type { GateNode } from "@/types/gate";

function GateNodeItem({ node }: { node: GateNode }) {
  const adminCount = node.gate_admins?.length ?? 0;

  return (
    <li className="min-w-0">
      <div className="flex min-w-0 items-start gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3 sm:items-center sm:p-4">
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--vms-radius-control)]",
            node.is_default
              ? "bg-[var(--vms-action)] text-[var(--vms-on-action)]"
              : "bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]",
          )}
          aria-hidden="true"
        >
          <DoorOpen className="h-4 w-4" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="min-w-0 truncate text-sm font-semibold text-[var(--vms-ink)]">
              {node.name}
            </span>
            {node.is_default ? (
              <Badge variant="secondary">Default</Badge>
            ) : null}
          </div>
          <p className="mt-1 truncate font-mono text-xs text-[var(--vms-ink-muted)]">
            {node.slug}
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1.5 pt-1 text-xs text-[var(--vms-ink-muted)] sm:pt-0">
          <Shield className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {adminCount} {adminCount === 1 ? "admin" : "admins"}
          </span>
        </span>
      </div>

      {node.children?.length ? (
        <ul
          aria-label={`Checkpoints dependent on ${node.name}`}
          className="ml-3 mt-2 space-y-2 border-l border-[var(--vms-line)] pb-1 pl-3 sm:ml-5 sm:pl-5"
        >
          {node.children.map((child) => (
            <GateNodeItem key={child.id} node={child} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export interface GateDependencyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function GateDependencyModal({
  isOpen,
  onClose,
}: GateDependencyModalProps) {
  const {
    data: tree,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useAdminGateDependencyMap();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Gate dependency map"
      description="Review parent and dependent checkpoints for this site."
      size="xl"
      className="max-w-[1000px]"
    >
      <div className="min-h-40">
        {isLoading ? (
          <PanelState
            compact
            kind="loading"
            title="Loading gate dependencies"
            description="Retrieving the checkpoint hierarchy for this site."
          />
        ) : isError ? (
          <PanelState
            compact
            kind="error"
            title="Could not load gate dependencies"
            description={parseApiError(error).message}
            onRetry={() => void refetch()}
            isRetrying={isFetching}
          />
        ) : tree?.length ? (
          <div className="space-y-3">
            <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
              Nested checkpoints depend on the checkpoint directly above them.
            </p>
            <ul aria-label="Gate dependencies" className="space-y-3">
              {tree.map((node) => (
                <GateNodeItem key={node.id} node={node} />
              ))}
            </ul>
          </div>
        ) : (
          <PanelState
            compact
            kind="empty"
            title="No dependencies mapped"
            description="Configure checkpoint dependencies to see the hierarchy here."
          />
        )}
      </div>
    </Modal>
  );
}
