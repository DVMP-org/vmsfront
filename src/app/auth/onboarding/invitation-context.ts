import { humanize } from "@/lib/strings";
import type { CurrentUserContext } from "@/types";

export interface InvitationSummary {
  organizationName: string | null;
  siteName: string | null;
  roleName: string | null;
}

function placeRoleLabel(role: string) {
  const normalized = role.trim().toLowerCase();
  if (["resident", "resident_of", "occupant"].includes(normalized)) {
    return "Resident";
  }
  if (["guest", "guest_of"].includes(normalized)) {
    return "Guest";
  }
  return humanize(role);
}

/**
 * Names who the invitation belongs to before the person activates the
 * account. The server owns the assignment; this only presents the context it
 * returns, without inventing a Site or role when none exists yet.
 */
export function invitationSummary(
  context: CurrentUserContext | null,
): InvitationSummary {
  const sites = new Set<string>();
  const roles = new Set<string>();

  for (const workspace of context?.employee_workspaces ?? []) {
    if (workspace.site?.name) sites.add(workspace.site.name);
    for (const role of workspace.roles ?? []) {
      if (role.name) roles.add(role.name);
    }
  }

  for (const workspace of context?.site_workspaces ?? []) {
    if (workspace.site?.name) sites.add(workspace.site.name);
    roles.add("Site administrator");
  }

  for (const relationship of context?.workspaces ?? []) {
    const siteName = relationship.place?.site_name;
    if (siteName) sites.add(siteName);
    const role = relationship.role?.trim();
    if (role) roles.add(placeRoleLabel(role));
  }

  const adminRoles = context?.admin?.roles?.length
    ? context.admin.roles
    : context?.admin?.role
      ? [context.admin.role]
      : [];
  for (const role of adminRoles) {
    if (role.name) roles.add(role.name);
  }
  if (context?.admin && adminRoles.length === 0) {
    roles.add("Organization administrator");
  }

  return {
    organizationName: context?.organization?.name ?? null,
    siteName: sites.size
      ? Array.from(sites).join(" · ")
      : context?.admin
        ? "Organization-wide"
        : null,
    roleName: roles.size ? Array.from(roles).join(" · ") : null,
  };
}
