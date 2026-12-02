import { apiClient } from "@/lib/api-client";
import { fileApi } from "@/features/files/api";
import type { Attachment } from "@/features/files/types";
import type { ApiResponse, PaginatedResponse } from "@/types";

import type {
  DocumentAcknowledgement,
  GuestDocumentAcknowledgement,
  PartyDocumentAcknowledgement,
  DocumentBulkMutationResult,
  DocumentBulkUpdateInput,
  DocumentCreateInput,
  DocumentPage,
  DocumentUpdateInput,
  LibraryDocument,
  LibraryDocumentFolder,
} from "./types";

export const SITE_DOCUMENT_PAGE_SIZE = 50;

export const documentsApi = {
  listFolders: async (siteId: string): Promise<LibraryDocumentFolder[]> =>
    (
      await apiClient.get<ApiResponse<LibraryDocumentFolder[]>>(
        `/admin/sites/${siteId}/documents/folders`,
      )
    ).data,

  createFolder: async (
    siteId: string,
    body: { name: string; parent_folder_id?: string | null },
  ): Promise<LibraryDocumentFolder> =>
    (
      await apiClient.post<ApiResponse<LibraryDocumentFolder>>(
        `/admin/sites/${siteId}/documents/folders`,
        body,
      )
    ).data,

  updateFolder: async (
    siteId: string,
    folderId: string,
    name: string,
  ): Promise<LibraryDocumentFolder> =>
    (
      await apiClient.patch<ApiResponse<LibraryDocumentFolder>>(
        `/admin/sites/${siteId}/documents/folders/${folderId}`,
        { name },
      )
    ).data,

  deleteFolder: async (siteId: string, folderId: string): Promise<void> => {
    await apiClient.delete(
      `/admin/sites/${siteId}/documents/folders/${folderId}`,
    );
  },

  listSite: async (
    siteId: string,
    params: {
      page: number;
      page_size: number;
      site_wide_only?: boolean;
      folder_id?: string;
      root_only?: boolean;
      search?: string;
    },
    signal?: AbortSignal,
  ): Promise<DocumentPage> =>
    (
      await apiClient.get<ApiResponse<PaginatedResponse<LibraryDocument>>>(
        `/admin/sites/${siteId}/documents`,
        { params, signal },
      )
    ).data,

  listTemplates: async (
    siteId: string,
    signal?: AbortSignal,
  ): Promise<Array<Pick<LibraryDocument, "id" | "title">>> => {
    const templates = new Map<string, { id: string; title: string }>();
    // The Site endpoint lists both templates and documents; only expose
    // template options, and keep them independent of the displayed page.
    for (let page = 1; ; page += 1) {
      const result = await documentsApi.listSite(
        siteId,
        { page, page_size: SITE_DOCUMENT_PAGE_SIZE },
        signal,
      );
      for (const { id, title, is_template } of result.items) {
        if (is_template) templates.set(id, { id, title });
      }
      if (!(page < result.total_pages)) break;
    }
    return [...templates.values()].sort((left, right) =>
      left.title.localeCompare(right.title),
    );
  },

  upload: (
    siteId: string,
    file: File,
    onProgress?: (percent: number) => void,
  ): Promise<Attachment> =>
    fileApi.upload("site", siteId, file, {
      category: "document",
      isPublic: false,
      onProgress,
    }),

  create: async (
    siteId: string,
    body: DocumentCreateInput,
  ): Promise<LibraryDocument> =>
    (
      await apiClient.post<ApiResponse<LibraryDocument>>(
        `/admin/sites/${siteId}/documents`,
        body,
      )
    ).data,

  update: async (
    siteId: string,
    documentId: string,
    body: DocumentUpdateInput,
  ): Promise<LibraryDocument> =>
    (
      await apiClient.patch<ApiResponse<LibraryDocument>>(
        `/admin/sites/${siteId}/documents/${documentId}`,
        body,
      )
    ).data,

  updateMany: async (
    siteId: string,
    body: DocumentBulkUpdateInput,
  ): Promise<DocumentBulkMutationResult> =>
    (
      await apiClient.patch<ApiResponse<DocumentBulkMutationResult>>(
        `/admin/sites/${siteId}/documents/bulk`,
        body,
      )
    ).data,

  delete: async (siteId: string, documentId: string): Promise<void> => {
    await apiClient.delete(`/admin/sites/${siteId}/documents/${documentId}`);
  },

  deleteMany: async (
    siteId: string,
    documentIds: string[],
  ): Promise<DocumentBulkMutationResult> =>
    (
      await apiClient.post<ApiResponse<DocumentBulkMutationResult>>(
        `/admin/sites/${siteId}/documents/bulk-delete`,
        { document_ids: documentIds },
      )
    ).data,

  acknowledgements: async (
    siteId: string,
    documentId: string,
    params: { page: number; page_size: number },
  ) =>
    (
      await apiClient.get<
        ApiResponse<PaginatedResponse<DocumentAcknowledgement>>
      >(`/admin/sites/${siteId}/documents/${documentId}/acknowledgements`, {
        params,
      })
    ).data,

  guestAcknowledgements: async (
    siteId: string,
    partyId: string,
    params: { page: number; page_size: number },
  ) =>
    (
      await apiClient.get<
        ApiResponse<PaginatedResponse<GuestDocumentAcknowledgement>>
      >(`/admin/sites/${siteId}/documents/guest-acknowledgements`, {
        params: { ...params, party_id: partyId },
      })
    ).data,

  partyAcknowledgements: async (
    siteId: string,
    partyId: string,
    params: { page: number; page_size: number },
  ) =>
    (
      await apiClient.get<
        ApiResponse<PaginatedResponse<PartyDocumentAcknowledgement>>
      >(`/admin/sites/${siteId}/documents/party-acknowledgements`, {
        params: { ...params, party_id: partyId },
      })
    ).data,

  guestAcknowledgements: async (
    siteId: string,
    partyId: string,
    params: { page: number; page_size: number },
  ) =>
    (
      await apiClient.get<ApiResponse<PaginatedResponse<GuestDocumentAcknowledgement>>>(
        `/admin/sites/${siteId}/documents/guest-acknowledgements`,
        { params: { ...params, party_id: partyId } },
      )
    ).data,

  partyAcknowledgements: async (
    siteId: string,
    partyId: string,
    params: { page: number; page_size: number },
  ) =>
    (
      await apiClient.get<
        ApiResponse<PaginatedResponse<PartyDocumentAcknowledgement>>
      >(`/admin/sites/${siteId}/documents/party-acknowledgements`, {
        params: { ...params, party_id: partyId },
      })
    ).data,

  listPlace: async (
    placeId: string,
    params: { page: number; page_size: number },
  ): Promise<DocumentPage> =>
    (
      await apiClient.get<ApiResponse<PaginatedResponse<LibraryDocument>>>(
        `/workspace/places/${placeId}/documents`,
        { params },
      )
    ).data,

  acknowledge: async (
    placeId: string,
    documentId: string,
  ): Promise<{ document_id: string; acknowledged_at: string }> =>
    (
      await apiClient.post<
        ApiResponse<{ document_id: string; acknowledged_at: string }>
      >(`/workspace/places/${placeId}/documents/${documentId}/acknowledge`)
    ).data,
};
