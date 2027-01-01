"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  PlayCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import type { MaintenanceRequest } from "@/features/maintenance/api";
import { parseApiError } from "@/lib/error-utils";
import { formatDateTime } from "@/lib/datetime";
import { hasPermissionGrant } from "@/lib/permissions";
import { humanize } from "@/lib/strings";

import { useStaffMaintenance, useUpdateStaffMaintenance } from "../queries";

const statusTone = {
  open: "warning",
  triaged: "info",
  assigned: "default",
  pending_approval: "warning",
  in_progress: "info",
  resolved: "success",
  closed: "neutral",
} as const;

const priorityTone = {
  low: "neutral",
  normal: "info",
  high: "warning",
  urgent: "danger",
} as const;

export function StaffMaintenanceSection({
  siteId,
  categories,
  permissions,
  timeZone = null,
}: {
  siteId: string;
  categories: string[];
  permissions: readonly string[];
  timeZone?: string | null;
}) {
  const [page, setPage] = useState(1);
  const maintenance = useStaffMaintenance(siteId, page);
  const updateMaintenance = useUpdateStaffMaintenance(siteId);
  const [resolving, setResolving] = useState<MaintenanceRequest | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [notesError, setNotesError] = useState("");
  const work = maintenance.data?.items ?? [];
  const totalPages = maintenance.data?.total_pages ?? 0;
  const canUpdate = hasPermissionGrant(permissions, "maintenance_work.update");
  const canResolve = hasPermissionGrant(
    permissions,
    "maintenance_work.resolve",
  );
  const categoryPreview = categories.slice(0, 4).map(humanize).join(", ");
  const remainingCategories = categories.length - 4;
  const waitingCount = work.filter(
    (request) => request.status === "assigned",
  ).length;
  const inProgressCount = work.filter(
    (request) => request.status === "in_progress",
  ).length;
  const parsedUpdateError = updateMaintenance.isError
    ? parseApiError(updateMaintenance.error)
    : null;
  const updateFieldErrors = parsedUpdateError?.fieldErrors ?? {};
  const notesServerError = updateFieldErrors.resolution_notes;
  const hasUnmappedUpdateError =
    parsedUpdateError !== null &&
    Object.keys(updateFieldErrors).some(
      (field) => field !== "resolution_notes",
    );
  const updateFormError =
    parsedUpdateError &&
    (Object.keys(updateFieldErrors).length === 0 ||
      hasUnmappedUpdateError)
      ? parsedUpdateError.message
      : null;

  return (
    <section
      id="staff-work"
      className="scroll-mt-24 space-y-4"
      aria-labelledby="staff-work-heading"
    >
      <div>
        <h2
          id="staff-work-heading"
          className="flex items-center gap-2 text-lg font-semibold"
        >
          <ListChecks className="h-5 w-5" aria-hidden="true" />
          Assigned work
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[var(--vms-ink-muted)]">
          Maintenance requests assigned to you.
          {categories.length
            ? ` Work categories: ${categoryPreview}${
                remainingCategories > 0 ? ` +${remainingCategories} more` : ""
              }.`
            : ""}
        </p>
      </div>

      {updateMaintenance.isSuccess ? (
        <InlineAlert
          tone="success"
          title="Work updated"
          onDismiss={() => updateMaintenance.reset()}
        >
          Maintenance request updated.
        </InlineAlert>
      ) : null}
      {!resolving && updateMaintenance.isError && updateFormError ? (
        <InlineAlert tone="danger" title="Could not update work">
          {updateFormError}
        </InlineAlert>
      ) : null}

      {!maintenance.isPending && !maintenance.isError && work.length ? (
        <dl
          aria-label="Assigned work summary"
          className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-line)] sm:grid-cols-3"
        >
          {[
            { label: "Waiting to start", value: waitingCount },
            { label: "In progress", value: inProgressCount },
            { label: "Total assigned", value: work.length },
          ].map((metric) => (
            <div
              key={metric.label}
              className="min-w-0 bg-[var(--vms-surface)] p-3 last:col-span-2 sm:p-4 sm:last:col-span-1"
            >
              <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
                {metric.label}
              </dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-[var(--vms-ink)]">
                {metric.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {maintenance.isPending ? (
        <p role="status">Loading assigned work…</p>
      ) : maintenance.isError ? (
        <InlineAlert tone="danger" title="Could not load assigned work">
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
                      ? ` · Due ${formatDateTime(request.due_at, timeZone)}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {request.priority ? (
                    <Badge variant={priorityTone[request.priority]}>
                      {humanize(request.priority)}
                    </Badge>
                  ) : null}
                  <Badge variant={statusTone[request.status]}>
                    {humanize(request.status)}
                  </Badge>
                </div>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-[var(--vms-ink-muted)]">
                {request.description}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {canUpdate &&
                request.approval_status !== "pending" &&
                request.approval_status !== "rejected" &&
                ["open", "triaged", "assigned", "pending_approval"].includes(
                  request.status,
                ) ? (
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
                {canUpdate && request.status === "in_progress" ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={updateMaintenance.isPending}
                    onClick={() =>
                      updateMaintenance.mutate({
                        requestId: request.id,
                        body: { status: "assigned" },
                      })
                    }
                  >
                    Pause work
                  </Button>
                ) : null}
                {canResolve && request.status === "in_progress" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={updateMaintenance.isPending}
                    onClick={() => {
                      updateMaintenance.reset();
                      setNotesError("");
                      setResolutionNotes(request.resolution_notes || "");
                      setResolving(request);
                    }}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Resolve
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title="No work assigned"
          description="Assigned maintenance requests will appear here."
        />
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-[var(--vms-ink-muted)]">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label="Previous assigned work page"
              disabled={page <= 1 || maintenance.isFetching}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label="Next assigned work page"
              disabled={page >= totalPages || maintenance.isFetching}
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
            >
              Next
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}

      <Modal
        isOpen={Boolean(resolving)}
        onClose={() =>
          updateMaintenance.isPending ? undefined : setResolving(null)
        }
        title="Resolve maintenance request"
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
            if (!resolving) return;
            if (resolutionNotes.trim().length < 3) {
              setNotesError("Resolution notes must be at least 3 characters.");
              return;
            }
            setNotesError("");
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
          <Field
            id="staff-resolution-notes"
            label="Resolution notes"
            required
            error={notesError || notesServerError}
          >
            {(control) => (
              <textarea
                {...control}
                className={`${fieldControlClassName} min-h-28`}
                value={resolutionNotes}
                onChange={(event) => {
                  setResolutionNotes(event.target.value);
                  setNotesError("");
                  if (updateMaintenance.isError) updateMaintenance.reset();
                }}
                placeholder="Describe the work completed, parts used and any follow-up."
                required
              />
            )}
          </Field>
          {updateMaintenance.isError && updateFormError ? (
            <InlineAlert tone="danger" title="Resolution could not be saved">
              {updateFormError}
            </InlineAlert>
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
              isLoading={updateMaintenance.isPending}
            >
              Save resolution
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
