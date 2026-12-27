"use client";

import type { QueryContext } from "@/lib/query-keys";
import { FormEvent, useEffect, useState } from "react";
import { CheckCircle2, MessageSquareText } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { FacetPicker, type FacetItem } from "@/components/facets/FacetPicker";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { useSiteEmployees } from "@/features/employees/queries";
import { formatDateTime as formatTimestamp, toDateTimeInputValue as toDateTimeInput } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { humanize } from "@/lib/strings";
import { MaintenanceAttachments } from "./MaintenanceAttachments";
import { type MaintenanceRequest, type MaintenanceUpdateInput } from "./api";
import { useMaintenanceDetail } from "./queries";
import {
  initials,
  statusRank,
  statusTone,
  ticketReference,
  transitionAllows,
} from "./maintenancePresentation";


export function MaintenanceDetailDialog({
  request,
  contextKey,
  workflow,
  pending,
  serverError,
  canEdit,
  timeZone,
  onClose,
  onUpdate,
}: {
  request: MaintenanceRequest | null;
  contextKey: QueryContext;
  workflow: string[];
  pending: boolean;
  serverError: unknown;
  canEdit: boolean;
  timeZone?: string | null;
  onClose: () => void;
  onUpdate: (body: MaintenanceUpdateInput) => void;
}) {
  const detail = useMaintenanceDetail(request?.site_id ?? "", request?.id);
  const employees = useSiteEmployees(request?.site_id);
  const current = detail.data ?? request;
  const [status, setStatus] = useState<MaintenanceRequest["status"]>("open");
  const [priority, setPriority] =
    useState<MaintenanceRequest["priority"]>("normal");
  const [approvalStatus, setApprovalStatus] =
    useState<MaintenanceRequest["approval_status"]>("not_required");
  const [assignee, setAssignee] = useState<FacetItem | null>(null);
  const [contractor, setContractor] = useState<FacetItem | null>(null);
  const [scheduledFor, setScheduledFor] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [costEstimate, setCostEstimate] = useState("");
  const [actualCost, setActualCost] = useState("");
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [comment, setComment] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!current) return;
    setStatus(current.status);
    setPriority(current.priority);
    setApprovalStatus(current.approval_status);
    setAssignee(
      current.assigned_to_employee
        ? {
            value: current.assigned_to_employee.id,
            label: current.assigned_to_employee.display_name,
            disabled: false,
            meta: { kind: "person", user_linked: true },
          }
        : null,
    );
    setContractor(
      current.contractor
        ? {
            value: current.contractor.id,
            label: current.contractor.display_name,
            disabled: false,
            meta: { kind: "person", user_linked: false },
          }
        : null,
    );
    setScheduledFor(toDateTimeInput(current.scheduled_for));
    setDueAt(toDateTimeInput(current.due_at));
    setCostEstimate(current.cost_estimate ?? "");
    setActualCost(current.actual_cost ?? "");
    setResolutionNotes(current.resolution_notes ?? "");
    setComment("");
    setErrors({});
  }, [current?.id, current?.updated_at]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!serverError) return;
    const parsed = parseApiError(serverError);
    const mapped = mapApiFieldErrors(parsed.fieldErrors, {
      status: "maintenance-status",
      assigned_to_employee_id: "maintenance-assignee",
      contractor_party_id: "maintenance-contractor",
      category: "maintenance-category",
      scheduled_for: "maintenance-scheduled",
      due_at: "maintenance-due",
      cost_estimate: "maintenance-estimate",
      actual_cost: "maintenance-actual",
      resolution_notes: "maintenance-resolution",
      comment: "maintenance-comment",
    });
    setErrors({
      ...mapped.errors,
      ...(mapped.hasUnmappedErrors || !Object.keys(mapped.errors).length
        ? { form: parsed.message }
        : {}),
    });
  }, [serverError]);

  function clearError(field: string) {
    setErrors((current) => {
      if (!current[field] && !current.form) return current;
      const next = { ...current };
      delete next[field];
      delete next.form;
      return next;
    });
  }

  if (!request) return null;
  if (!current) return null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!current) return;
    if (status === "assigned" && !assignee) {
      setErrors({
        "maintenance-assignee":
          "Choose the Site employee responsible for this work.",
      });
      return;
    }
    if (
      ["resolved", "closed"].includes(status) &&
      resolutionNotes.trim().length < 3
    ) {
      setErrors({
        "maintenance-resolution":
          "Record the resolution before resolving or closing the request.",
      });
      return;
    }

    const body: MaintenanceUpdateInput = {};
    if (status !== current.status) body.status = status;
    if (priority !== current.priority) body.priority = priority;
    if (approvalStatus !== current.approval_status) {
      body.approval_status = approvalStatus;
    }
    if (
      (assignee?.value || null) !==
      (current.assigned_to_employee?.id || null)
    ) {
      body.assigned_to_employee_id = assignee?.value || null;
    }
    if ((contractor?.value || null) !== (current.contractor?.id || null)) {
      body.contractor_party_id = contractor?.value || null;
    }
    if (scheduledFor !== toDateTimeInput(current.scheduled_for)) {
      body.scheduled_for = scheduledFor
        ? new Date(scheduledFor).toISOString()
        : null;
    }
    if (dueAt !== toDateTimeInput(current.due_at)) {
      body.due_at = dueAt ? new Date(dueAt).toISOString() : null;
    }
    if (costEstimate !== (current.cost_estimate ?? "")) {
      body.cost_estimate = costEstimate || null;
    }
    if (actualCost !== (current.actual_cost ?? "")) {
      body.actual_cost = actualCost || null;
    }
    if (resolutionNotes.trim() !== (current.resolution_notes ?? "")) {
      body.resolution_notes = resolutionNotes.trim() || null;
    }
    if (comment.trim()) body.comment = comment.trim();
    if (!Object.keys(body).length) {
      setErrors({ form: "Change a field or add a comment before saving." });
      return;
    }
    setErrors({});
    onUpdate(body);
  }

  const activities = current?.activities ?? [];
  const availableStatuses = workflow.filter(
    (candidate) =>
      candidate === current?.status ||
      (current ? transitionAllows(current.status, candidate) : true),
  );

  return (
    <Drawer
      isOpen
      onClose={onClose}
      title={`${ticketReference(request)} · ${request.title}`}
      description={`${request.place.name} · ${humanize(request.category)}`}
      className="max-w-2xl"
    >
      <form className="flex min-h-full flex-col gap-5" onSubmit={submit}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant={statusTone[current.status]}>
            {humanize(current.status)}
          </Badge>
          <span className="text-xs text-[var(--vms-ink-muted)]">
            Updated {formatTimestamp(current.updated_at, timeZone)}
          </span>
        </div>

        {detail.isPending ? (
          <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
            Loading assignment and activity…
          </p>
        ) : null}
        {detail.isError ? (
          <div
            role="alert"
            className="rounded-[var(--vms-radius-control)] border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] p-3 text-sm text-[var(--vms-danger)]"
          >
            Activity could not be loaded.{" "}
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => detail.refetch()}
            >
              Retry
            </button>
          </div>
        ) : null}

        <StatusProgress request={current} timeZone={timeZone} />

        <dl className="grid gap-x-5 gap-y-3 border-y border-[var(--vms-line)] py-4 text-sm sm:grid-cols-2">
          <DetailFact
            label="Requested by"
            value={
              current.reported_by?.display_name ||
              current.created_by_site_admin?.display_name ||
              "Not recorded"
            }
          />
          <DetailFact
            label="Assigned to"
            value={current.assigned_to_employee?.display_name || "Unassigned"}
          />
          <DetailFact
            label="Priority"
            value={humanize(current.priority)}
          />
          <DetailFact
            label="Category"
            value={humanize(current.category)}
          />
          <DetailFact
            label="Reported"
            value={formatTimestamp(current.created_at, timeZone)}
          />
          <DetailFact
            label="Respond by"
            value={
              current.due_at
                ? formatTimestamp(current.due_at, timeZone)
                : "No deadline"
            }
          />
        </dl>

        <section>
          <h3 className="text-sm font-semibold">Description</h3>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--vms-ink-muted)]">
            {current.description}
          </p>
        </section>

        <MaintenanceAttachments
          requestId={current.id}
          canEdit={canEdit}
          timeZone={timeZone}
        />

        <section className="space-y-4 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-4">
          <div>
            <h3 className="text-sm font-semibold">Assignment and workflow</h3>
            <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
              Update the accountable Party and move work through its permitted
              lifecycle.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="maintenance-assignee"
              label="Assigned employee"
              error={errors["maintenance-assignee"]}
              hint="The Site employee accountable for progressing the work."
            >
              {(control) => (
                <select
                  {...control}
                  value={assignee?.value || ""}
                  onChange={(event) => {
                    const employee = employees.data?.employees.find(
                      (item) => item.id === event.target.value,
                    );
                    setAssignee(
                      employee
                        ? {
                            value: employee.id,
                            label:
                              employee.user.name ||
                              [
                                employee.user.first_name,
                                employee.user.last_name,
                              ]
                                .filter(Boolean)
                                .join(" ") ||
                              employee.user.email,
                            disabled: false,
                            meta: { kind: "person", user_linked: true },
                          }
                        : null,
                    );
                    clearError("maintenance-assignee");
                  }}
                >
                  <option value="">Unassigned</option>
                  {(employees.data?.employees ?? []).map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.user.name ||
                        [employee.user.first_name, employee.user.last_name]
                          .filter(Boolean)
                          .join(" ") ||
                        employee.user.email}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <FacetPicker
              facet="parties"
              label="Contractor or vendor"
              id="maintenance-contractor"
              error={errors["maintenance-contractor"]}
              value={contractor}
              onChange={(value) => {
                setContractor(value);
                clearError("maintenance-contractor");
              }}
              contextKey={contextKey}
              description="The external Party performing work, when applicable."
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="maintenance-status"
              label="Workflow status"
              error={errors["maintenance-status"]}
            >
              {(control) => (
                <select
                  {...control}
                  value={status}
                  onChange={(event) =>
                    {
                      setStatus(
                        event.target.value as MaintenanceRequest["status"],
                      );
                      clearError("maintenance-status");
                    }
                  }
                  className={fieldControlClassName}
                >
                  {availableStatuses.map((value) => (
                    <option key={value} value={value}>
                      {humanize(value)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field
              id="maintenance-priority"
              label="Priority"
              error={errors["maintenance-priority"]}
            >
              {(control) => (
                <select
                  {...control}
                  value={priority}
                  onChange={(event) =>
                    {
                      setPriority(
                        event.target.value as MaintenanceRequest["priority"],
                      );
                      clearError("maintenance-priority");
                    }
                  }
                  className={fieldControlClassName}
                >
                  {["low", "normal", "high", "urgent"].map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field
              id="maintenance-scheduled"
              label="Scheduled visit"
              error={errors["maintenance-scheduled"]}
            >
              {(control) => (
                <input
                  {...control}
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(event) => {
                    setScheduledFor(event.target.value);
                    clearError("maintenance-scheduled");
                  }}
                  className={fieldControlClassName}
                />
              )}
            </Field>
            <Field
              id="maintenance-due"
              label="Respond by"
              error={errors["maintenance-due"]}
            >
              {(control) => (
                <input
                  {...control}
                  type="datetime-local"
                  value={dueAt}
                  onChange={(event) => {
                    setDueAt(event.target.value);
                    clearError("maintenance-due");
                  }}
                  className={fieldControlClassName}
                />
              )}
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              id="maintenance-estimate"
              label="Cost estimate"
              error={errors["maintenance-estimate"]}
            >
              {(control) => (
                <input
                  {...control}
                  type="number"
                  min="0"
                  step="0.01"
                  value={costEstimate}
                  onChange={(event) => {
                    setCostEstimate(event.target.value);
                    clearError("maintenance-estimate");
                  }}
                  className={fieldControlClassName}
                />
              )}
            </Field>
            <Field
              id="maintenance-actual"
              label="Actual cost"
              error={errors["maintenance-actual"]}
            >
              {(control) => (
                <input
                  {...control}
                  type="number"
                  min="0"
                  step="0.01"
                  value={actualCost}
                  onChange={(event) => {
                    setActualCost(event.target.value);
                    clearError("maintenance-actual");
                  }}
                  className={fieldControlClassName}
                />
              )}
            </Field>
            <Field
              id="maintenance-approval"
              label="Cost approval"
              error={errors["maintenance-approval"]}
            >
              {(control) => (
                <select
                  {...control}
                  value={approvalStatus}
                  onChange={(event) =>
                    {
                      setApprovalStatus(
                        event.target
                          .value as MaintenanceRequest["approval_status"],
                      );
                      clearError("maintenance-approval");
                    }
                  }
                  className={fieldControlClassName}
                >
                  {["not_required", "pending", "approved", "rejected"].map(
                    (value) => (
                      <option key={value} value={value}>
                        {humanize(value)}
                      </option>
                    ),
                  )}
                </select>
              )}
            </Field>
          </div>
        </section>

        <Field
          id="maintenance-resolution"
          label="Resolution notes"
          error={errors["maintenance-resolution"]}
        >
          {(control) => (
            <textarea
              {...control}
              value={resolutionNotes}
              onChange={(event) => {
                setResolutionNotes(event.target.value);
                clearError("maintenance-resolution");
              }}
              className={`${fieldControlClassName} min-h-24 py-2`}
              placeholder="Record the completed work, parts used and resident confirmation."
            />
          )}
        </Field>

        <section>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <MessageSquareText className="h-4 w-4" aria-hidden="true" />
            Comments and activity
            <span className="font-normal text-[var(--vms-ink-muted)]">
              ({activities.length})
            </span>
          </h3>
          {activities.length ? (
            <ol className="mt-3 space-y-4">
              {activities.map((activity) => (
                <li key={activity.id} className="flex gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--vms-surface-subtle)] text-[10px] font-semibold uppercase">
                    {initials(
                      activity.actor_site_employee?.display_name ||
                        activity.actor_site_admin?.display_name ||
                        activity.actor?.display_name ||
                        "System",
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="text-xs">
                        {activity.actor_site_employee?.display_name ||
                          activity.actor_site_employee?.email ||
                          activity.actor_site_admin?.display_name ||
                          activity.actor_site_admin?.email ||
                          activity.actor?.display_name ||
                          "System"}
                      </strong>
                      <span className="text-[11px] text-[var(--vms-ink-muted)]">
                        {formatTimestamp(activity.occurred_at, timeZone)}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-5">
                      {activity.message ||
                        humanize(activity.event_type)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          ) : detail.isSuccess ? (
            <p className="mt-2 text-sm text-[var(--vms-ink-muted)]">
              No activity has been recorded yet.
            </p>
          ) : null}
        </section>

        <Field id="maintenance-comment" label="Add a comment">
          {(control) => (
            <textarea
              {...control}
              value={comment}
              onChange={(event) => {
                setComment(event.target.value);
                clearError("maintenance-comment");
              }}
              className={`${fieldControlClassName} min-h-20 py-2`}
              placeholder="Share an update with the operations team."
            />
          )}
        </Field>

        {errors.form ? (
          <InlineAlert tone="danger" title="Could not update request">
            {errors.form}
          </InlineAlert>
        ) : null}
        <div className="mt-auto flex flex-col-reverse gap-2 border-t border-[var(--vms-line)] pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button type="submit" isLoading={pending}>
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Save changes
          </Button>
        </div>
      </form>
    </Drawer>
  );
}

function StatusProgress({
  request,
  timeZone,
}: {
  request: MaintenanceRequest;
  timeZone?: string | null;
}) {
  const steps = [
    {
      label: "Reported",
      detail: formatTimestamp(request.created_at, timeZone),
      state: "complete" as const,
    },
    {
      label: "Assigned",
      detail: request.assigned_to_employee?.display_name || "Not assigned",
      state:
        statusRank(request.status) >= 1
          ? ("complete" as const)
          : ("upcoming" as const),
    },
    {
      label: "In progress",
      detail: request.scheduled_for
        ? formatTimestamp(request.scheduled_for, timeZone)
        : "No visit scheduled",
      state:
        statusRank(request.status) >= 2
          ? ("complete" as const)
          : statusRank(request.status) === 1
            ? ("current" as const)
            : ("upcoming" as const),
    },
    {
      label: "Resolved",
      detail: request.resolved_at
        ? formatTimestamp(request.resolved_at, timeZone)
        : "Awaiting completion",
      state:
        statusRank(request.status) >= 3
          ? ("complete" as const)
          : statusRank(request.status) === 2
            ? ("current" as const)
            : ("upcoming" as const),
    },
  ];
  const currentIndex = statusRank(request.status);
  return (
    <section className="rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] px-3 py-4">
      <ol className="flex w-full">
        {steps.map((step, index) => {
          const current =
            index === currentIndex ||
            (currentIndex >= 3 && index === steps.length - 1);
          return (
            <li
              key={step.label}
              className="relative min-w-0 flex-1 text-center"
            >
              {index < steps.length - 1 ? (
                <span
                  className={[
                    "absolute left-1/2 top-3 h-0.5 w-full",
                    index < currentIndex
                      ? "bg-[var(--vms-success)]"
                      : "bg-[var(--vms-line-strong)]",
                  ].join(" ")}
                  aria-hidden="true"
                />
              ) : null}
              <span
                className={[
                  "relative z-10 mx-auto grid h-6 w-6 place-items-center rounded-full border-2 bg-[var(--vms-surface-subtle)]",
                  current
                    ? "border-[var(--vms-ink)]"
                    : step.state === "complete"
                      ? "border-[var(--vms-success)] bg-[var(--vms-success)] text-white"
                      : "border-[var(--vms-line-strong)]",
                ].join(" ")}
              >
                {current ? (
                  <span className="h-2 w-2 rounded-full bg-[var(--vms-ink)]" />
                ) : step.state === "complete" ? (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : null}
              </span>
              <strong className="mt-2 block truncate text-[11px] sm:text-xs">
                {step.label}
              </strong>
              <span className="mt-0.5 block truncate text-[9px] text-[var(--vms-ink-muted)] sm:text-[10px]">
                {step.detail}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function DetailFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] px-3 py-2.5">
      <dt className="text-[var(--vms-ink-muted)]">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}
