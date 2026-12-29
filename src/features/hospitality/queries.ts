"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { unwrap } from "@/lib/api-envelope";
import { parseApiError } from "@/lib/error-utils";
import { placeGroupsApi } from "@/features/place-groups/api";
import { hospitalityApi } from "./api";
import { hospitalityPeopleApi } from "./people-api";
import { hospitalityService } from "./service";
import type { GuestDetail, GuestFolio } from "./contracts";

export const hospitalityRoomKeys = {
  all: ["hospitality", "rooms"] as const,
};

export function useStayExtensionRequests(
  contextKey: string,
  enabled: boolean,
  options: { stayId?: string; status?: string } = {},
) {
  return useQuery({
    queryKey: [
      "hospitality",
      contextKey,
      "stay-extension-requests",
      options.stayId ?? "all",
      options.status ?? "pending",
    ],
    queryFn: () =>
      hospitalityApi.extensionRequests.list({
        ...(options.stayId ? { stay_id: options.stayId } : {}),
        ...(options.status ? { status: options.status } : {}),
      }),
    enabled,
  });
}

export function useDecideStayExtensionRequest(contextKey: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      requestId: string;
      decision: "approve" | "decline";
    }) =>
      hospitalityApi.extensionRequests.decide(input.requestId, input.decision),
    onSuccess: async (_result, input) => {
      toast.success(
        input.decision === "approve"
          ? "Guest stay extension approved"
          : "Guest stay extension declined",
      );
      await queryClient.invalidateQueries({
        queryKey: ["hospitality", contextKey],
      });
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
      await queryClient.invalidateQueries({ queryKey: guestKeys.all });
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

/** Active and completed stays available from the guest billing register. */
export function useBillingStays(
  contextKey: string,
  page: number,
  status: "checked_in" | "checked_out",
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["hospitality-billing-stays", contextKey, page, status],
    queryFn: () => hospitalityApi.list(page, status),
    enabled,
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === contextKey &&
      previousQuery.queryKey[3] === status
        ? previousData
        : undefined,
  });
}

/** Site room inventory shared by the overview and Rooms register. */
export function useHospitalitySiteRooms(contextKey: string, enabled: boolean) {
  return useQuery({
    queryKey: ["hospitality-rooms", contextKey],
    queryFn: () => hospitalityApi.rooms.list(),
    enabled,
  });
}

/** Rooms that may be offered when a reservation needs one. */
export function useHospitalityRooms(enabled = true) {
  return useQuery({
    queryKey: hospitalityRoomKeys.all,
    queryFn: async () => unwrap(await hospitalityService.listRooms()),
    enabled,
  });
}

/** Room edits and category creation share the hospitality inventory cache. */
export function useSaveHospitalityRoom(roomId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (
      body: Parameters<typeof hospitalityApi.rooms.create>[0] & {
        status?: Parameters<typeof hospitalityApi.rooms.update>[1]["status"];
      },
    ) =>
      roomId
        ? hospitalityApi.rooms.update(roomId, body)
        : hospitalityApi.rooms.create(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: hospitalityRoomKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["hospitality-rooms"] });
    },
  });
}

export const hospitalityPeopleKeys = {
  all: ["hospitality-people"] as const,
  list: (contextKey: string) => ["hospitality-people", contextKey] as const,
};

/**
 * Housekeepers a room can be assigned to.
 *
 * The Rooms register and a stay's detail page both open the housekeeping
 * drawer, and both need the same option list. Keeping it here means the drawer
 * has one supplier instead of each screen rebuilding it from relationships.
 */
export function useHousekeepingAssignees(contextKey: string, enabled = true) {
  const people = useQuery({
    queryKey: hospitalityPeopleKeys.list(contextKey),
    queryFn: hospitalityPeopleApi.list,
    enabled,
  });

  return useMemo(() => {
    const unique = new Map<string, string>();
    for (const relationship of people.data?.items ?? []) {
      if (relationship.party?.id) {
        unique.set(relationship.party.id, relationship.party.display_name);
      }
    }
    return Array.from(unique, ([value, label]) => ({ value, label }));
  }, [people.data?.items]);
}

/**
 * Move a stay between reserved and checked in/out.
 *
 * The stay is the thing that actually changes state, and both the rooms screens
 * and the booking that opened it read that state, so both caches are refreshed.
 * A booking that still offered "Check in" after the guest had arrived would send
 * the desk into an action the server refuses.
 */
function useStayTransition(action: "check-in" | "check-out") {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (stayId: string) => hospitalityApi.action(stayId, action),
    onError: (error) => {
      // Surface the server's sentence (e.g. "cannot be checked in before its
      // planned start") instead of the axios status text.
      toast.error(parseApiError(error).message);
    },
    onSuccess: async () => {
      toast.success(
        action === "check-in"
          ? "Hotel check-in complete"
          : "Hotel check-out complete",
      );
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
      await queryClient.invalidateQueries({
        queryKey: hospitalityRoomKeys.all,
      });
      await queryClient.invalidateQueries({ queryKey: guestKeys.all });
    },
  });
}

export function useCheckInStay() {
  return useStayTransition("check-in");
}

export function useCheckOutStay() {
  return useStayTransition("check-out");
}

