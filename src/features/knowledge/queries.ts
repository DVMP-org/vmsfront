"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { parseApiError } from "@/lib/error-utils";
import { knowledgeApi } from "./api";

export const knowledgeKeys = {
  list: ["organization", "knowledge-documents"] as const,
};

export function useKnowledgeDocuments() {
  return useQuery({
    queryKey: knowledgeKeys.list,
    queryFn: knowledgeApi.list,
    refetchInterval: (query) =>
      query.state.data?.some(
        (doc) =>
          doc.latest_version?.status === "queued" ||
          doc.latest_version?.status === "processing",
      )
        ? 3_000
        : false,
  });
}

export function useUploadKnowledgeDocument() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      file,
      title,
      tags,
    }: {
      file: File;
      title: string;
      tags: string[];
    }) => knowledgeApi.upload(file, title, tags),
    onSuccess: async () => {
      toast.success("Document uploaded and queued for processing");
      await client.invalidateQueries({ queryKey: knowledgeKeys.list });
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}

export function useRetryKnowledgeDocument() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      documentId,
      versionId,
    }: {
      documentId: string;
      versionId: string;
    }) => knowledgeApi.retry(documentId, versionId),
    onSuccess: async () => {
      toast.success("Processing retry queued");
      await client.invalidateQueries({ queryKey: knowledgeKeys.list });
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
}
