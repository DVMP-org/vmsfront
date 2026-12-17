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
  event_type: string;
  details?: Record<string, unknown> | null;
  occurred_at: string;
};

export type WorkOrderAssignment = {
  id: string;
  task_id?: string | null;
  user_id: string;
  assignment_role: string;
  assigned_at: string;
  revoked_at?: string | null;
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

export const operations = {
  list: "enfold-work-management.work_orders.list",
  myWork: "enfold-work-management.work_orders.my_work",
  get: "enfold-work-management.work_orders.get",
  create: "enfold-work-management.work_orders.create",
  createTask: "enfold-work-management.work_orders.tasks.create",
  updateStatus: "enfold-work-management.work_orders.update_status",
  updateTaskStatus: "enfold-work-management.work_orders.tasks.update_status",
} as const;

export function formatStatus(status: string) {
  return status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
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
  return Boolean(dueAt && new Date(dueAt).getTime() < Date.now() && !["completed", "cancelled"].includes(status ?? ""));
}

export function formatDate(value?: string | null) {
  if (!value) return "No due date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "No due date";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
}
