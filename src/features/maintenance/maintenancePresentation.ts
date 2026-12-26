import { type FilterConfig } from "@/components/ui/DataTable";
import type { PlaceTreeNode } from "@/features/places/api";
import { type MaintenanceRequest } from "./api";

export const priorityTone = {
  low: "neutral",
  normal: "info",
  high: "warning",
  urgent: "danger",
} as const;

export const statusTone = {
  open: "warning",
  triaged: "info",
  assigned: "default",
  pending_approval: "warning",
  in_progress: "info",
  resolved: "success",
  closed: "neutral",
} as const;

export function sameFilters(left: FilterConfig[], right: FilterConfig[]) {
  if (left.length !== right.length) return false;
  const key = (filter: FilterConfig) =>
    `${filter.field}\u0000${filter.operator || "eq"}\u0000${String(filter.value ?? "")}`;
  const leftKeys = left.map(key).sort();
  const rightKeys = right.map(key).sort();
  return leftKeys.every((value, index) => value === rightKeys[index]);
}

export function ticketReference(request: MaintenanceRequest) {
  const compact = request.id.replaceAll("-", "");
  const suffix = /^[0-9a-f]{16,}$/i.test(compact)
    ? compact.slice(0, 8)
    : request.id.split("-").filter(Boolean).at(-1) || compact;
  return `MT-${suffix.toUpperCase()}`;
}

export function statusRank(status: MaintenanceRequest["status"]) {
  if (status === "open" || status === "triaged") return 0;
  if (status === "assigned" || status === "pending_approval") return 1;
  if (status === "in_progress") return 2;
  return 3;
}

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "S"
  );
}

export const allowedTransitions: Record<
  MaintenanceRequest["status"],
  MaintenanceRequest["status"][]
> = {
  open: [
    "triaged",
    "assigned",
    "pending_approval",
    "in_progress",
    "resolved",
    "closed",
  ],
  triaged: [
    "assigned",
    "pending_approval",
    "in_progress",
    "resolved",
    "closed",
  ],
  assigned: ["pending_approval", "in_progress", "resolved", "closed"],
  pending_approval: ["assigned", "in_progress", "resolved", "closed"],
  in_progress: ["assigned", "resolved", "closed"],
  resolved: ["closed"],
  closed: [],
};

export function transitionAllows(
  current: MaintenanceRequest["status"],
  candidate: string,
) {
  return allowedTransitions[current].includes(
    candidate as MaintenanceRequest["status"],
  );
}

export function findProperty(
  nodes: PlaceTreeNode[],
  id?: string,
): PlaceTreeNode | null {
  if (!id) return null;
  for (const node of nodes) {
    if (node.id === id) return node;
    const child = findProperty(node.children, id);
    if (child) return child;
  }
  return null;
}

export function flatten(node: PlaceTreeNode | null): PlaceTreeNode[] {
  if (!node) return [];
  return [node, ...node.children.flatMap(flatten)];
}

export function filterValue(filters: FilterConfig[], field: string) {
  return filters.find((filter) => filter.field === field)?.value as
    string | undefined;
}
