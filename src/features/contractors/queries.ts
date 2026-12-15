"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { parseApiError } from "@/lib/error-utils";

import {
  contractorsApi,
  type ContractorInput,
  type ContractorUpdateInput,
} from "./api";

export const contractorKeys = {
  site: (siteId?: string | null) => ["contractors", siteId ?? "no-site"] as const,
  list: (siteId: string | null | undefined, params: Parameters<typeof contractorsApi.list>[0]) =>
    ["contractors", siteId ?? "no-site", "list", params] as const,
  summary: (siteId?: string | null) =>
    ["contractors", siteId ?? "no-site", "summary"] as const,
};

/** Contractors belong to the selected Site; pass it so caches never leak. */
export function useContractors(
  siteId: string | null | undefined,
  params: Parameters<typeof contractorsApi.list>[0],
) {
  return useQuery({
    queryKey: contractorKeys.list(siteId, params),
    queryFn: () => contractorsApi.list(params),
    enabled: Boolean(siteId),
    placeholderData: (previousData, previousQuery) => {
      const previousParams = previousQuery?.queryKey[3] as
        | Parameters<typeof contractorsApi.list>[0]
        | undefined;
      if (!previousParams || previousQuery?.queryKey[1] !== (siteId ?? "no-site"))
        return undefined;
      return JSON.stringify({ ...previousParams, page: undefined }) ===
        JSON.stringify({ ...params, page: undefined })
        ? previousData
        : undefined;
    },
    staleTime: 30_000,
  });
}

export function useContractorSummary(siteId?: string | null) {
  return useQuery({
    queryKey: contractorKeys.summary(siteId),
    queryFn: async () => {
      const [registered, active] = await Promise.all([
        contractorsApi.list({ page: 1, page_size: 1 }),
        contractorsApi.list({ page: 1, page_size: 1, status: "active" }),
      ]);
      return { registered: registered.total, active: active.total };
    },
    enabled: Boolean(siteId),
    staleTime: 30_000,
  });
}

export function useCreateContractor(siteId?: string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ContractorInput) => contractorsApi.create(input),
    onSuccess: async (contractor) => {
      await client.invalidateQueries({ queryKey: contractorKeys.site(siteId) });
      toast.success(`${contractor.contact_name} was invited as a contractor`);
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useUpdateContractor(siteId?: string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: ContractorUpdateInput & { id: string }) =>
      contractorsApi.update(id, input),
    onSuccess: async (contractor) => {
      await client.invalidateQueries({ queryKey: contractorKeys.site(siteId) });
      toast.success(`${contractor.contact_name} updated`);
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useRevokeContractor(siteId?: string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => contractorsApi.revoke(id),
    onSuccess: async (contractor) => {
      await client.invalidateQueries({ queryKey: contractorKeys.site(siteId) });
      toast.success(`${contractor.contact_name}'s access was revoked`);
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useResendContractorDocumentLink(siteId?: string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => contractorsApi.resendDocumentLink(id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: contractorKeys.site(siteId) });
      toast.success("A new document review link was emailed to the contractor");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}
