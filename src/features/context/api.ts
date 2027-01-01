import { apiClient } from "@/lib/api-client";
import type { AssistantAvailability } from "@/features/ai-assistant/api";
import { ApiResponse, Organization } from "@/types";

export type UseCase =
  "residential" | "commercial" | "mixed_use" | "hospitality";

export interface ModuleGroup {
  key: string;
  label: string;
  modules: string[];
}

export interface ModuleDetail {
  key: string;
  label: string;
  description: string;
}

export interface ContextCatalog {
  contract_version: "vmscore.context/v2";
  module_groups: ModuleGroup[];
  specialist_groups: { value: UseCase; label: string; modules: string[] }[];
  use_cases: {
    value: UseCase;
    label: string;
    modules: string[];
    module_groups: ModuleGroup[];
  }[];
  building_types: { value: string; label: string; kinds: string[] }[];
  common_modules: string[];
  structure_kinds: { value: string; label: string }[];
}

export interface WorkspaceContext {
  contract_version: "vmscore.context/v2";
  organization_id: string;
  effective_use_case: UseCase | null;
  site_id: string | null;
  site_timezone: string | null;
  /**
   * The selected Site's slug. The public booking page is addressed by it, and a
   * Site administrator has no other way to learn it.
   */
  site_slug?: string | null;
  place_id: string | null;
  context_scope: "organization" | "administration" | "membership" | "employee";
  modules: string[];
  module_groups: ModuleGroup[];
  module_details: ModuleDetail[];
  /** Plugin slugs the selected Site has activated. */
  active_plugins: string[];
  assistant: AssistantAvailability;
  management?: {
    mode: "local" | "inherited" | "none";
    management_required: boolean;
    is_administrator: boolean;
    site_admin_id: string | null;
    selected_site: {
      id: string;
      name: string;
      slug: string;
      use_case: UseCase;
      parent_site_id: string | null;
    } | null;
    authoritative_site: {
      id: string;
      name: string;
      slug: string;
      use_case: UseCase;
      parent_site_id: string | null;
    } | null;
    administrators: Array<{
      site_admin_id: string;
      user_id: string;
      display_name: string;
      email: string | null;
      role: string;
    }>;
    roles: Array<{
      id: string;
      name: string;
      code: string;
      permissions: string[];
    }>;
    effective_permissions: string[];
  };
  roles?: Array<{
    id: string;
    name: string;
    code: string;
    permissions: string[];
  }>;
  effective_permissions?: string[];
}

export function workspacePermissions(
  context: WorkspaceContext | undefined,
): string[] {
  const roles = context?.management?.roles ?? context?.roles ?? [];
  // Role codes are authoritative for full Site authority, even when a stored
  // catalogue predates a newer permission key.
  if (
    roles.some(
      (role) => role.code === "site_admin" || role.code === "super_admin",
    )
  ) {
    return ["*"];
  }
  return (
    context?.management?.effective_permissions ??
    context?.effective_permissions ??
    []
  );
}

export const contextApi = {
  catalog: async () =>
    (await apiClient.get<ApiResponse<ContextCatalog>>("/catalog/use-cases"))
      .data,
  workspace: async (siteId?: string | null) =>
    (
      await apiClient.get<ApiResponse<WorkspaceContext>>("/workspace/context", {
        params: siteId ? { site_id: siteId } : {},
      })
    ).data,
  organization: async () =>
    (await apiClient.get<ApiResponse<Organization>>("/admin/organization"))
      .data,
  updateOrganization: async (body: {
    name: string;
    description: string | null;
  }) =>
    (
      await apiClient.patch<ApiResponse<Organization>>(
        "/admin/organization",
        body,
      )
    ).data,
};
