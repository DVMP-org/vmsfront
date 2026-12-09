"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { parseApiError } from "@/lib/error-utils";

import { placeWorkspaceApi } from "./api";

export const workspaceAgreementKeys = {
  leases: (placeId: string, partyId: string) =>
    ["place-leases", placeId, partyId] as const,
};

/** The caller's own agreements on this Place. */
export function useLeaseAgreements(
  placeId: string | null | undefined,
  partyId: string | null | undefined,
) {
  return useQuery({
    queryKey: workspaceAgreementKeys.leases(
      placeId ?? "none",
      partyId ?? "none",
    ),
    queryFn: () => placeWorkspaceApi.leases(placeId!),
    enabled: Boolean(placeId && partyId),
    retry: false,
  });
}

/** Accept the offer; leaseable Places prepare charge schedules for payment. */
export function useAcceptLease(
  placeId: string | null | undefined,
  partyId: string | null | undefined,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      leaseId,
      chargeLines,
    }: {
      leaseId: string;
      chargeLines?: Array<{ line_id: string; cadence: string }>;
    }) =>
      placeWorkspaceApi.acceptLease(placeId!, leaseId, {
        charge_lines: chargeLines ?? [],
      }),
    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: workspaceAgreementKeys.leases(
          placeId ?? "none",
          partyId ?? "none",
        ),
      });
      await client.invalidateQueries({
        queryKey: ["place-charges", placeId ?? "none"],
      });
      toast.success(
        "You accepted the lease terms. Any required charges are available in My charges.",
      );
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useActivateLease(
  placeId: string | null | undefined,
  partyId: string | null | undefined,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (leaseId: string) =>
      placeWorkspaceApi.activateLease(placeId!, leaseId),
    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: workspaceAgreementKeys.leases(
          placeId ?? "none",
          partyId ?? "none",
        ),
      });
      await client.invalidateQueries({
        queryKey: ["place-charges", placeId ?? "none"],
      });
      toast.success("Lease activated");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useAcknowledgeLeaseDocument(
  placeId: string | null | undefined,
  partyId: string | null | undefined,
  leaseId: string,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (documentId: string) =>
      placeWorkspaceApi.acknowledgeLeaseDocument(placeId!, leaseId, documentId),
    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: workspaceAgreementKeys.leases(
          placeId ?? "none",
          partyId ?? "none",
        ),
      });
      toast.success("Document acknowledged");
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}
