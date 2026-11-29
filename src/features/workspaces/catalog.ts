import type { Admin, WorkspaceRelationship } from "@/types";
import { titleCase } from "@/lib/strings";

export type WorkspaceArea = "management" | "occupancy" | "staff" | "guest";

export interface WorkspaceCard {
  key: string;
  area: WorkspaceArea;
  title: string;
  subtitle: string;
  roleLabel: string;
  href: string;
  relationship?: WorkspaceRelationship;
  place?: WorkspaceCardPlace;
}

export type WorkspaceCardPlace = Partial<PropertyWorkspacePlace> &
  Pick<PropertyWorkspacePlace, "id" | "name">;

export interface PropertyAccess {
  area: WorkspaceArea;
  title: string;
  description: string;
  roleLabel: string;
  href: string;
}

export interface PropertyWorkspace {
  key: string;
  place: PropertyWorkspacePlace;
  placePath: PropertyWorkspacePlace[];
  accesses: PropertyAccess[];
}

export interface ManagedSiteWorkspace {
  assignment_id: string;
  role: "site_admin";
  site: {
    id: string;
    name: string;
    slug: string;
    parent_site_id: string | null;
    is_active: boolean;
    use_case: string;
  };
  effective_permissions: string[];
}

export type PropertyWorkspacePlace = Omit<
  WorkspaceRelationship["place"],
  "slug"
> & {
  slug?: string;
};

export function workspaceDisplayName(workspace: PropertyWorkspace): string {
  return qualifiedPlaceName(workspace.place, workspace.placePath);
}

export function qualifiedPlaceName(
  place: PropertyWorkspacePlace,
  placePath: PropertyWorkspacePlace[] = [place],
): string {
  if (place.kind === "site") return place.name;
  const siteName =
    place.site_name?.trim() ||
    placePath.find((ancestor) => ancestor.kind === "site")?.name;
  return siteName ? `${siteName} - ${place.name}` : place.name;
}

const OCCUPANCY_ROLES = new Set([
  "resident",
  "resident_of",
  "owner",
  "tenant",
  "member",
  "member_of",
  "household_member",
]);
const STAFF_ROLES = new Set([
  "employee",
  "staff",
  "hotel_staff",
  "operator",
  "manager",
  "contractor",
]);
const GUEST_ROLES = new Set(["guest", "guest_of"]);
const ADMIN_RELATIONSHIP_ROLES = new Set(["admin", "super_admin"]);

/**
 * Only current guest relationships create guest workspaces. Ended stays remain
 * in the hotel's history, but should not reappear in a guest's workspace menu.
 * Repeated active relationships for the same Place are collapsed to one item.
 */
export function deduplicateGuestWorkspaces(
  relationships: WorkspaceRelationship[],
): WorkspaceRelationship[] {
  const preferredByPlace = new Map<string, WorkspaceRelationship>();
  for (const relationship of relationships) {
    if (!GUEST_ROLES.has(relationship.role.toLowerCase())) continue;
    if (relationship.status.toLowerCase() !== "active") continue;
    const existing = preferredByPlace.get(relationship.place.id);
    const updatedAt = Date.parse(relationship.updated_at) || 0;
    const existingUpdatedAt = existing
      ? Date.parse(existing.updated_at) || 0
      : -1;
    if (!existing || updatedAt > existingUpdatedAt) {
      preferredByPlace.set(relationship.place.id, relationship);
    }
  }
  const preferredIds = new Set(
    [...preferredByPlace.values()].map((relationship) => relationship.id),
  );
  const emittedPlaces = new Set<string>();
  return relationships.filter((relationship) => {
    if (!GUEST_ROLES.has(relationship.role.toLowerCase())) return true;
    if (relationship.status.toLowerCase() !== "active") return false;
    if (
      !preferredIds.has(relationship.id) ||
      emittedPlaces.has(relationship.place.id)
    ) {
      return false;
    }
    emittedPlaces.add(relationship.place.id);
    return true;
  });
}

