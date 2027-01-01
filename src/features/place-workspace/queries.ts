"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { accessJourneyApi } from "@/features/access-journey/api";
import { myChargesApi } from "@/features/charges/my-charges/api";
import { parseApiError } from "@/lib/error-utils";

import { placeWorkspaceApi } from "./api";

export const workspaceAgreementKeys = {
  leases: (placeId: string, partyId: string) =>
    ["place-leases", placeId, partyId] as const,
};

export const placeOverviewKeys = {
  announcements: (placeId: string, partyId: string) =>
    ["place-announcements", placeId, partyId] as const,
  charges: (placeId: string, partyId: string) =>
    ["place-charges", placeId, partyId, 1] as const,
  invitations: (placeId: string, partyId: string) =>
    ["workspace", "visit-authorizations", placeId, partyId] as const,
  maintenance: (placeId: string) => ["place-maintenance", placeId, 1] as const,
  movements: (placeId: string, partyId: string) =>
    ["place-movements", placeId, partyId, 1] as const,
};

export function usePlaceOverviewAnnouncements(
  placeId: string,
  partyId: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: placeOverviewKeys.announcements(placeId, partyId),
    queryFn: () => placeWorkspaceApi.announcements(placeId),
    enabled,
    retry: false,
  });
}

export function usePlaceOverviewCharges(
  placeId: string,
  partyId: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: placeOverviewKeys.charges(placeId, partyId),
    queryFn: () => placeWorkspaceApi.charges(placeId, 1),
    enabled,
    retry: false,
  });
}

export function usePlaceOverviewInvitations(
  placeId: string,
  partyId: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: placeOverviewKeys.invitations(placeId, partyId),
    queryFn: () => accessJourneyApi.list(placeId),
    enabled,
    retry: false,
  });
}

export function usePlaceOverviewMaintenance(placeId: string, enabled: boolean) {
  return useQuery({
    queryKey: placeOverviewKeys.maintenance(placeId),
    queryFn: () => placeWorkspaceApi.maintenance(placeId, 1),
    enabled,
    retry: false,
  });
}

export function usePlaceOverviewMovements(
  placeId: string,
  partyId: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: placeOverviewKeys.movements(placeId, partyId),
    queryFn: () => placeWorkspaceApi.movements(placeId, 1),
    enabled,
    retry: false,
  });
}

export function usePayPlaceOverviewCharge() {
  return useMutation({
    mutationFn: myChargesApi.pay,
    onSuccess: (checkout) => window.location.assign(checkout.authorization_url),
  });
}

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
    onError: (error) => {
      const parsed = parseApiError(error);
      if (Object.keys(parsed.fieldErrors).length === 0) {
        toast.error(parsed.message);
      }
    },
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
