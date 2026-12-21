"use client";

import { useEffect } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";

import { parseApiError } from "@/lib/error-utils";
import {
  employeesApi,
  type EmployeeBadgeIssueInput,
  type SiteEmployeeEventListParams,
  type SiteEmployeeImport,
  type SiteEmployeeInput,
  type SiteEmployeeListParams,
  type SiteEmployeeUpdateInput,
} from "./api";

const employeeKeys = {
  all: ["site-employees"] as const,
  list: (siteId: string | undefined) =>
    ["site-employees", siteId ?? "no-site"] as const,
  listPage: (siteId: string | undefined, params: SiteEmployeeListParams) =>
    [...employeeKeys.list(siteId), params] as const,
  imports: (siteId: string | undefined) =>
    ["site-employee-imports", siteId ?? "no-site"] as const,
  importsPage: (
    siteId: string | undefined,
    params: SiteEmployeeEventListParams,
  ) => [...employeeKeys.imports(siteId), params] as const,
  importRun: (siteId: string | undefined, importId: string | undefined) =>
    [
      "site-employee-import",
      siteId ?? "no-site",
      importId ?? "no-import",
    ] as const,
  overview: (
    siteId: string | undefined,
    employeeId: string | undefined,
  ) =>
    [
      "site-employee-overview",
      siteId ?? "no-site",
      employeeId ?? "no-employee",
    ] as const,
  overviews: (siteId: string | undefined) =>
    ["site-employee-overview", siteId ?? "no-site"] as const,
  events: (
    siteId: string | undefined,
    employeeId: string | undefined,
  ) =>
    [
      "site-employee-events",
      siteId ?? "no-site",
      employeeId ?? "no-employee",
    ] as const,
  eventsPage: (
    siteId: string | undefined,
    employeeId: string | undefined,
    params: SiteEmployeeEventListParams,
  ) => [...employeeKeys.events(siteId, employeeId), params] as const,
  allEvents: (siteId: string | undefined) =>
    ["site-employee-events", siteId ?? "no-site"] as const,
  workforce: (siteId: string | undefined) =>
    ["site-workforce-overview", siteId ?? "no-site"] as const,
  badges: (siteId: string | undefined, employeeId: string | undefined) =>
    [
      "site-employee-badges",
      siteId ?? "no-site",
      employeeId ?? "no-employee",
    ] as const,
  allBadges: (siteId: string | undefined) =>
    ["site-employee-badges", siteId ?? "no-site"] as const,
  roles: ["site-roles", "employee"] as const,
};

export function useSiteEmployees(
  siteId: string | undefined,
  params: SiteEmployeeListParams = {},
  enabled = true,
) {
  return useQuery({
    queryKey: employeeKeys.listPage(siteId, params),
    queryFn: () => employeesApi.list(siteId!, params),
    enabled: Boolean(siteId && enabled),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useWorkforceOverview(
  siteId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: employeeKeys.workforce(siteId),
    queryFn: () => employeesApi.workforceOverview(siteId!),
    enabled: Boolean(siteId && enabled),
    retry: false,
  });
}

export function useSiteEmployeeOverview(
  siteId: string | undefined,
  employeeId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: employeeKeys.overview(siteId, employeeId),
    queryFn: () => employeesApi.overview(siteId!, employeeId!),
    enabled: Boolean(siteId && employeeId && enabled),
    retry: false,
  });
}

export function useSiteEmployeeEvents(
  siteId: string | undefined,
  employeeId: string | undefined,
  params: SiteEmployeeEventListParams = {},
  enabled = true,
) {
  return useQuery({
    queryKey: employeeKeys.eventsPage(siteId, employeeId, params),
    queryFn: () => employeesApi.events(siteId!, employeeId!, params),
    enabled: Boolean(siteId && employeeId && enabled),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useSiteEmployeeImports(
  siteId: string | undefined,
  params: SiteEmployeeEventListParams = {},
  enabled = true,
) {
  return useQuery({
    queryKey: employeeKeys.importsPage(siteId, params),
    queryFn: () => employeesApi.listImports(siteId!, params),
    enabled: Boolean(siteId && enabled),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useStartSiteEmployeeImport(siteId: string | undefined) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      if (!siteId) throw new Error("Select a Site before importing employees.");
      return employeesApi.startImport(siteId, file);
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: employeeKeys.imports(siteId) });
      toast.success("Employee import queued");
    },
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
    if (status !== "completed" && status !== "failed") return;
    void client.invalidateQueries({ queryKey: employeeKeys.imports(siteId) });
    if (status !== "completed") return;
    void Promise.all([
      client.invalidateQueries({ queryKey: employeeKeys.list(siteId) }),
      client.invalidateQueries({ queryKey: employeeKeys.workforce(siteId) }),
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
      client.invalidateQueries({ queryKey: employeeKeys.workforce(siteId) }),
      client.invalidateQueries({ queryKey: employeeKeys.overviews(siteId) }),
      client.invalidateQueries({ queryKey: employeeKeys.allEvents(siteId) }),
      client.invalidateQueries({ queryKey: employeeKeys.allBadges(siteId) }),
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

export function useResendSiteEmployeeOnboarding(
  siteId: string | undefined,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (employeeId: string) =>
      employeesApi.resendOnboarding(siteId!, employeeId),
    onSuccess: async (_data, employeeId) => {
      await Promise.all([
        client.invalidateQueries({
          queryKey: employeeKeys.overview(siteId, employeeId),
        }),
        client.invalidateQueries({
          queryKey: employeeKeys.events(siteId, employeeId),
        }),
      ]);
      toast.success("Onboarding email sent");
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

function useInvalidateEmployeeBadges(
  siteId: string | undefined,
  employeeId: string | undefined,
) {
  const client = useQueryClient();
  return async () => {
    await Promise.all([
      client.invalidateQueries({
        queryKey: employeeKeys.badges(siteId, employeeId),
      }),
      client.invalidateQueries({
        queryKey: employeeKeys.overview(siteId, employeeId),
      }),
      client.invalidateQueries({
        queryKey: employeeKeys.events(siteId, employeeId),
      }),
      client.invalidateQueries({ queryKey: employeeKeys.workforce(siteId) }),
    ]);
  };
}

export function useIssueEmployeeBadge(
  siteId: string | undefined,
  employeeId: string | undefined,
) {
  const invalidate = useInvalidateEmployeeBadges(siteId, employeeId);
  return useMutation({
    mutationFn: (body: EmployeeBadgeIssueInput) =>
      employeesApi.issueBadge(siteId!, employeeId!, body),
    onSuccess: invalidate,
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useUpdateEmployeeBadge(
  siteId: string | undefined,
  employeeId: string | undefined,
) {
  const invalidate = useInvalidateEmployeeBadges(siteId, employeeId);
  return useMutation({
    mutationFn: ({
      credentialId,
      action,
    }: {
      credentialId: string;
      action: "suspend" | "revoke" | "replace";
    }) => employeesApi.updateBadge(siteId!, employeeId!, credentialId, action),
    onSuccess: invalidate,
    onError: (error) => toast.error(parseApiError(error).message),
  });
}
