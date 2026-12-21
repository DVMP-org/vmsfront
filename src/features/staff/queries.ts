"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { parseApiError } from "@/lib/error-utils";
import { staffApi, type StaffMaintenanceUpdate } from "./api";

const staffKeys = {
  all: ["staff"] as const,
  context: (siteId?: string) => ["staff", "context", siteId] as const,
  badges: (siteId?: string) => ["staff", "badges", siteId] as const,
  maintenance: (siteId?: string, page?: number) =>
    ["staff", "maintenance", siteId, page ?? 1] as const,
  movementLog: (siteId?: string, page?: number) =>
    ["staff", "movement-log", siteId, page] as const,
};

export function useStaffContext(siteId: string | undefined) {
  return useQuery({
    queryKey: staffKeys.context(siteId),
    queryFn: () => staffApi.context(siteId!),
    enabled: Boolean(siteId),
    retry: false,
  });
}

export function useStaffBadges(siteId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: staffKeys.badges(siteId),
    queryFn: () => staffApi.badges(siteId!),
    enabled: Boolean(siteId && enabled),
    retry: false,
  });
}

export function useStaffMaintenance(
  siteId: string | undefined,
  page = 1,
  enabled = true,
) {
  return useQuery({
    queryKey: staffKeys.maintenance(siteId, page),
    queryFn: () => staffApi.maintenance(siteId!, { page, page_size: 50 }),
    enabled: Boolean(siteId && enabled),
    placeholderData: (previousData) => previousData,
    retry: false,
  });
}

export function useStaffMovementLog(
  siteId: string | undefined,
  page: number,
  enabled = true,
) {
  return useQuery({
    queryKey: staffKeys.movementLog(siteId, page),
    queryFn: () => staffApi.movementLog(siteId!, { page }),
    enabled: Boolean(siteId && enabled),
    retry: false,
  });
}

export function useUpdateStaffMaintenance(siteId: string | undefined) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      requestId,
      body,
    }: {
      requestId: string;
      body: StaffMaintenanceUpdate;
    }) => staffApi.updateMaintenance(siteId!, requestId, body),
    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: staffKeys.maintenance(siteId),
      });
      toast.success("Maintenance request updated");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}
