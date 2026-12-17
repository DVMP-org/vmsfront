export type WorkOrder = {
  id: string;
  reference: string;
  title: string;
  description?: string | null;
  status: string;
  priority: string;
  due_at?: string | null;
  place_name?: string | null;
  assignee_name?: string | null;
  tasks?: Array<{
    id: string;
    title: string;
    status: string;
    assignee_name?: string | null;
  }>;
};

export const operations = {
  list: "enfold-work-management.work_orders.list",
  create: "enfold-work-management.work_orders.create",
  createTask: "enfold-work-management.work_orders.tasks.create",
} as const;

export function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}