export function guestWorkspaceTitle(
  relationship: WorkspaceRelationship,
  relationships: WorkspaceRelationship[],
): string {
  const place = relationship.place;
  const sameNamePlaces = relationships.filter(
    (candidate) =>
      GUEST_ROLES.has(candidate.role.toLowerCase()) &&
      candidate.place.name.trim().toLocaleLowerCase() ===
        place.name.trim().toLocaleLowerCase(),
  );
  const hasDistinctPlaces = new Set(
    sameNamePlaces.map((candidate) => candidate.place.id),
  ).size > 1;
  if (!hasDistinctPlaces) return `Stay at ${place.name}`;

  const slug = place.slug?.trim();
  const qualifier =
    slug && slug.toLocaleLowerCase() !== place.name.trim().toLocaleLowerCase()
      ? titleCase(slug.replaceAll("-", " ").replaceAll("_", " "))
      : `#${place.id.slice(-4).toUpperCase()}`;
  return `Stay at ${place.name} · ${qualifier}`;
}

export function areaForRelationship(
  relationship: WorkspaceRelationship,
): WorkspaceArea {
  const role = relationship.role.toLowerCase();
  if (GUEST_ROLES.has(role)) return "guest";
  if (STAFF_ROLES.has(role)) return "staff";
  if (OCCUPANCY_ROLES.has(role)) return "occupancy";
  return "occupancy";
}

export function roleLabel(role: string): string {
  const labels: Record<string, string> = {
    admin: "Administrator",
    super_admin: "Super administrator",
    guest_of: "Guest",
    resident_of: "Resident",
    member_of: "Member",
    hotel_staff: "Hotel staff",
  };
  return (
    labels[role.toLowerCase()] ||
    role
      .replaceAll("_", " ")
      .replace(/\b\w/g, (character) => character.toUpperCase())
  );
}

export function canOpenManagementDashboard(
  siteId: string | null | undefined,
  isSiteAdministrator: boolean | undefined,
): boolean {
  return !!siteId && !!isSiteAdministrator;
}

export function buildWorkspaceCards(
  admin: Admin | null | undefined,
  relationships: WorkspaceRelationship[],
  managementPlace?: WorkspaceCardPlace | null,
): WorkspaceCard[] {
  const cards: WorkspaceCard[] = [];
  const uniqueRelationships = deduplicateGuestWorkspaces(relationships);
  if (admin && managementPlace) {
    const managementRole = admin.role?.name || "Administrator";
    cards.push({
      key: `management:${managementPlace.id}`,
      area: "management",
      title: `${managementPlace.name} management`,
      subtitle: "Property people, finance, access and operating workflows.",
      roleLabel:
        managementRole === "Super Admin"
          ? "Super administrator"
          : managementRole,
      href: managementPlace?.id
        ? `/admin?site_id=${managementPlace.id}`
        : "/admin",
      place: managementPlace,
    });
  }

  for (const relationship of uniqueRelationships) {
    if (ADMIN_RELATIONSHIP_ROLES.has(relationship.role.toLowerCase())) {
      continue;
    }
    const area = areaForRelationship(relationship);
    cards.push({
      key: `${area}:${relationship.id}`,
      area,
      title:
        area === "guest"
          ? guestWorkspaceTitle(relationship, uniqueRelationships)
          : area === "staff"
            ? `Work at ${relationship.place.name}`
            : relationship.place.name,
      subtitle:
        area === "guest"
          ? "Guest access, stay information and arrival details."
          : area === "staff"
            ? "Operational access without organization-wide administration."
            : "Your permitted occupancy and property access.",
      roleLabel: roleLabel(relationship.role),
      href: `/workspace/${relationship.place.id}`,
      relationship,
    });
  }
  return cards;
}

export const workspaceAreaMeta: Record<
  WorkspaceArea,
  { title: string; description: string }
> = {
  management: {
    title: "Management",
    description:
      "Administrative access is separate from occupancy and guest access.",
  },
  occupancy: {
    title: "Occupancy & tenancy",
    description: "Resident, owner, tenant and member workspaces.",
  },
  staff: {
    title: "Staff access",
    description: "Operational access for employees and assigned teams.",
  },
  guest: {
    title: "Hospitality stays",
    description:
      "Guest access only. Reservations and room changes remain with hotel staff.",
  },
};

