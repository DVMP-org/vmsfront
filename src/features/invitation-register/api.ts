import { apiClient } from "@/lib/api-client";
import type { ApiResponse, PaginatedResponse } from "@/types";
import type {
    CheckpointEvent,
    VisitAuthorization,
} from "@/features/access-journey/api";

export interface InvitationGuestInput {
    display_name: string;
    email?: string;
    phone?: string;
    suffix?: string;
}

export function buildInvitationGuestInput(
    guest: { name: string; email: string; phone: string },
    index: number,
): InvitationGuestInput {
    return {
        display_name: guest.name.trim(),
        ...(guest.email.trim() ? { email: guest.email.trim() } : {}),
        ...(guest.phone.trim() ? { phone: guest.phone.trim() } : {}),
        suffix: String(index + 1).padStart(3, "0"),
    };
}

/**
 * Site register for invitations.
 *
 * Invitations are usable when created; there is no approval step. This module
 * only lists, reads, creates and revokes them, and reads their sessions and
 * checkpoint events.
 */

export type InvitationFilter =
    | "all"
    | "ready"
    | "expired"
    | "cancelled"
    | "revoked";

export interface InvitationListParams {
    status: InvitationFilter;
    page?: number;
    pageSize?: number;
    search?: string;
    destinationPlaceId?: string;
    site_id?: string;
}

export interface VisitSession {
    id: string;
    organization_id: string;
    visit_authorization_id: string;
    sequence_number: number;
    status: string;
    started_at: string;
    ended_at: string | null;
    created_at: string;
    updated_at: string;
}

export const invitationRegisterApi = {
    create: async (body: {
        host_party_id: string;
        site_id: string;
        destination_place_id: string;
        valid_from: string;
        valid_to: string;
        max_uses: number;
        purpose?: string;
        guests: InvitationGuestInput[];
    }) =>
        (
            await apiClient.post<ApiResponse<VisitAuthorization>>(
                "/admin/visit-authorizations",
                body,
            )
        ).data,
    list: async (input: InvitationFilter | InvitationListParams) => {
        const params = typeof input === "string" ? { status: input } : input;
        return (
            await apiClient.get<ApiResponse<PaginatedResponse<VisitAuthorization>>>(
                "/admin/visit-authorizations",
                {
                    params: {
                        page: params.page ?? 1,
                        page_size: params.pageSize ?? 25,
                        ...(params.status !== "all" ? { status: params.status } : {}),
                        ...(params.search?.trim() ? { search: params.search.trim() } : {}),
                        ...(params.site_id ? { site_id: params.site_id } : {}),
                        ...(params.destinationPlaceId
                            ? { destination_place_id: params.destinationPlaceId }
                            : {}),
                    },
                },
            )
        ).data;
    },
    get: async (authorizationId: string) =>
        (
            await apiClient.get<ApiResponse<VisitAuthorization>>(
                `/admin/visit-authorizations/${authorizationId}`,
            )
        ).data,
    revoke: async (authorizationId: string) =>
        (
            await apiClient.post<ApiResponse<VisitAuthorization>>(
                `/admin/visit-authorizations/${authorizationId}/revoke`,
            )
        ).data,
    sessions: async (authorizationId: string) =>
        (
            await apiClient.get<ApiResponse<PaginatedResponse<VisitSession>>>(
                `/admin/visit-authorizations/${authorizationId}/sessions`,
                { params: { page: 1, page_size: 100 } },
            )
        ).data,
    events: async (authorizationId: string) =>
        (
            await apiClient.get<ApiResponse<PaginatedResponse<CheckpointEvent>>>(
                `/admin/visit-authorizations/${authorizationId}/checkpoint-events`,
                { params: { page: 1, page_size: 100 } },
            )
        ).data,
};
