import { humanize } from "@/lib/strings";

export type StaffWorkspaceKind = "checkpoints" | "maintenance" | "mixed" | "generic";

export type StaffMovementLogScope = "assigned_gate" | "all_site";

export interface StaffPermissionGroup {
  label: string;
  actions: string[];
}

export function staffWorkspaceKind(
  sections: readonly string[],
): StaffWorkspaceKind {
  const maintenance = sections.includes("maintenance");
  const checkpoints = sections.includes("checkpoints");
  if (maintenance && checkpoints) return "mixed";
  if (checkpoints) return "checkpoints";
  if (maintenance) return "maintenance";
  return "generic";
}

/** Human-readable label for one explicit permission grant. */
export function permissionLabel(permission: string): string {
  if (permission === "*") return "Full Site access";
  const [resource, ...actions] = permission.split(".");
  const action = actions.join(" ");
  return action ? `${humanize(resource)} · ${humanize(action)}` : humanize(resource);
}

/** Group effective permissions by resource for the generic access page. */
export function groupedPermissions(
  permissions: readonly string[],
): StaffPermissionGroup[] {
  const groups = new Map<string, Set<string>>();
  for (const permission of permissions) {
    if (permission === "*") {
      groups.set("Full access", new Set(["Full Site access"]));
      continue;
    }
    const [resource, ...actions] = permission.split(".");
    const key = humanize(resource);
    const action = actions.length ? humanize(actions.join(" ")) : humanize(resource);
    const existing = groups.get(key) ?? new Set<string>();
    existing.add(action);
    groups.set(key, existing);
  }
  return Array.from(groups, ([label, actions]) => ({
    label,
    actions: Array.from(actions).sort((left, right) => left.localeCompare(right)),
  }));
}

export function movementLogScopeLabel(scope?: StaffMovementLogScope) {
  return scope === "all_site"
    ? "All Site checkpoints"
    : "Assigned checkpoint only";
}

export function staffStatusTone(
  status: string,
): "success" | "warning" | "neutral" {
  if (status === "active") return "success";
  if (status === "suspended") return "warning";
  return "neutral";
}

export function staffBadgeTypeLabel(type: string): string {
  if (type === "badge_qr") return "Badge QR";
  if (type === "permanent_code") return "Permanent code";
  return humanize(type);
}

export function staffBadgeStatusTone(
  status: string,
): "success" | "warning" | "danger" | "neutral" {
  if (status === "active") return "success";
  if (status === "suspended") return "warning";
  if (status === "revoked" || status === "expired") return "danger";
  return "neutral";
}
