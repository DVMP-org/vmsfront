"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { parseApiError } from "@/lib/error-utils";
import { staffApi, type StaffMaintenanceUpdate } from "./api";

const staffKeys = {
  all: ["staff"] as const,
  context: (siteId?: string) => ["staff", "context", siteId] as const,
  maintenance: (siteId?: string) =>
    ["staff", "maintenance", siteId] as const,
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

export function useStaffMaintenance(siteId: string | undefined) {
  return useQuery({
    queryKey: staffKeys.maintenance(siteId),
    queryFn: () => staffApi.maintenance(siteId!),
    enabled: Boolean(siteId),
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
      toast.success("Work order updated");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}
