"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { parseApiError } from "@/lib/error-utils";
import {
  employeesApi,
  type SiteEmployeeInput,
  type SiteEmployeeUpdateInput,
} from "./api";

const employeeKeys = {
  all: ["site-employees"] as const,
  list: (siteId: string | undefined) =>
    ["site-employees", siteId ?? "no-site"] as const,
  roles: ["site-roles", "employee"] as const,
};

export function useSiteEmployees(siteId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: employeeKeys.list(siteId),
    queryFn: () => employeesApi.list(siteId!),
    enabled: Boolean(siteId && enabled),
    retry: false,
  });
}

export function useEmployeeRoles(siteId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: [...employeeKeys.roles, siteId ?? "no-site"],
    queryFn: async () => (await employeesApi.roles()).items,
    enabled: Boolean(siteId && enabled),
    retry: false,
    staleTime: 60_000,
  });
}

function useInvalidateEmployees(siteId: string | undefined) {
  const client = useQueryClient();
  return async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: employeeKeys.list(siteId) }),
      client.invalidateQueries({ queryKey: ["checkpoint-operators", siteId] }),
      client.invalidateQueries({ queryKey: ["maintenance"] }),
    ]);
  };
}

export function useAddSiteEmployee(siteId: string | undefined) {
  const invalidate = useInvalidateEmployees(siteId);
  return useMutation({
    mutationFn: (body: SiteEmployeeInput) => employeesApi.add(siteId!, body),
    onSuccess: async () => {
      await invalidate();
      toast.success("Site employee added");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useUpdateSiteEmployee(siteId: string | undefined) {
  const invalidate = useInvalidateEmployees(siteId);
  return useMutation({
    mutationFn: ({
      employeeId,
      body,
    }: {
      employeeId: string;
      body: SiteEmployeeUpdateInput;
    }) => employeesApi.update(siteId!, employeeId, body),
    onSuccess: async () => {
      await invalidate();
      toast.success("Site employee updated");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useReplaceSiteEmployeeRoles(siteId: string | undefined) {
  const invalidate = useInvalidateEmployees(siteId);
  return useMutation({
    mutationFn: ({
      employeeId,
      roleIds,
    }: {
      employeeId: string;
      roleIds: string[];
    }) => employeesApi.replaceRoles(siteId!, employeeId, roleIds),
    onSuccess: async () => {
      await invalidate();
      toast.success("Employee roles updated");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}