export const guestKeys = {
  all: ["hospitality", "guests"] as const,
  list: (
    contextKey: string,
    params: {
      page: number;
      page_size: number;
      search?: string;
      status?: string;
    },
  ) => ["hospitality", "guests", contextKey, "list", params] as const,
  detail: (contextKey: string, partyId: string | null) =>
    ["hospitality", "guests", contextKey, "detail", partyId] as const,
};

export const hospitalityFolioKeys = {
  detail: (contextKey: string, stayId: string | null) =>
    ["hospitality-folio", contextKey, stayId] as const,
};

export const hospitalityServiceRequestKeys = {
  list: (contextKey: string) =>
    ["hospitality-service-requests", contextKey] as const,
};

/** All requests for the active Site; the register owns local URL-backed views. */
export function useHospitalityServiceRequests(
  contextKey: string,
  enabled = true,
) {
  return useQuery({
    queryKey: hospitalityServiceRequestKeys.list(contextKey),
    queryFn: () => hospitalityApi.serviceRequests.list("all"),
    enabled,
  });
}

/** Mutations invalidate this Site's request queue after each state change. */
export function useActOnHospitalityServiceRequest(contextKey: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: Parameters<typeof hospitalityApi.serviceRequests.act>[1];
    }) => hospitalityApi.serviceRequests.act(id, body),
    onSuccess: async () => {
      toast.success("Guest service request updated");
      await queryClient.invalidateQueries({
        queryKey: hospitalityServiceRequestKeys.list(contextKey),
      });
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

/** The selected guest stay's authoritative charges, payments and balance. */
export function useHospitalityFolio(
  contextKey: string,
  stayId: string | null,
  enabled = true,
) {
  return useQuery<GuestFolio>({
    queryKey: hospitalityFolioKeys.detail(contextKey, stayId),
    queryFn: () => hospitalityApi.folios.get(stayId as string),
    enabled: Boolean(stayId) && enabled,
  });
}

/** Guests attached to this Site's stays, one row per person. */
export function useHospitalityGuests(
  contextKey: string,
  params: {
    page: number;
    page_size: number;
    search?: string;
    status?: string;
  },
  enabled = true,
) {
  return useQuery({
    queryKey: guestKeys.list(contextKey, params),
    queryFn: async () => hospitalityApi.guests.list(params),
    enabled,
    placeholderData: (previousData, previousQuery) => {
      const previousParams = previousQuery?.queryKey[4] as
        typeof params | undefined;
      if (!previousParams || previousQuery?.queryKey[2] !== contextKey)
        return undefined;
      return JSON.stringify({ ...previousParams, page: undefined }) ===
        JSON.stringify({ ...params, page: undefined })
        ? previousData
        : undefined;
    },
  });
}

/** One guest and their stay history at this Site. */
export function useHospitalityGuest(
  contextKey: string,
  partyId: string | null,
  enabled = true,
) {
  return useQuery({
    queryKey: guestKeys.detail(contextKey, partyId),
    queryFn: async () =>
      (await hospitalityApi.guests.get(partyId as string)) as GuestDetail,
    enabled: Boolean(partyId) && enabled,
  });
}

export const hospitalityAmenityKeys = {
  all: ["hospitality", "amenities"] as const,
}; /**
 * The amenity vocabulary, straight from the server.
 *
 * Cached hard: it is a fixed catalogue that changes only with a deploy, and the
 * room editor should never wait on it twice.
 */
export function useHospitalityAmenities() {
  return useQuery({
    queryKey: hospitalityAmenityKeys.all,
    queryFn: () => hospitalityApi.amenities.list(),
    staleTime: Infinity,
  });
}

export const roomCategoryKeys = {
  all: ["hospitality", "room-categories"] as const,
};

/**
 * The Site's Place groups, presented as room categories.
 *
 * A category *is* a Place group — the generic grouping the Site already has —
 * so this reuses that transport rather than inventing a second endpoint that
 * would drift from it. `staleTime` is short because the room form reads this to
 * populate its picker, and a category created a moment ago has to appear.
 */
export function useRoomCategories(enabled = true) {
  return useQuery({
    queryKey: roomCategoryKeys.all,
    queryFn: () => placeGroupsApi.list(),
    enabled,
    staleTime: 30_000,
  });
}

export function useCreateRoomCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ siteId, name }: { siteId: string; name: string }) =>
      placeGroupsApi.create({
        site_id: siteId,
        name,
        description: null,
        place_ids: [],
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: roomCategoryKeys.all });
    },
  });
}

export const hospitalityPublicPageKeys = {
  all: ["hospitality", "public-page"] as const,
  site: (siteId: string) => ["hospitality", "public-page", siteId] as const,
};

export function useHospitalityPublicPage(siteId?: string) {
  return useQuery({
    queryKey: hospitalityPublicPageKeys.site(siteId ?? ""),
    queryFn: () => hospitalityApi.publicPage.get(),
    enabled: Boolean(siteId),
    staleTime: 30_000,
  });
}

export function useUpdateHospitalityPublicPage(siteId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (
      body: Parameters<typeof hospitalityApi.publicPage.update>[0],
    ) => hospitalityApi.publicPage.update(body),
    onSuccess: (page) => {
      queryClient.setQueryData(hospitalityPublicPageKeys.site(siteId), page);
    },
  });
}
