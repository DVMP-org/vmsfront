import { apiClient } from "@/lib/api-client";
import { fileApi } from "@/features/files/api";
import type { Attachment } from "@/features/files/types";
import type { ApiResponse, PaginatedResponse } from "@/types";

import type {
  DocumentAcknowledgement,
  DocumentCreateInput,
  DocumentPage,
  DocumentUpdateInput,
  LibraryDocument,
} from "./types";

export const documentsApi = {
  listSite: async (
    siteId: string,
    params: { page: number; page_size: number },
  ): Promise<DocumentPage> =>
    (
      await apiClient.get<ApiResponse<PaginatedResponse<LibraryDocument>>>(
        `/admin/sites/${siteId}/documents`,
        { params },
      )
    ).data,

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

  acknowledgements: async (
    siteId: string,
    documentId: string,
    params: { page: number; page_size: number },
  ) =>
    (
      await apiClient.get<ApiResponse<PaginatedResponse<DocumentAcknowledgement>>>(
        `/admin/sites/${siteId}/documents/${documentId}/acknowledgements`,
        { params },
      )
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
      >(
        `/workspace/places/${placeId}/documents/${documentId}/acknowledge`,
      )
    ).data,
};
