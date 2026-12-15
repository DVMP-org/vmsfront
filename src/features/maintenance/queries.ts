"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { placesApi } from "@/features/places/api";
import { parseApiError } from "@/lib/error-utils";
import {
  maintenanceApi,
  type MaintenanceAttachmentKind,
  type MaintenanceCreateInput,
  type MaintenanceDomain,
  type MaintenanceUpdateInput,
} from "./api";

const maintenanceKeys = {
  all: ["maintenance"] as const,
  tree: (siteId?: string) => ["maintenance-property-tree", siteId] as const,
  list: (siteId: string | undefined, params: Parameters<typeof maintenanceApi.list>[0]) =>
    ["maintenance", siteId, "list", params] as const,
  summary: (siteId?: string, domain?: MaintenanceDomain) =>
    ["maintenance", siteId, domain, "summary"] as const,
  detail: (siteId: string, requestId?: string) =>
    ["maintenance", siteId, "detail", requestId] as const,
  attachments: (requestId?: string) =>
    ["maintenance", "attachments", requestId] as const,
  thumbnail: (requestId?: string, attachmentId?: string) =>
    ["maintenance", "thumbnail", requestId, attachmentId] as const,
};

export function useMaintenanceTree(siteId?: string) {
  return useQuery({
    queryKey: maintenanceKeys.tree(siteId),
    queryFn: () => placesApi.tree(siteId!),
    enabled: Boolean(siteId),
    retry: false,
  });
}

export function useMaintenanceRequests(
  siteId: string | undefined,
  params: Parameters<typeof maintenanceApi.list>[0],
) {
  return useQuery({
    queryKey: maintenanceKeys.list(siteId, params),
    queryFn: () => maintenanceApi.list(params),
    enabled: Boolean(siteId),
    placeholderData: (previousData, previousQuery) => {
      const previousParams = previousQuery?.queryKey[3] as
        | Parameters<typeof maintenanceApi.list>[0]
        | undefined;
      if (!previousParams || previousQuery?.queryKey[1] !== siteId)
        return undefined;
      return JSON.stringify({ ...previousParams, page: undefined }) ===
        JSON.stringify({ ...params, page: undefined })
        ? previousData
        : undefined;
    },
    retry: false,
  });
}

export function useMaintenanceSummary(siteId: string | undefined, domain: MaintenanceDomain) {
  return useQuery({
    queryKey: maintenanceKeys.summary(siteId, domain),
    queryFn: async () => {
      const base = { page: 1, page_size: 1, domain };
      const [open, inProgress, awaitingApproval, urgent] = await Promise.all([
        maintenanceApi.list({ ...base, status: "open" }),
        maintenanceApi.list({ ...base, status: "in_progress" }),
        maintenanceApi.list({ ...base, status: "pending_approval" }),
        maintenanceApi.list({ ...base, priority: "urgent" }),
      ]);
      return {
        open: open.total,
        inProgress: inProgress.total,
        awaitingApproval: awaitingApproval.total,
        urgent: urgent.total,
      };
    },
    enabled: Boolean(siteId),
    retry: false,
  });
}

export function useMaintenanceDetail(siteId: string, requestId?: string) {
  return useQuery({
    queryKey: maintenanceKeys.detail(siteId, requestId),
    queryFn: () => maintenanceApi.get(requestId!),
    enabled: Boolean(requestId),
  });
}

export function useMaintenanceAttachments(requestId?: string) {
  return useQuery({
    queryKey: maintenanceKeys.attachments(requestId),
    queryFn: () => maintenanceApi.attachments(requestId!),
    enabled: Boolean(requestId),
  });
}

export function useMaintenanceAttachmentThumbnail(
  requestId?: string,
  attachmentId?: string,
) {
  return useQuery({
    queryKey: maintenanceKeys.thumbnail(requestId, attachmentId),
    queryFn: () => maintenanceApi.attachmentThumbnail(requestId!, attachmentId!),
    enabled: Boolean(requestId && attachmentId),
    // An attachment's bytes never change, so a fetched preview stays valid.
    staleTime: Infinity,
    retry: false,
  });
}

export function useUploadMaintenanceAttachment(requestId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      file,
      kind,
      onProgress,
    }: {
      file: File;
      kind: MaintenanceAttachmentKind;
      onProgress?: (percent: number) => void;
    }) =>
      maintenanceApi.uploadAttachment(requestId, file, kind, onProgress),
    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: maintenanceKeys.attachments(requestId),
      });
      toast.success("Evidence attached");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useDeleteMaintenanceAttachment(requestId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (attachmentId: string) =>
      maintenanceApi.deleteAttachment(requestId, attachmentId),
    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: maintenanceKeys.attachments(requestId),
      });
      toast.success("Evidence removed");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useCreateMaintenanceRequest(successLabel: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: MaintenanceCreateInput) => maintenanceApi.create(body),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: maintenanceKeys.all });
      toast.success(`${successLabel} created`);
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useUpdateMaintenanceRequest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: MaintenanceUpdateInput }) =>
      maintenanceApi.update(id, body),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: maintenanceKeys.all });
      toast.success("Maintenance request updated");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}
