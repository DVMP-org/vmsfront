import { apiClient } from "@/lib/api-client";
import type { ApiResponse } from "@/types";

export type KnowledgeStatus = "queued" | "processing" | "indexed" | "failed";

export interface KnowledgeVersion {
  id: string;
  version: number;
  filename: string;
  content_type: string;
  size_bytes: number;
  tags: string[];
  status: KnowledgeStatus;
  error_code: string | null;
  created_at: string;
  processed_at: string | null;
}

export interface KnowledgeDocument {
  id: string;
  title: string;
  scope: "organization";
  created_at: string;
  updated_at: string;
  latest_version: KnowledgeVersion | null;
  versions?: KnowledgeVersion[];
}

export const knowledgeApi = {
  list: async () =>
    (
      await apiClient.get<ApiResponse<KnowledgeDocument[]>>(
        "/admin/knowledge-documents",
      )
    ).data,

  upload: async (file: File, title: string, tags: string[]) => {
    const form = new FormData();
    form.append("file", file);
    form.append("title", title);
    form.append("tags", JSON.stringify(tags));
    return (
      await apiClient.post<ApiResponse<KnowledgeDocument>>(
        "/admin/knowledge-documents",
        form,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      )
    ).data;
  },

  detail: async (documentId: string) =>
    apiClient
      .get<ApiResponse<KnowledgeDocument>>(
        `/admin/knowledge-documents/${documentId}`,
      )
      .then((response) => response.data),

  retry: async (documentId: string, versionId: string) =>
    apiClient
      .post<ApiResponse<KnowledgeVersion>>(
        `/admin/knowledge-documents/${documentId}/versions/${versionId}/retry`,
      )
      .then((response) => response.data),
};
