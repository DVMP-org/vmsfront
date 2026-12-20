import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { PermissionDictionary } from "@/types";

import {
  managersApi,
  type SiteRoleInput,
} from "./api";

const roleKeys = {
  all: ["site-roles"] as const,
  permissions: (siteId: string) => ["site-role-permissions", siteId] as const,
};

export function useSiteRoles(
  siteId: string | undefined,
  params: {
    page: number;
    pageSize: number;
    search?: string;
    audience?: "admin" | "employee";
  },
  enabled: boolean,
) {
  return useQuery({
    queryKey: [...roleKeys.all, siteId ?? "no-site", params],
    queryFn: () => managersApi.roles(params),
    enabled: Boolean(siteId && enabled),
    placeholderData: (previousData, previousQuery) => {
      const previousParams = previousQuery?.queryKey[2] as
        | typeof params
        | undefined;
      if (!previousParams || previousQuery?.queryKey[1] !== (siteId ?? "no-site"))
        return undefined;
      return JSON.stringify({ ...previousParams, page: undefined }) ===
        JSON.stringify({ ...params, page: undefined })
        ? previousData
        : undefined;
    },
    retry: false,
  });
}

export function useSiteRolePermissions(
  siteId: string | undefined,
  enabled: boolean,
) {
  return useQuery<PermissionDictionary>({
    queryKey: siteId ? roleKeys.permissions(siteId) : [...roleKeys.permissions("no-site")],
    queryFn: async () => (await managersApi.rolePermissions()).permissions,
    enabled: Boolean(siteId && enabled),
    retry: false,
    staleTime: 60_000,
  });
}

function useInvalidateSiteRoles(siteId: string | undefined) {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: roleKeys.all }),
      ...(siteId
        ? [
            queryClient.invalidateQueries({
              queryKey: ["site-managers", siteId],
            }),
            queryClient.invalidateQueries({
              queryKey: ["site-employees", siteId],
            }),
          ]
        : []),
    ]);
  };
}

export function useCreateSiteRole(siteId: string | undefined) {
  const invalidate = useInvalidateSiteRoles(siteId);
  return useMutation({
    mutationFn: (input: SiteRoleInput) => managersApi.createRole(input),
    onSuccess: invalidate,
  });
}

export function useUpdateSiteRole(siteId: string | undefined) {
  const invalidate = useInvalidateSiteRoles(siteId);
  return useMutation({
    mutationFn: ({
      roleId,
      input,
    }: {
      roleId: string;
      input: Partial<SiteRoleInput>;
    }) => managersApi.updateRole(roleId, input),
    onSuccess: invalidate,
  });
}

export function useDeleteSiteRole(siteId: string | undefined) {
  const invalidate = useInvalidateSiteRoles(siteId);
  return useMutation({
    mutationFn: (roleId: string) => managersApi.deleteRole(roleId),
    onSuccess: invalidate,
  });
}
