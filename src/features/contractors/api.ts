import { apiClient } from "@/lib/api-client";
import type { ApiResponse, PaginatedResponse } from "@/types";

export type ContractorStatus =
  "invited" | "active" | "suspended" | "expired" | "revoked";

/** A contractor registered against the selected Site. */
export interface Contractor {
  id: string;
  organization_id: string;
  site_id: string;
  contact_name: string;
  company_name: string | null;
  email: string;
  phone: string | null;
  purpose: string | null;
  status: ContractorStatus;
  requires_permit: boolean;
  permit_reference: string | null;
  permit_expires_at: string | null;
  access_from: string;
  access_to: string;
  notes: string | null;
  invited_at: string | null;
  revoked_at: string | null;
  created_at: string;
  updated_at: string;
  documents?: ContractorDocument[];
  document_folders?: Array<{ id: string; name: string }>;
}

export interface ContractorDocument {
  id: string;
  title: string;
  category: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  url: string;
  requires_acknowledgement: boolean;
  is_directly_assigned: boolean;
  acknowledged_at: string | null;
}

export interface ContractorInput {
  contact_name: string;
  email: string;
  company_name?: string | null;
  phone?: string | null;
  purpose?: string | null;
  requires_permit: boolean;
  permit_expires_at?: string | null;
  access_from: string;
  access_to: string;
  notes?: string | null;
  document_ids?: string[];
  folder_ids?: string[];
}

export interface PublicContractorDocuments {
  contractor_name: string;
  company_name: string | null;
  site_name: string;
  documents: ContractorDocument[];
}

export type ContractorUpdateInput = Partial<
  Omit<ContractorInput, "access_from" | "access_to">
> & {
  access_from?: string;
  access_to?: string;
  status?: ContractorStatus;
};

const base = "/admin/contractors";

export const contractorsApi = {
  publicDocuments: async (token: string) =>
    (
      await apiClient.get<ApiResponse<PublicContractorDocuments>>(
        "/public/contractor-documents",
        { params: { token } },
      )
    ).data,
  acknowledgeDocument: async (token: string, documentId: string) =>
    (
      await apiClient.post<
        ApiResponse<{ document_id: string; acknowledged_at: string }>
      >(`/public/contractor-documents/${documentId}/acknowledge`, { token })
    ).data,
  list: async (
    params: {
      page?: number;
      page_size?: number;
      status?: string;
      search?: string;
    } = {},
  ) =>
    (
      await apiClient.get<ApiResponse<PaginatedResponse<Contractor>>>(base, {
        params: { page: 1, page_size: 20, ...params },
      })
    ).data,
  create: async (body: ContractorInput) =>
    (await apiClient.post<ApiResponse<Contractor>>(base, body)).data,
  update: async (id: string, body: ContractorUpdateInput) =>
    (await apiClient.patch<ApiResponse<Contractor>>(`${base}/${id}`, body))
      .data,
  resendLink: async (id: string) =>
    (
      await apiClient.post<ApiResponse<{ sent: boolean }>>(
        `${base}/${id}/resend-link`,
        {},
      )
    ).data,
  revoke: async (id: string) =>
    (await apiClient.post<ApiResponse<Contractor>>(`${base}/${id}/revoke`, {}))
      .data,
  resendDocumentLink: async (id: string) =>
    (
      await apiClient.post<ApiResponse<{ sent: boolean }>>(
        `${base}/${id}/resend-link`,
        {},
      )
    ).data,
};
