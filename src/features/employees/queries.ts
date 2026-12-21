"use client";

import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { parseApiError } from "@/lib/error-utils";
import {
  employeesApi,
  type EmployeeBadgeIssueInput,
  type SiteEmployeeImport,
  type SiteEmployeeInput,
  type SiteEmployeeUpdateInput,
} from "./api";

const employeeKeys = {
  all: ["site-employees"] as const,
  list: (siteId: string | undefined) =>
    ["site-employees", siteId ?? "no-site"] as const,
  importRun: (siteId: string | undefined, importId: string | undefined) =>
    [
      "site-employee-import",
      siteId ?? "no-site",
      importId ?? "no-import",
    ] as const,
  badges: (siteId: string | undefined, employeeId: string | undefined) =>
    [
      "site-employee-badges",
      siteId ?? "no-site",
      employeeId ?? "no-employee",
    ] as const,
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

export function useStartSiteEmployeeImport(siteId: string | undefined) {
  return useMutation({
    mutationFn: (file: File) => {
      if (!siteId) throw new Error("Select a Site before importing employees.");
      return employeesApi.startImport(siteId, file);
    },
    onSuccess: () => toast.success("Employee import queued"),
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useSiteEmployeeImport(
  siteId: string | undefined,
  importId: string | null | undefined,
) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: employeeKeys.importRun(siteId, importId ?? undefined),
    queryFn: () => employeesApi.getImport(siteId!, importId!),
    enabled: Boolean(siteId && importId),
    retry: false,
    refetchInterval: (current) => {
      const status = (current.state.data as SiteEmployeeImport | undefined)
        ?.status;
      return status === "queued" || status === "running" ? 1_500 : false;
    },
  });
  const status = query.data?.status;
  useEffect(() => {
    if (status !== "completed") return;
    void Promise.all([
      client.invalidateQueries({ queryKey: employeeKeys.list(siteId) }),
      client.invalidateQueries({ queryKey: ["checkpoint-operators", siteId] }),
      client.invalidateQueries({ queryKey: ["maintenance"] }),
    ]);
  }, [client, siteId, status]);
  return query;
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

export function useEmployeeBadges(
    siteId: string | undefined,
    employeeId: string | undefined,
    enabled = true,
) {
    return useQuery({
        queryKey: employeeKeys.badges(siteId, employeeId),
        queryFn: () => employeesApi.badges(siteId!, employeeId!),
        enabled: Boolean(siteId && employeeId && enabled),
        retry: false,
    });
}

export function useIssueEmployeeBadge(
    siteId: string | undefined,
    employeeId: string | undefined,
) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (body: EmployeeBadgeIssueInput) =>
            employeesApi.issueBadge(siteId!, employeeId!, body),
        onSuccess: async () => {
            await client.invalidateQueries({
                queryKey: employeeKeys.badges(siteId, employeeId),
            });
        },
        onError: (error) => toast.error(parseApiError(error).message),
    });
}

export function useUpdateEmployeeBadge(
    siteId: string | undefined,
    employeeId: string | undefined,
) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: ({
            credentialId,
            action,
        }: {
            credentialId: string;
            action: "suspend" | "revoke" | "replace";
        }) =>
            employeesApi.updateBadge(siteId!, employeeId!, credentialId, action),
        onSuccess: async () => {
            await client.invalidateQueries({
                queryKey: employeeKeys.badges(siteId, employeeId),
            });
        },
        onError: (error) => toast.error(parseApiError(error).message),
    });
}