export function buildPropertyWorkspaces({
  relationships,
  managedSites = [],
  managementRole: managementRoleOverride,
}: {
  relationships: WorkspaceRelationship[];
  managedSites?: ManagedSiteWorkspace[];
  managementRole?: string | null;
}): PropertyWorkspace[] {
  const byPlace = new Map<string, PropertyWorkspace>();
  const managedPlaceById = new Map<string, PropertyWorkspacePlace>();
  const hierarchyFor = (place: PropertyWorkspacePlace) => {
    const path: PropertyWorkspacePlace[] = [];
    const seen = new Set<string>();
    let current: PropertyWorkspacePlace | undefined =
      managedPlaceById.get(place.id) || place;
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      path.unshift(current);
      current = current.parent_id
        ? managedPlaceById.get(current.parent_id)
        : undefined;
    }
    return path;
  };
  const ensure = (place: PropertyWorkspacePlace) => {
    const current = byPlace.get(place.id);
    if (current) return current;
    const managedPlace = managedPlaceById.get(place.id);
    const mergedPlace = managedPlace ? { ...place, ...managedPlace } : place;
    const workspace: PropertyWorkspace = {
      key: place.id,
      place: mergedPlace,
      placePath: hierarchyFor(mergedPlace),
      accesses: [],
    };
    byPlace.set(place.id, workspace);
    return workspace;
  };
  const managementRole = managementRoleOverride?.trim() || "Site administrator";
  const managementAccess = (label: string): PropertyAccess => ({
    area: "management",
    title: "Management console",
    description:
      "Properties, people, billing, access control and organization operations.",
    roleLabel:
      label === "Super Admin" ? "Super administrator" : roleLabel(label),
    href: "/admin",
  });

  for (const relationship of relationships) {
    const role = relationship.role.toLowerCase();
    const workspace = ensure(relationship.place);
    if (ADMIN_RELATIONSHIP_ROLES.has(role)) {
      continue;
    }
    const area = areaForRelationship(relationship);
    const roleText = roleLabel(relationship.role);
    const title =
      area === "guest"
        ? "Guest stay"
        : area === "staff"
          ? "Staff workspace"
          : roleText === "Tenant"
            ? "Tenancy workspace"
            : roleText === "Owner"
              ? "Owner workspace"
              : "Resident workspace";
    const description =
      area === "guest"
        ? "Stay and arrival details. Bookings and room assignment stay with hotel staff."
        : area === "staff"
          ? "Assigned operational tools. Organization management remains separate."
          : "Home, charges, visitors and access for your personal membership.";
    addAccess(workspace, {
      area,
      title,
      description,
      roleLabel: roleText,
      href: `/workspace/${relationship.place.id}`,
    });
  }

  for (const managed of managedSites) {
    const sitePlace: PropertyWorkspacePlace = {
      id: managed.site.id,
      name: managed.site.name,
      slug: managed.site.slug,
      kind: "site",
      is_active: managed.site.is_active,
      site_name: null,
      parent_id: managed.site.parent_site_id,
    };
    addAccess(ensure(sitePlace), managementAccess(managementRole));
  }

  const areaOrder: WorkspaceArea[] = [
    "management",
    "occupancy",
    "staff",
    "guest",
  ];
  return Array.from(byPlace.values())
    .filter((workspace) => workspace.accesses.length)
    .sort((left, right) => {
      const leftManaged = left.accesses.some(
        (access) => access.area === "management",
      );
      const rightManaged = right.accesses.some(
        (access) => access.area === "management",
      );
      return Number(rightManaged) - Number(leftManaged);
    })
    .map((workspace) => ({
      ...workspace,
      accesses: workspace.accesses.sort(
        (left, right) =>
          areaOrder.indexOf(left.area) - areaOrder.indexOf(right.area),
      ),
    }));
}

function addAccess(workspace: PropertyWorkspace, access: PropertyAccess) {
  const current = workspace.accesses.find(
    (item) => item.area === access.area && item.href === access.href,
  );
  if (current) {
    const labels = new Set(current.roleLabel.split(" · "));
    labels.add(access.roleLabel);
    current.roleLabel = Array.from(labels).join(" · ");
    return;
  }
  workspace.accesses.push(access);
}
