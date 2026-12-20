"use client";

import { useEffect, useState } from "react";
import { BriefcaseBusiness, CheckCircle2, PlayCircle, Wrench } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { CheckpointConsole } from "@/features/checkpoints/CheckpointPages";
import { type MaintenanceRequest } from "@/features/maintenance/api";
import { parseApiError } from "@/lib/error-utils";
import { formatDateTime } from "@/lib/datetime";
import { humanize } from "@/lib/strings";
import { useAppStore } from "@/store/app-store";

import {
  useStaffContext,
  useStaffMaintenance,
  useUpdateStaffMaintenance,
} from "./queries";

const statusTone = {
  open: "warning",
  triaged: "info",
  assigned: "default",
  pending_approval: "warning",
  in_progress: "info",
  resolved: "success",
  closed: "neutral",
} as const;

export function SiteStaffWorkspace({ siteId }: { siteId: string }) {
  const selectedSite = useAppStore((state) => state.selectedSite);
  const setSelectedSite = useAppStore((state) => state.setSelectedSite);
  const context = useStaffContext(siteId);
  const maintenance = useStaffMaintenance(siteId);
  const updateMaintenance = useUpdateStaffMaintenance(siteId);
  const [resolving, setResolving] = useState<MaintenanceRequest | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState("");

  useEffect(() => {
    if (!context.data) return;
    if (selectedSite?.id === context.data.site.id) return;
    setSelectedSite({
      id: context.data.site.id,
      name: context.data.site.name,
    });
  }, [context.data, selectedSite?.id, setSelectedSite]);

  if (context.isPending) {
    return (
      <main className="space-y-5 pb-10">
        <p role="status">Loading staff workspace…</p>
      </main>
    );
  }

  if (context.isError) {
    const parsed = parseApiError(context.error);
    return (
      <main className="space-y-5 pb-10">
        <PageHeader title="Staff workspace" />
        <InlineAlert tone="danger" title="Staff workspace unavailable">
          {parsed.message}
        </InlineAlert>
      </main>
    );
  }

  const staff = context.data;
  const canWorkMaintenance = staff.sections.includes("maintenance");
  const canOperateCheckpoints = staff.sections.includes("checkpoints");
  const work = maintenance.data?.items ?? [];

  return (
    <main className="space-y-6 pb-10">
      <PageHeader
        eyebrow={staff.employee_number ? `Employee ${staff.employee_number}` : "Site staff"}
        title={staff.site.name}
        description={
          staff.roles.length
            ? `${staff.roles.map((role) => role.name).join(" · ")}`
            : "No employee roles are assigned yet."
        }
      />

      {!canWorkMaintenance && !canOperateCheckpoints ? (
        <EmptyState
          title="No work sections available"
          description="An administrator needs to assign an employee role with maintenance or checkpoint permissions."
        />
      ) : null}

      {canWorkMaintenance ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Wrench className="h-5 w-5" aria-hidden="true" />
                Assigned work
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-[var(--vms-ink-muted)]">
                Maintenance requests assigned to you and within your employee
                role categories.
                {staff.maintenance_categories.length
                  ? ` Work categories: ${staff.maintenance_categories.join(", ")}.`
                  : ""}
              </p>
            </div>
          </div>

          {maintenance.isPending ? (
            <p role="status">Loading assigned work…</p>
          ) : maintenance.isError ? (
            <InlineAlert tone="danger" title="Could not load work">
              {parseApiError(maintenance.error).message}
            </InlineAlert>
          ) : work.length ? (
            <ul className="space-y-3">
              {work.map((request) => (
                <li
                  key={request.id}
                  className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold">{request.title}</h3>
                      <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                        {request.place.name} · {humanize(request.category)}
                        {request.due_at
                          ? ` · Due ${formatDateTime(request.due_at, null)}`
                          : ""}
                      </p>
                    </div>
                    <Badge variant={statusTone[request.status]}>
                      {humanize(request.status)}
                    </Badge>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-[var(--vms-ink-muted)]">
                    {request.description}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {[
                      "open",
                      "triaged",
                      "assigned",
                      "pending_approval",
                    ].includes(request.status) ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={updateMaintenance.isPending}
                        onClick={() =>
                          updateMaintenance.mutate({
                            requestId: request.id,
                            body: { status: "in_progress" },
                          })
                        }
                      >
                        <PlayCircle className="h-4 w-4" aria-hidden="true" />
                        Start work
                      </Button>
                    ) : null}
                    {request.status === "in_progress" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={updateMaintenance.isPending}
                        onClick={() => {
                          updateMaintenance.reset();
                          setResolutionNotes(request.resolution_notes || "");
                          setResolving(request);
                        }}
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Resolve
                      </Button>
                    ) : null}
                    {request.status === "in_progress" ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={updateMaintenance.isPending}
                        onClick={() =>
                          updateMaintenance.mutate({
                            requestId: request.id,
                            body: { status: "open" },
                          })
                        }
                      >
                        Return to queue
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No work assigned"
              description="Work orders assigned to your employee record by a Site administrator will appear here."
            />
          )}
        </section>
      ) : null}

      {canOperateCheckpoints && selectedSite?.id === siteId ? (
        <section className="space-y-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <BriefcaseBusiness className="h-5 w-5" aria-hidden="true" />
              Checkpoint console
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-[var(--vms-ink-muted)]">
              Record entries and exits at the checkpoint assigned to you.
            </p>
          </div>
          <CheckpointConsole staffMode />
        </section>
      ) : null}

      <Modal
        isOpen={Boolean(resolving)}
        onClose={() =>
          updateMaintenance.isPending ? undefined : setResolving(null)
        }
        title="Resolve work order"
        description={
          resolving
            ? `Record what was completed for ${resolving.title}.`
            : undefined
        }
      >
        <form
          className="space-y-4 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!resolving || resolutionNotes.trim().length < 3) return;
            updateMaintenance.mutate(
              {
                requestId: resolving.id,
                body: {
                  status: "resolved",
                  resolution_notes: resolutionNotes.trim(),
                },
              },
              {
                onSuccess: () => {
                  setResolving(null);
                  setResolutionNotes("");
                },
              },
            );
          }}
        >
          <label
            className="block text-sm font-semibold"
            htmlFor="staff-resolution-notes"
          >
            Resolution notes
          </label>
          <textarea
            id="staff-resolution-notes"
            className="min-h-28 w-full rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-3 text-sm"
            value={resolutionNotes}
            onChange={(event) => setResolutionNotes(event.target.value)}
            placeholder="Describe the completed work, parts used and any follow-up needed."
            required
          />
          {updateMaintenance.isError ? (
            <p role="alert" className="text-sm text-[var(--vms-danger)]">
              {parseApiError(updateMaintenance.error).message}
            </p>
          ) : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={updateMaintenance.isPending}
              onClick={() => setResolving(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={resolutionNotes.trim().length < 3}
              isLoading={updateMaintenance.isPending}
            >
              Save resolution
            </Button>
          </div>
        </form>
      </Modal>
    </main>
  );
}
