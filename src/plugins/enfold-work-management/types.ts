import { formatDateTime } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { titleCase } from "@/lib/strings";

export type WorkOrderTask = {
  id: string;
  parent_task_id?: string | null;
  title: string;
  description?: string | null;
  status: string;
  due_at?: string | null;
  estimated_hours?: number | null;
  assignee_name?: string | null;
};

export type WorkOrderEvent = {
  id: string;
  actor_user_id: string;
  actor_name?: string | null;
  event_type: string;
  details?: Record<string, unknown> | null;
  occurred_at: string;
};

export type WorkOrderAssignment = {
  id: string;
  task_id?: string | null;
  user_id: string;
  user_name?: string | null;
  assignment_role: string;
  allocated_hours?: number | null;
  assigned_by_user_id?: string | null;
  assigned_at: string;
  revoked_at?: string | null;
  revocation_reason?: string | null;
};

export type WorkOrder = {
  id: string;
  reference: string;
  title: string;
  description?: string | null;
  status: string;
  priority: string;
  due_at?: string | null;
  place_id?: string | null;
  place_name?: string | null;
  accountable_user_id?: string | null;
  assignee_name?: string | null;
  tasks?: WorkOrderTask[];
  task_count?: number;
  completed_task_count?: number;
  assignments?: WorkOrderAssignment[];
  events?: WorkOrderEvent[];
};

export type WorkOrderPlace = {
  id: string;
  name: string;
  kind: string;
  parent_id?: string | null;
};

export type AssignableWorker = {
  id: string;
  display_name: string;
  role: string;
  source: "site_admin" | "staff";
};

export const operations = {
  list: "enfold-work-management.work_orders.list",
  myWork: "enfold-work-management.work_orders.my_work",
  places: "enfold-work-management.work_orders.places",
  assignableWorkers: "enfold-work-management.work_orders.assignable_workers",
  get: "enfold-work-management.work_orders.get",
  create: "enfold-work-management.work_orders.create",
  update: "enfold-work-management.work_orders.update",
  createTask: "enfold-work-management.work_orders.tasks.create",
  updateTask: "enfold-work-management.work_orders.tasks.update",
  deleteTask: "enfold-work-management.work_orders.tasks.delete",
  assign: "enfold-work-management.work_orders.assignments.create",
  revokeAssignment: "enfold-work-management.work_orders.assignments.revoke",
} as const;

export const WORK_ORDER_STATUSES = [
  "open",
  "assigned",
  "in_progress",
  "on_hold",
  "completed",
  "changes_requested",
  "cancelled",
] as const;

export const TASK_STATUSES = [
  "open",
  "assigned",
  "in_progress",
  "on_hold",
  "completed",
  "cancelled",
] as const;

export const PRIORITIES = ["low", "normal", "high", "urgent"] as const;

export const ASSIGNMENT_ROLES = [
  "lead_manager",
  "supporting_manager",
  "task_owner",
  "assignee",
  "reviewer",
  "follower",
] as const;

export function formatStatus(status: string) {
  return titleCase(status);
}

export function statusVariant(status: string) {
  if (status === "completed") return "success" as const;
  if (["in_progress", "assigned"].includes(status)) return "info" as const;
  if (["on_hold", "changes_requested"].includes(status)) return "warning" as const;
  if (status === "cancelled") return "secondary" as const;
  return "outline" as const;
}

export function priorityVariant(priority: string) {
  if (priority === "urgent") return "danger" as const;
  if (priority === "high") return "warning" as const;
  if (priority === "low") return "secondary" as const;
  return "neutral" as const;
}

export function isOverdue(dueAt?: string | null, status?: string) {
  return Boolean(
    dueAt &&
    new Date(dueAt).getTime() < Date.now() &&
    !["completed", "cancelled"].includes(status ?? ""),
  );
}

export function formatDate(value?: string | null) {
  if (!value) return "No due date";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "No due date";
  return formatDateTime(value);
}

export function errorMessage(reason: unknown, fallback: string) {
  return parseApiError(reason).message || fallback;
}

export function eventLabel(
  type: string,
  details?: Record<string, unknown> | null,
) {
  if (type.endsWith("status_changed")) {
    return `Status changed${details?.to ? ` to ${formatStatus(String(details.to))}` : ""}`;
  }
  if (type === "work_order.updated") {
    const fields = Array.isArray(details?.fields)
      ? details.fields.map((field) => titleCase(String(field))).join(", ")
      : "";
    return fields ? `Work order updated: ${fields}` : "Work order updated";
  }
  if (type === "task.updated") {
    const fields = Array.isArray(details?.fields)
      ? details.fields.map((field) => titleCase(String(field))).join(", ")
      : "";
    return fields ? `Task updated: ${fields}` : "Task updated";
  }
  if (type === "assignment.revoked") {
    return details?.reason
      ? `Assignment revoked: ${details.reason}`
      : "Assignment revoked";
  }
  if (type === "assignment.lead_manager_replaced") {
    return "Lead manager replaced";
  }
  return titleCase(type.replaceAll(".", " "));
}
